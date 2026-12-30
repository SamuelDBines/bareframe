import pg from 'pg';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createTestApp, mockGitHubUser, setupTestDb, testConfig } from '../src/test-utils.js';
import { cookieHeaderFromResponse } from './helpers.js';

const config = {
	...testConfig,
	relayEmailApiKey: 'test-key',
	emailFrom: 'Bareframe <hello@bareframe.test>',
	telemetryUrl: 'https://t.example.test',
	telemetrySecret: 'sk_test',
};

describe('signing in with a code sent by email', () => {
	const pool = new pg.Pool({ connectionString: testConfig.databaseUrl });
	const fetchUser = vi.fn(async () => mockGitHubUser());
	const fetchMock = vi.fn();
	const github = { exchangeCode: async () => 'token', fetchUser };
	let app: ReturnType<typeof createTestApp>;

	const calls = (path: string) =>
		fetchMock.mock.calls.filter((c) => String(c[0]).endsWith(path)).map((c) => JSON.parse(String(c[1].body)));
	const emails = () => calls('/api/v1/send') as Array<{ to: string; from: string; subject: string; text: string }>;
	const lastCode = () => /\b\d{6}\b/.exec(emails().at(-1)!.text)![0];
	const post = (path: string, body: unknown, headers: Record<string, string> = {}) =>
		app.request(`/api/auth/email/${path}`, {
			method: 'POST',
			headers: { 'Content-Type': 'application/json', ...headers },
			body: JSON.stringify(body),
		});
	/** Moves codes into the past, so the next one isn't asked for too soon. */
	const wait = (time: string) =>
		pool.query(`UPDATE login_codes SET created_at = created_at - $1::interval, expires_at = expires_at - $1::interval`, [time]);
	const signIn = async (email: string) => {
		await wait('1 minute');
		expect((await post('code', { email })).status).toBe(200);
		return post('verify', { email, code: lastCode() });
	};
	const me = async (res: Response) =>
		(await (await app.request('/api/me', { headers: { Cookie: cookieHeaderFromResponse(res) } })).json()).user;
	const signInWithGitHub = async () => {
		const start = await app.request('/api/auth/github');
		const state = new URL(start.headers.get('location')!).searchParams.get('state')!;
		return app.request(`/api/auth/github/callback?code=good&state=${encodeURIComponent(state)}`, {
			headers: { Cookie: cookieHeaderFromResponse(start) },
		});
	};

	beforeAll(() => {
		vi.stubGlobal('fetch', fetchMock);
	});
	beforeEach(async () => {
		await setupTestDb(pool);
		fetchMock.mockReset().mockResolvedValue({ ok: true, status: 202 });
		fetchUser.mockReset().mockResolvedValue(mockGitHubUser());
		app = createTestApp(pool, github, config);
	});
	afterAll(async () => {
		await pool.end();
		vi.unstubAllGlobals();
	});

	it('makes an account the first time and opens it the next, counting each once', async () => {
		const first = await signIn(' New@Example.com ');
		expect(first.status).toBe(200);
		const user = await me(first);
		expect(user).toMatchObject({ login: 'new', email: 'new@example.com', github: false });
		expect(emails()[0]).toMatchObject({ to: 'new@example.com', from: config.emailFrom });
		expect(calls('/v1/signup')).toHaveLength(1);
		expect(calls('/v1/events')).toHaveLength(0);

		expect((await me(await signIn('new@example.com'))).id).toBe(user.id);
		expect(calls('/v1/signup')).toHaveLength(1);
		expect(calls('/v1/events').map((e) => [e.name, e.props])).toEqual([['login', { method: 'email' }]]);
		expect(JSON.stringify([calls('/v1/signup'), calls('/v1/events')])).not.toContain('example.com');
	});

	it('keeps only a hash of the code, and takes it once', async () => {
		await post('code', { email: 'a@example.com' });
		const code = lastCode();
		const { rows } = await pool.query('SELECT * FROM login_codes');
		expect(JSON.stringify(rows)).not.toContain(code);
		const [one, two] = await Promise.all([
			post('verify', { email: 'a@example.com', code }),
			post('verify', { email: 'a@example.com', code }),
		]);
		expect([one.status, two.status].sort()).toEqual([200, 400]);
	});

	it('stops taking a code after five wrong tries', async () => {
		await post('code', { email: 'a@example.com' });
		const code = lastCode();
		const wrong = code === '000000' ? '111111' : '000000';
		for (let i = 0; i < 5; i++) expect((await post('verify', { email: 'a@example.com', code: wrong })).status).toBe(400);
		expect((await post('verify', { email: 'a@example.com', code })).status).toBe(400);
	});

	it('refuses old codes, replaced codes and codes for another email', async () => {
		await post('code', { email: 'a@example.com' });
		const old = lastCode();
		expect((await post('verify', { email: 'b@example.com', code: old })).status).toBe(400);
		await wait('11 minutes');
		expect((await post('verify', { email: 'a@example.com', code: old })).status).toBe(400);
		await post('code', { email: 'a@example.com' });
		const replaced = lastCode();
		await wait('1 minute');
		await post('code', { email: 'a@example.com' });
		if (replaced !== lastCode()) {
			expect((await post('verify', { email: 'a@example.com', code: replaced })).status).toBe(400);
		}
		expect((await post('verify', { email: 'a@example.com', code: lastCode() })).status).toBe(200);
	});

	it('limits how many emails can be sent', async () => {
		const together = await Promise.all([1, 2, 3].map(() => post('code', { email: 'a@example.com' })));
		expect(together.map((r) => r.status).sort()).toEqual([200, 429, 429]);
		for (let i = 0; i < 4; i++) {
			await wait('1 minute');
			expect((await post('code', { email: 'a@example.com' })).status).toBe(200);
		}
		await wait('1 minute');
		expect((await post('code', { email: 'a@example.com' })).status).toBe(429);
		expect(emails()).toHaveLength(5);

		const from = { 'x-forwarded-for': '203.0.113.9' };
		for (let i = 0; i < 30; i++) expect((await post('code', { email: `p${i}@example.com` }, from)).status).toBe(200);
		expect((await post('code', { email: 'p30@example.com' }, from)).status).toBe(429);
	});

	it('answers the same whether or not there is an account', async () => {
		await signIn('known@example.com');
		await wait('1 minute');
		const known = await post('code', { email: 'known@example.com' });
		const unknown = await post('code', { email: 'unknown@example.com' });
		expect([known.status, await known.text()]).toEqual([unknown.status, await unknown.text()]);
	});

	it('opens the same account by email and by GitHub', async () => {
		const byGitHub = await me(await signInWithGitHub());
		const byEmail = await me(await signIn('Octocat@GitHub.com'));
		expect(byEmail.id).toBe(byGitHub.id);

		const emailFirst = await me(await signIn('second@example.com'));
		fetchUser.mockResolvedValue(mockGitHubUser({ id: 7, login: 'second', email: 'second@example.com' }));
		expect(await me(await signInWithGitHub())).toMatchObject({ id: emailFirst.id, github: true });
	});

	it('never joins accounts on an email GitHub has not checked', async () => {
		const owner = await me(await signIn('owner@example.com'));
		fetchUser.mockResolvedValue(mockGitHubUser({ id: 8, login: 'other', email: 'owner@example.com', emailVerified: false }));
		const other = await me(await signInWithGitHub());
		expect(other.id).not.toBe(owner.id);
		expect((await me(await signIn('owner@example.com'))).id).toBe(owner.id);
	});

	it('opens the admin page only for an email that was checked', async () => {
		app = createTestApp(pool, github, { ...config, adminEmails: ['boss@example.com'] });
		const overview = async (res: Response) =>
			(await app.request('/api/admin/overview', { headers: { Cookie: cookieHeaderFromResponse(res) } })).status;
		fetchUser.mockResolvedValue(mockGitHubUser({ email: 'boss@example.com', emailVerified: false }));
		expect(await overview(await signInWithGitHub())).toBe(404);
		expect(await overview(await signIn('boss@example.com'))).toBe(200);
	});

	it('keeps suspended accounts out', async () => {
		await signIn('a@example.com');
		await pool.query('UPDATE users SET suspended_at = NOW()');
		const res = await signIn('a@example.com');
		expect(res.status).toBe(403);
		expect(cookieHeaderFromResponse(res)).toBe('');
	});

	it('says so when the email cannot be sent, without repeating the address', async () => {
		const log = vi.spyOn(console, 'error').mockImplementation(() => {});
		fetchMock.mockResolvedValue({ ok: false, status: 422 });
		const res = await post('code', { email: 'a@example.com' });
		expect(res.status).toBe(502);
		expect(JSON.stringify(log.mock.calls) + (await res.text())).not.toContain('a@example.com');
		log.mockRestore();
	});

	it('takes only real emails, sent as JSON', async () => {
		for (const email of ['', 'nope', 'a@b', 'a@example.com,b@example.com', 'a b@example.com', 'a@example.com\nBcc: b@example.com', 5]) {
			expect((await post('code', { email })).status).toBe(400);
		}
		expect((await post('code', { email: 'a@example.com' }, { 'Content-Type': 'text/plain' })).status).toBe(400);
		expect(emails()).toHaveLength(0);
	});

	it('is off until email is set up', async () => {
		expect((await (await app.request('/api/me')).json()).features.emailSignIn).toBe(true);
		app = createTestApp(pool, github, testConfig);
		expect((await (await app.request('/api/me')).json()).features.emailSignIn).toBe(false);
		expect((await post('code', { email: 'a@example.com' })).status).toBe(404);
	});
});
