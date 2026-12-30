import type pg from 'pg';
import { mapUserRow } from './normalize.js';
import type { UpsertUserResult, UserRow } from './index.js';

const MINUTES_VALID = 10;
export const MAX_ATTEMPTS = 5;
/** How many codes can be asked for in an hour. The last stops a flood of made-up addresses using up the sending limit. */
const HOURLY = { email: 5, ip: 30, everyone: 300 };

/** Stores a new code, which replaces any earlier one, or returns null when too many were asked for. */
export async function addLoginCode(
	pool: pg.Pool,
	data: { email: string; codeHash: string; ipHash: string },
): Promise<string | null> {
	const client = await pool.connect();
	try {
		await client.query('BEGIN');
		// One at a time, so requests sent together can't slip past the limits.
		await client.query(`SELECT pg_advisory_xact_lock(hashtext('login_codes'))`);
		await client.query(`DELETE FROM login_codes WHERE created_at < NOW() - INTERVAL '1 day'`);
		const { rows } = await client.query<{ email: number; ip: number; everyone: number; recent: boolean }>(
			`SELECT COUNT(*) FILTER (WHERE email = $1)::int AS email, COUNT(*) FILTER (WHERE ip_hash = $2)::int AS ip,
              COUNT(*)::int AS everyone,
              COALESCE(BOOL_OR(email = $1 AND created_at > NOW() - INTERVAL '30 seconds'), false) AS recent
       FROM login_codes WHERE created_at > NOW() - INTERVAL '1 hour'`,
			[data.email, data.ipHash],
		);
		const asked = rows[0]!;
		if (asked.recent || asked.email >= HOURLY.email || asked.ip >= HOURLY.ip || asked.everyone >= HOURLY.everyone) {
			await client.query('COMMIT');
			return null;
		}
		const added = await client.query<{ id: string }>(
			`INSERT INTO login_codes (email, code_hash, ip_hash, expires_at)
       VALUES ($1, $2, $3, NOW() + make_interval(mins => $4)) RETURNING id`,
			[data.email, data.codeHash, data.ipHash, MINUTES_VALID],
		);
		await client.query('COMMIT');
		return String(added.rows[0]!.id);
	} catch (e) {
		await client.query('ROLLBACK');
		throw e;
	} finally {
		client.release();
	}
}

/** Checks the newest code for an email and uses it up. Each try counts before the answer is known. */
export async function useLoginCode(pool: pg.Pool, email: string, codeHash: string): Promise<boolean> {
	const { rows } = await pool.query<{ id: string; matches: boolean }>(
		`UPDATE login_codes SET attempts = attempts + 1
     WHERE id = (SELECT id FROM login_codes WHERE email = $1 ORDER BY id DESC LIMIT 1)
       AND used_at IS NULL AND expires_at > NOW() AND attempts < $3
     RETURNING id, code_hash = $2 AS matches`,
		[email, codeHash, MAX_ATTEMPTS],
	);
	if (!rows[0]?.matches) return false;
	const used = await pool.query(`UPDATE login_codes SET used_at = NOW() WHERE id = $1 AND used_at IS NULL`, [rows[0].id]);
	return used.rowCount === 1;
}

/** The account for an email its owner has just proved is theirs, made if there isn't one. */
export async function findOrCreateEmailUser(pool: pg.Pool, email: string): Promise<UpsertUserResult> {
	const client = await pool.connect();
	try {
		await client.query('BEGIN');
		await lockEmail(client, email);
		const found = await client.query<UserRow>(
			`SELECT * FROM users WHERE LOWER(email) = $1 AND email_verified ORDER BY id LIMIT 1`,
			[email],
		);
		const row =
			found.rows[0] ??
			(
				await client.query<UserRow>(
					`INSERT INTO users (login, email, email_verified) VALUES ($1, $2, true) RETURNING *`,
					[email.split('@')[0], email],
				)
			).rows[0]!;
		await client.query('COMMIT');
		return { user: mapUserRow(row), created: !found.rows[0] };
	} catch (e) {
		await client.query('ROLLBACK');
		throw e;
	} finally {
		client.release();
	}
}

/** Keeps two sign-ins with the same email from making two accounts. */
export async function lockEmail(client: pg.PoolClient, email: string): Promise<void> {
	await client.query(`SELECT pg_advisory_xact_lock(hashtext('email:' || $1))`, [email]);
}
