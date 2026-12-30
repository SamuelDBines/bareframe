import type pg from 'pg';

/** Days are counted in London time, like Telemetry. */
const day = (value: string) => `(${value} AT TIME ZONE 'Europe/London')::date`;

export async function accountTotals(pool: pg.Pool) {
	const since = (days: number) => `COUNT(*) FILTER (WHERE ${day('created_at')} > ${day('NOW()')} - ${days})::int`;
	const { rows } = await pool.query<{ total: number; today: number; last7Days: number; last30Days: number }>(
		`SELECT COUNT(*)::int AS total, ${since(1)} AS today, ${since(7)} AS "last7Days", ${since(30)} AS "last30Days"
     FROM users`,
	);
	return rows[0]!;
}

export type AdminAccount = {
	id: number;
	login: string;
	name: string | null;
	email: string | null;
	plan: string;
	createdAt: Date;
	lastSeenAt: Date | null;
	suspendedAt: Date | null;
	designs: number;
	lastUsedAt: Date | null;
	used: boolean;
};

/**
 * Newest first. Designs are only counted: their names and content are never read out.
 * "Used" means a design was changed more than a minute after it was made, so the
 * starter pages added on creation, or a rename, don't count.
 */
export async function listAccounts(pool: pg.Pool, limit: number, before: number | null): Promise<AdminAccount[]> {
	const { rows } = await pool.query<AdminAccount>(
		`SELECT u.id::int AS id, u.login, u.name, u.email, u.plan_tier AS plan,
            u.created_at AS "createdAt", u.last_seen_at AS "lastSeenAt", u.suspended_at AS "suspendedAt",
            d.designs, d.last_used_at AS "lastUsedAt",
            EXISTS (
              SELECT 1 FROM projects p INNER JOIN project_revisions r ON r.project_id = p.id
              WHERE p.owner_user_id = u.id
                AND r.created_at > p.created_at + INTERVAL '1 minute'
                AND r.command->>'type' IS DISTINCT FROM 'rename_project'
            ) AS used
     FROM users u
     CROSS JOIN LATERAL (
       SELECT COUNT(*)::int AS designs, MAX(updated_at) AS last_used_at FROM projects WHERE owner_user_id = u.id
     ) d
     WHERE $2::bigint IS NULL OR u.id < $2
     ORDER BY u.id DESC
     LIMIT $1`,
		[limit, before],
	);
	return rows;
}

export async function listAdminActions(pool: pg.Pool) {
	const { rows } = await pool.query<{ id: number; action: string; admin: string; account: string; createdAt: Date }>(
		`SELECT id::int AS id, action, admin_login AS admin, target_login AS account, created_at AS "createdAt"
     FROM admin_actions ORDER BY id DESC LIMIT 50`,
	);
	return rows;
}

export type SetSuspendedResult = 'done' | 'not_found' | 'wrong_name' | 'is_admin';

/** Suspends or restores an account and records who did it, together or not at all. */
export async function setSuspended(
	pool: pg.Pool,
	opts: {
		admin: { id: number; login: string };
		targetId: number;
		suspend: boolean;
		/** The username typed to confirm. Needed to suspend. */
		confirm?: unknown;
		isAdmin: (email: string | null) => boolean;
	},
): Promise<SetSuspendedResult> {
	const client = await pool.connect();
	try {
		await client.query('BEGIN');
		const { rows } = await client.query<{ login: string; email: string | null; suspended_at: Date | null }>(
			`SELECT login, email, suspended_at FROM users WHERE id = $1 FOR UPDATE`,
			[opts.targetId],
		);
		const target = rows[0];
		let result: SetSuspendedResult = 'done';
		if (!target) result = 'not_found';
		else if (opts.suspend && opts.isAdmin(target.email)) result = 'is_admin';
		else if (opts.suspend && opts.confirm !== target.login) result = 'wrong_name';
		else if (Boolean(target.suspended_at) !== opts.suspend) {
			await client.query(`UPDATE users SET suspended_at = CASE WHEN $2 THEN NOW() END WHERE id = $1`, [
				opts.targetId,
				opts.suspend,
			]);
			if (opts.suspend) await client.query(`DELETE FROM sessions WHERE user_id = $1`, [opts.targetId]);
			await client.query(
				`INSERT INTO admin_actions (action, admin_user_id, admin_login, target_user_id, target_login)
         VALUES ($1, $2, $3, $4, $5)`,
				[opts.suspend ? 'suspend' : 'restore', opts.admin.id, opts.admin.login, opts.targetId, target.login],
			);
		}
		await client.query('COMMIT');
		return result;
	} catch (e) {
		await client.query('ROLLBACK');
		throw e;
	} finally {
		client.release();
	}
}
