import type pg from 'pg';
import type { Config } from '../config.js';
import { createPoolFromDatabaseUrl } from './pool.js';
import { lockEmail } from './loginCodes.js';
import { mapUserRow } from './normalize.js';

export type UserRow = {
	id: number;
	/** Null for someone who signed up by email. */
	github_id: string | null;
	login: string;
	name: string | null;
	avatar_url: string | null;
	email: string | null;
	email_verified: boolean;
	created_at: Date;
	updated_at: Date;
	last_seen_at: Date | null;
	suspended_at: Date | null;
};

export function createPool(config: Config): pg.Pool {
	return createPoolFromDatabaseUrl(config.databaseUrl);
}

export type UpsertUserResult = { user: UserRow; created: boolean };

export async function upsertUser(
	pool: pg.Pool,
	data: {
		githubId: number;
		login: string;
		name: string | null;
		avatarUrl: string | null;
		email: string | null;
		emailVerified: boolean;
	},
): Promise<UpsertUserResult> {
	const client = await pool.connect();
	try {
		await client.query('BEGIN');
		if (data.email && data.emailVerified) {
			// Someone who signed up by email keeps that account when they come back with GitHub.
			const email = data.email.toLowerCase();
			await lockEmail(client, email);
			await client.query(
				`UPDATE users SET github_id = $1
         WHERE id = (SELECT id FROM users WHERE LOWER(email) = $2 AND email_verified AND github_id IS NULL ORDER BY id LIMIT 1)
           AND NOT EXISTS (SELECT 1 FROM users WHERE github_id = $1)`,
				[data.githubId, email],
			);
		}
		const { rows } = await client.query<UserRow & { created: boolean }>(
			`
    INSERT INTO users (github_id, login, name, avatar_url, email, email_verified, updated_at)
    VALUES ($1, $2, $3, $4, $5, $6, NOW())
    ON CONFLICT (github_id) DO UPDATE SET
      login = EXCLUDED.login,
      name = EXCLUDED.name,
      avatar_url = EXCLUDED.avatar_url,
      email = COALESCE(EXCLUDED.email, users.email),
      email_verified = EXCLUDED.email_verified
        OR (users.email_verified AND LOWER(COALESCE(EXCLUDED.email, users.email)) = LOWER(users.email)),
      updated_at = NOW()
    RETURNING *, (xmax = 0) AS created
    `,
			[data.githubId, data.login, data.name, data.avatarUrl, data.email, Boolean(data.email && data.emailVerified)],
		);
		await client.query('COMMIT');
		const { created, ...userRow } = rows[0]!;
		return { user: mapUserRow(userRow as UserRow), created: Boolean(created) };
	} catch (e) {
		await client.query('ROLLBACK');
		throw e;
	} finally {
		client.release();
	}
}

export async function createSession(
	pool: pg.Pool,
	userId: number,
	tokenHash: string,
	expiresAt: Date,
): Promise<void> {
	await pool.query(
		`INSERT INTO sessions (user_id, token_hash, expires_at) VALUES ($1, $2, $3)`,
		[userId, tokenHash, expiresAt],
	);
}

export async function deleteSessionByTokenHash(
	pool: pg.Pool,
	tokenHash: string,
): Promise<void> {
	await pool.query('DELETE FROM sessions WHERE token_hash = $1', [tokenHash]);
}

export async function deleteExpiredSessions(pool: pg.Pool): Promise<void> {
	await pool.query('DELETE FROM sessions WHERE expires_at <= NOW()');
}

export async function findUserBySessionToken(
	pool: pg.Pool,
	tokenHash: string,
): Promise<UserRow | null> {
	const { rows } = await pool.query<UserRow>(
		`
    SELECT u.*
    FROM users u
    INNER JOIN sessions s ON s.user_id = u.id
    WHERE s.token_hash = $1 AND s.expires_at > NOW() AND u.suspended_at IS NULL
    `,
		[tokenHash],
	);
	const row = rows[0];
	if (!row) return null;
	await touchLastSeen(pool, row.id);
	return mapUserRow(row);
}

/** Written at most every five minutes, so reading a page doesn't mean a write each time. */
export async function touchLastSeen(pool: pg.Pool, userId: number): Promise<void> {
	await pool.query(
		`UPDATE users SET last_seen_at = NOW()
     WHERE id = $1 AND (last_seen_at IS NULL OR last_seen_at < NOW() - INTERVAL '5 minutes')`,
		[userId],
	);
}

export function toPublicUser(row: UserRow) {
	return {
		id: row.id,
		login: row.login,
		name: row.name,
		avatarUrl: row.avatar_url,
		email: row.email,
		github: row.github_id !== null,
	};
}
