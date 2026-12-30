import pg from 'pg';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { GitHubUser } from '../src/auth/github.js';
import { hashToken } from '../src/auth/crypto.js';
import { loadConfig } from '../src/config.js';
import { createAccountToken } from '../src/db/accountTokens.js';
import { createTestApp, mockGitHubUser, setupTestDb, testConfig } from '../src/test-utils.js';
import { cookieHeaderFromResponse } from './helpers.js';

const OWNER = { id: 1, login: 'owner', name: 'The Owner', email: 'Owner@example.test' };
const MEMBER = { id: 2, login: 'member', name: 'A Member', email: 'member@example.test' };
const ADMIN_PATHS: [string, string][] = [
	['GET', '/api/admin'],
	['GET', '/api/admin/overview'],
	['GET', '/api/admin/accounts'],
	['POST', '/api/admin/accounts/1/suspend'],
	['POST', '/api/admin/accounts/1/restore'],
	['GET', '/api/admin/anything-else'],
];

describe('admin panel', () => {
	const pool = new pg.Pool({ connectionString: testConfig.databaseUrl });
	const fetchUser = vi.fn(async (): Promise<GitHubUser> => mockGitHubUser());
	const github = { exchangeCode: async () => 'gh-access-token', fetchUser };
	const makeApp = (adminEmails = ['owner@example.test']) => createTestApp(pool, github, { ...testConfig, adminEmails });
	type App = ReturnType<typeof makeApp>;

	async function signIn(app: App, person: Partial<GitHubUser>, start = '/api/auth/github') {
		fetchUser.mockResolvedValueOnce(mockGitHubUser(person));
		const begin = await app.request(start);
		const state = new URL(begin.headers.get('location')!).searchParams.get('state')!;
		const res = await app.request(`/api/auth/github/callback?code=good&state=${encodeURIComponent(state)}`, {
			headers: { Cookie: cookieHeaderFromResponse(begin) },
		});
		return { status: res.status, headers: { Cookie: cookieHeaderFromResponse(res) } };
	}
	const post = (app: App, path: string, headers: Record<string, string>, body: unknown = {}) =>
		app.request(path, {
			method: 'POST',
			headers: { ...headers, 'Content-Type': 'application/json' },
			body: JSON.stringify(body),
		});
	const accountsSeenBy = async (app: App, headers: Record<string, string>) =>
		(await (await app.request('/api/admin/accounts', { headers })).json()) as {
			accounts: Record<string, unknown>[];
			next: number | null;
		};
	const idOf = async (login: string) =>
		Number((await pool.query('SELECT id FROM users WHERE login = $1', [login])).rows[0].id);

	beforeAll(() => setupTestDb(pool));
	beforeEach(() => setupTestDb(pool));
	afterAll(() => pool.end());

	it('tells everyone but the listed accounts that nothing is there', async () => {
		const app = makeApp();
		const owner = await signIn(app, OWNER);
		const member = await signIn(app, MEMBER);
		const noEmail = await signIn(app, { id: 3, login: 'no-email', email: null });
		const ownerToken = 'bf_acc_owner-token-for-tests';
		await createAccountToken(pool, await idOf('owner'), 'AI', ['projects:write'], ownerToken);

		const refused: Record<string, Record<string, string>> = {
			'signed out': {},
			'normal account': member.headers,
			'account with no email': noEmail.headers,
			"the owner's API token": { Authorization: `Bearer ${ownerToken}` },
			'forged cookie': { Cookie: 'bareframe_session=made-up.signature' },
		};
		for (const [who, headers] of Object.entries(refused)) {
			for (const [method, path] of ADMIN_PATHS) {
				const res = await app.request(path, { method, headers });
				expect(res.status, `${who} ${method} ${path}`).toBe(404);
				expect(await res.json()).toEqual({ error: 'Not found' });
			}
		}
		expect((await app.request('/api/admin/overview', { headers: owner.headers })).status).toBe(200);
		expect((await pool.query('SELECT 1 FROM admin_actions')).rowCount).toBe(0);
	});

	it('lets nobody in when ADMIN_EMAILS is empty', async () => {
		const app = makeApp([]);
		const owner = await signIn(app, OWNER);
		const noEmail = await signIn(app, { id: 3, login: 'no-email', email: null });
		for (const { headers } of [owner, noEmail]) {
			expect((await app.request('/api/admin/overview', { headers })).status).toBe(404);
		}
	});

	it('reads ADMIN_EMAILS as a list, whatever the spacing and capitals', () => {
		vi.stubEnv('GITHUB_CLIENT_ID', 'x');
		vi.stubEnv('GITHUB_CLIENT_SECRET', 'x');
		vi.stubEnv('SESSION_SECRET', 'x');
		vi.stubEnv('DATABASE_URL', 'x');
		expect(loadConfig({ ADMIN_EMAILS: ' Owner@Example.test, ,two@example.test ' }).adminEmails).toEqual([
			'owner@example.test',
			'two@example.test',
		]);
		expect(loadConfig({}).adminEmails).toEqual([]);
		vi.unstubAllEnvs();
	});

	it('counts new accounts by day, 7 days and 30 days', async () => {
		const app = makeApp();
		const { headers } = await signIn(app, OWNER);
		for (const [i, days] of [3, 20, 90].entries()) {
			await pool.query(
				`INSERT INTO users (github_id, login, created_at) VALUES ($1, $2, NOW() - make_interval(days => $3))`,
				[100 + i, `old-${days}`, days],
			);
		}
		const { totals } = await (await app.request('/api/admin/overview', { headers })).json();
		expect(totals).toEqual({ total: 4, today: 1, last7Days: 2, last30Days: 3 });
	});

	it('shows who used it, without the names or content of their designs', async () => {
		const app = makeApp();
		const owner = await signIn(app, OWNER);
		const member = await signIn(app, MEMBER);
		await signIn(app, { id: 3, login: 'looker', name: null, email: null });
		const created = await (await post(app, '/api/projects', member.headers, { name: 'Secret launch plan' })).json();
		const projectId = created.project?.id ?? created.id;
		expect(projectId).toBeTruthy();

		const memberRow = async () =>
			(await accountsSeenBy(app, owner.headers)).accounts.find((a) => a.login === 'member')!;
		expect(await memberRow()).toMatchObject({ designs: 1, used: false, plan: 'free', isAdmin: false });

		const change = (type: string) =>
			pool.query(
				`INSERT INTO project_revisions (project_id, version, command, actor_type, created_at)
         SELECT $1, MAX(version) + 1, $2, 'user', NOW() + INTERVAL '5 minutes' FROM project_revisions WHERE project_id = $1`,
				[projectId, { type }],
			);
		await change('rename_project');
		expect((await memberRow()).used).toBe(false);
		await change('replace_document');
		expect((await memberRow()).used).toBe(true);

		const list = await accountsSeenBy(app, owner.headers);
		expect(list.accounts.map((a) => a.login)).toEqual(['looker', 'member', 'owner']);
		expect(Object.keys(list.accounts[0]!).sort()).toEqual(
			['createdAt', 'designs', 'email', 'id', 'isAdmin', 'lastSeenAt', 'lastUsedAt', 'login', 'name', 'plan', 'suspendedAt', 'used'].sort(),
		);
		expect(JSON.stringify(list)).not.toContain('Secret launch plan');
	});

	it('lists 50 accounts at a time', async () => {
		const app = makeApp();
		const { headers } = await signIn(app, OWNER);
		await pool.query(`INSERT INTO users (github_id, login) SELECT 1000 + n, 'user-' || n FROM generate_series(1, 60) n`);
		const first = await accountsSeenBy(app, headers);
		expect(first.accounts).toHaveLength(50);
		const res = await app.request(`/api/admin/accounts?before=${first.next}`, { headers });
		const second = await res.json();
		expect(second.accounts).toHaveLength(11);
		expect(second.next).toBeNull();
		expect(new Set([...first.accounts, ...second.accounts].map((a) => a.id)).size).toBe(61);
	});

	it('records when an account was last here', async () => {
		const app = makeApp();
		const { headers } = await signIn(app, MEMBER);
		await pool.query(`UPDATE users SET last_seen_at = NOW() - INTERVAL '2 days'`);
		await app.request('/api/me', { headers });
		const { rows } = await pool.query(`SELECT last_seen_at > NOW() - INTERVAL '1 minute' AS recent FROM users`);
		expect(rows[0].recent).toBe(true);
	});

	it('suspends an account everywhere, records who did it, and can restore it', async () => {
		const app = makeApp();
		const owner = await signIn(app, OWNER);
		const member = await signIn(app, MEMBER);
		const id = await idOf('member');
		const created = await (await post(app, '/api/projects', member.headers, { name: 'Mine' })).json();
		const projectId = created.project?.id ?? created.id;
		const accountToken = { Authorization: 'Bearer bf_acc_member-token-for-tests' };
		await createAccountToken(pool, id, 'AI', ['projects:write'], 'bf_acc_member-token-for-tests');
		const projectToken = { Authorization: 'Bearer bf_proj_member-token-for-tests' };
		await pool.query(
			`INSERT INTO project_api_tokens (project_id, name, token_prefix, token_hash, scopes, created_by_user_id)
       VALUES ($1, 'Site', 'bf_proj_', $2, $3, $4)`,
			[projectId, hashToken('bf_proj_member-token-for-tests'), ['projects:read', 'projects:write'], id],
		);
		await pool.query('UPDATE projects SET share_token_hash = $2 WHERE id = $1', [projectId, hashToken('shared')]);
		await pool.query(
			`INSERT INTO product_packages (owner_user_id, name, status, document, share_token_hash) VALUES ($1, 'Pack', 'ready', '{}', $2)`,
			[id, hashToken('shared-pack')],
		);

		const access = async () => ({
			tokens: [
				(await app.request('/api/projects', { headers: accountToken })).status,
				(await app.request('/api/projects', { headers: projectToken })).status,
				(await post(app, '/api/v1/capture/events', projectToken, { events: [] })).status === 401 ? 401 : 200,
			],
			links: [
				(await app.request('/api/share/shared')).status,
				(await app.request('/api/packages/public/shared-pack', { headers: owner.headers })).status,
			],
			session: (await app.request('/api/projects', { headers: member.headers })).status,
		});
		expect(await access()).toEqual({ tokens: [200, 200, 200], links: [200, 200], session: 200 });

		const suspend = `/api/admin/accounts/${id}/suspend`;
		expect((await post(app, suspend, owner.headers)).status).toBe(400);
		expect((await post(app, suspend, owner.headers, { confirm: 'someone-else' })).status).toBe(400);
		expect((await access()).session).toBe(200);

		expect((await post(app, suspend, owner.headers, { confirm: 'member' })).status).toBe(200);
		expect((await post(app, suspend, owner.headers, { confirm: 'member' })).status).toBe(200);
		expect(await access()).toEqual({ tokens: [401, 401, 401], links: [404, 404], session: 401 });
		expect((await signIn(app, MEMBER)).status).toBe(403);
		expect((await signIn(app, MEMBER, '/api/auth/github/install')).status).toBe(403);
		expect((await pool.query('SELECT 1 FROM sessions WHERE user_id = $1', [id])).rowCount).toBe(0);
		expect((await pool.query('SELECT 1 FROM projects WHERE owner_user_id = $1', [id])).rowCount).toBe(1);

		expect((await post(app, `/api/admin/accounts/${id}/restore`, owner.headers)).status).toBe(200);
		expect(await access()).toEqual({ tokens: [200, 200, 200], links: [200, 200], session: 401 });
		expect((await signIn(app, MEMBER)).status).toBe(302);

		const { actions } = await (await app.request('/api/admin/overview', { headers: owner.headers })).json();
		expect(actions.map((a: Record<string, unknown>) => [a.admin, a.action, a.account])).toEqual([
			['owner', 'restore', 'member'],
			['owner', 'suspend', 'member'],
		]);
	});

	it('never suspends an admin account, and says when an account is not there', async () => {
		const app = makeApp();
		const { headers } = await signIn(app, OWNER);
		const own = `/api/admin/accounts/${await idOf('owner')}/suspend`;
		expect((await post(app, own, headers, { confirm: 'owner' })).status).toBe(409);
		expect((await post(app, '/api/admin/accounts/999/suspend', headers, { confirm: 'x' })).status).toBe(404);
		expect((await app.request('/api/admin/overview', { headers })).status).toBe(200);
	});
});
