import pg from 'pg';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { GitHubClient } from '../src/auth/github.js';
import {
	createTestApp,
	mockGitHubUser,
	setupTestDb,
	testConfig,
} from '../src/test-utils.js';
import { cookieHeaderFromResponse } from './helpers.js';

describe('telemetry on auth', () => {
	const pool = new pg.Pool({ connectionString: testConfig.databaseUrl });
	const fetchMock = vi.fn().mockResolvedValue({ ok: true, status: 202 });
	let github: GitHubClient;
	const exchangeCode = vi.fn(async () => 'gh-access-token');
	const fetchUser = vi.fn(async () => mockGitHubUser());

	const telemetryConfig = {
		...testConfig,
		telemetryUrl: 'https://t.example.test',
		telemetrySecret: 'sk_test_signup',
	};

	beforeAll(async () => {
		await setupTestDb(pool);
		vi.stubGlobal('fetch', fetchMock);
	});

	beforeEach(async () => {
		await setupTestDb(pool);
		exchangeCode.mockClear();
		fetchUser.mockClear();
		fetchMock.mockClear();
		github = { exchangeCode, fetchUser };
	});

	afterAll(async () => {
		await pool.end();
		vi.unstubAllGlobals();
	});

	it('fires signup exactly once for a new GitHub account', async () => {
		const app = createTestApp(pool, github, telemetryConfig);
		const start = await app.request('/api/auth/github?returnTo=/app');
		const oauthCookie = cookieHeaderFromResponse(start);
		const state = new URL(start.headers.get('location')!).searchParams.get('state')!;

		const callback = await app.request(
			`/api/auth/github/callback?code=good&state=${encodeURIComponent(state)}`,
			{ headers: { Cookie: oauthCookie } },
		);
		expect(callback.status).toBe(302);
		await new Promise((r) => setTimeout(r, 20));
		const signupPosts = fetchMock.mock.calls.filter((c) => String(c[0]).endsWith('/v1/signup'));
		expect(signupPosts).toHaveLength(1);
		const body = JSON.parse(String(signupPosts[0]![1]!.body));
		expect(body.method).toBe('github');
		expect(signupPosts[0]![1]!.headers.Authorization).toBe('Bearer sk_test_signup');
	});

	it('fires login (not signup) when the user already exists', async () => {
		await pool.query(
			`INSERT INTO users (github_id, login, name, avatar_url, email) VALUES ($1, $2, $3, $4, $5)`,
			[424242, 'octocat', 'The Octocat', null, 'octocat@github.com'],
		);
		const app = createTestApp(pool, github, telemetryConfig);
		const start = await app.request('/api/auth/github');
		const oauthCookie = cookieHeaderFromResponse(start);
		const state = new URL(start.headers.get('location')!).searchParams.get('state')!;

		await app.request(`/api/auth/github/callback?code=good&state=${encodeURIComponent(state)}`, {
			headers: { Cookie: oauthCookie },
		});
		await new Promise((r) => setTimeout(r, 20));
		const signupPosts = fetchMock.mock.calls.filter((c) => String(c[0]).endsWith('/v1/signup'));
		expect(signupPosts).toHaveLength(0);
		const eventPosts = fetchMock.mock.calls.filter((c) => String(c[0]).endsWith('/v1/events'));
		expect(eventPosts.length).toBeGreaterThanOrEqual(1);
		const eventBody = JSON.parse(String(eventPosts[0]![1]!.body));
		expect(eventBody).toEqual({ name: 'login', path: '/sign-in', device: 'server', props: { method: 'github' } });
		expect(eventPosts).toHaveLength(1);
	});

	async function signIn(app: ReturnType<typeof createTestApp>, start = '/api/auth/github') {
		const begin = await app.request(start);
		const state = new URL(begin.headers.get('location')!).searchParams.get('state')!;
		return app.request(`/api/auth/github/callback?code=good&state=${encodeURIComponent(state)}`, {
			headers: { Cookie: cookieHeaderFromResponse(begin) },
		});
	}
	const counted = () => fetchMock.mock.calls.filter((c) => /\/v1\/(signup|events)$/.test(String(c[0])));

	it('counts nothing when the person could not be signed in', async () => {
		vi.spyOn(console, 'error').mockImplementationOnce(() => {});
		await pool.query('ALTER TABLE sessions RENAME TO sessions_away');
		try {
			expect((await signIn(createTestApp(pool, github, telemetryConfig))).status).toBe(500);
		} finally {
			await pool.query('ALTER TABLE sessions_away RENAME TO sessions');
		}
		await new Promise((r) => setTimeout(r, 20));
		expect(counted()).toHaveLength(0);
	});

	it('does not count connecting GitHub from the app as a login', async () => {
		const app = createTestApp(pool, github, telemetryConfig);
		await signIn(app);
		await signIn(app, '/api/auth/github/install');
		await new Promise((r) => setTimeout(r, 20));
		expect(counted().map((c) => String(c[0]))).toEqual(['https://t.example.test/v1/signup']);
	});

	it('marks a sign-up and a login started from the test link', async () => {
		const app = createTestApp(pool, github, telemetryConfig);
		await signIn(app, '/api/auth/github?test=1');
		await signIn(app, '/api/auth/github?test=1');
		await signIn(app);
		await new Promise((r) => setTimeout(r, 20));
		const props = counted().map((c) => JSON.parse(String(c[1]!.body)).props);
		expect(props).toEqual([
			{ method: 'github', test: true, own: true },
			{ method: 'github', test: true, own: true },
			{ method: 'github' },
		]);
	});

	it('signs people up and in when Telemetry is down or hanging', async () => {
		const app = createTestApp(pool, github, telemetryConfig);
		fetchMock.mockRejectedValueOnce(new Error('down'));
		expect((await signIn(app)).status).toBe(302);
		fetchMock.mockReturnValueOnce(new Promise(() => {}));
		const began = Date.now();
		const res = await signIn(app);
		expect(res.status).toBe(302);
		expect(res.headers.get('set-cookie')).toContain('bareframe_session');
		expect(Date.now() - began).toBeLessThan(1500);
		expect(counted()).toHaveLength(2);
	});
});