import { Hono, type MiddlewareHandler } from 'hono';
import type pg from 'pg';
import { readSignedCookie, SESSION_COOKIE } from '../auth/cookies.js';
import { hashToken } from '../auth/crypto.js';
import type { Config } from '../config.js';
import { accountTotals, listAccounts, listAdminActions, setSuspended } from '../db/admin.js';
import { findUserBySessionToken, type UserRow } from '../db/index.js';

const PAGE_SIZE = 50;

type AdminEnv = { Variables: { admin: UserRow } };

/** The owner's panel. Anyone not listed in ADMIN_EMAILS gets "not found" from every address here. */
export function createAdminRouter(pool: pg.Pool, config: Config) {
	const router = new Hono<AdminEnv>();
	const isAdmin = (email: string | null) => Boolean(email && config.adminEmails.includes(email.trim().toLowerCase()));

	// Only a signed-in browser counts: API tokens are never looked at.
	const adminOnly: MiddlewareHandler<AdminEnv> = async (c, next) => {
		c.header('Cache-Control', 'no-store');
		const session = readSignedCookie(c, SESSION_COOKIE, config.sessionSecret);
		const user = session ? await findUserBySessionToken(pool, hashToken(session)) : null;
		if (!user?.email_verified || !isAdmin(user.email)) return c.json({ error: 'Not found' }, 404);
		c.set('admin', user);
		return next();
	};
	router.use('/admin', adminOnly);
	router.use('/admin/*', adminOnly);

	router.get('/admin/overview', async (c) => {
		const [totals, actions] = await Promise.all([accountTotals(pool), listAdminActions(pool)]);
		return c.json({ totals, actions });
	});

	router.get('/admin/accounts', async (c) => {
		const before = Number(c.req.query('before'));
		const rows = await listAccounts(pool, PAGE_SIZE + 1, Number.isSafeInteger(before) && before > 0 ? before : null);
		const accounts = rows.slice(0, PAGE_SIZE).map((a) => ({ ...a, isAdmin: isAdmin(a.email) }));
		return c.json({ accounts, next: rows.length > PAGE_SIZE ? accounts[PAGE_SIZE - 1]!.id : null });
	});

	router.post('/admin/accounts/:id{[0-9]{1,15}}/:action{suspend|restore}', async (c) => {
		const body = (await c.req.json().catch(() => null)) as { confirm?: unknown } | null;
		const result = await setSuspended(pool, {
			admin: c.get('admin'),
			targetId: Number(c.req.param('id')),
			suspend: c.req.param('action') === 'suspend',
			confirm: body?.confirm,
			isAdmin,
		});
		if (result === 'not_found') return c.json({ error: 'Not found' }, 404);
		if (result === 'wrong_name') return c.json({ error: result, message: 'That is not the username.' }, 400);
		if (result === 'is_admin') return c.json({ error: result, message: 'Admin accounts can’t be suspended.' }, 409);
		return c.json({ ok: true });
	});

	router.all('/admin/*', (c) => c.json({ error: 'Not found' }, 404));

	return router;
}
