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
		expect(eventBody.name).toBe('login');
	});
});