import { describe, expect, it, beforeAll, afterAll } from 'vitest';
import { serve } from '@hono/node-server';
import type { Server } from 'node:http';
import { createApp } from '../src/app.js';
import { loadConfig } from '../src/config.js';
import { createPool } from '../src/db/index.js';
import { createProject, createProjectToken, getProjectById } from '../src/db/projects.js';
import { upsertUser } from '../src/db/index.js';
import { createTestApp, mockGitHubUser, setupTestDb } from '../src/test-utils.js';
import { cookieHeaderFromResponse } from './helpers.js';
import { resetProjectEventBusForTests } from '../src/projects/events.js';

describe('designer projects API', () => {
	let pool: ReturnType<typeof createPool>;
	let baseUrl = '';
	let server: Server;

	beforeAll(async () => {
		resetProjectEventBusForTests();
		process.env.SESSION_SECRET = 'test-session-secret-32chars!!!!';
		process.env.PUBLIC_URL = 'http://127.0.0.1:8080';
		process.env.GITHUB_CLIENT_ID = 'test';
		process.env.GITHUB_CLIENT_SECRET = 'test';
		const config = loadConfig();
		pool = createPool(config);
		await setupTestDb(pool);
		const app = createApp({ config, pool, github: {} as never });
		await new Promise<void>((resolve) => {
			server = serve({ fetch: app.fetch, port: 0 }, (info) => {
				baseUrl = `http://127.0.0.1:${info.port}`;
				resolve();
			});
		});
	});

	afterAll(async () => {
		server?.close();
		await pool.end();
	});

	it('creates a project with token auth roundtrip', async () => {
		const { user } = await upsertUser(pool, {
			githubId: 42,
			login: 'sam',
			name: 'Sam',
			avatarUrl: null,
			email: null,
		});
		const created = await createProject(pool, user.id, 'Hookoh flows');
		const tokenPlain = `bf_proj_${'a'.repeat(48)}`;
		await createProjectToken(pool, created.id, user.id, 'bot', ['projects:read', 'projects:write'], tokenPlain);

		const listRes = await fetch(`${baseUrl}/api/projects`, {
			headers: { Authorization: `Bearer ${tokenPlain}` },
		});
		expect(listRes.status).toBe(200);
		const list = (await listRes.json()) as { projects: { id: string }[] };
		expect(list.projects[0]?.id).toBe(created.id);

		const cmdRes = await fetch(`${baseUrl}/api/projects/${created.id}/commands`, {
			method: 'POST',
			headers: {
				Authorization: `Bearer ${tokenPlain}`,
				'Content-Type': 'application/json',
			},
			body: JSON.stringify({
				baseVersion: 1,
				command: { type: 'add_frame', pageId: created.document.project.pages[0]?.id, name: 'Screen' },
			}),
		});
		expect(cmdRes.status).toBe(200);
		const cmdBody = (await cmdRes.json()) as { version: number; effects: { frameId?: string } };
		expect(cmdBody.version).toBe(2);
		expect(cmdBody.effects.frameId).toBeTruthy();

		const getRes = await fetch(`${baseUrl}/api/projects/${created.id}`, {
			headers: { Authorization: `Bearer ${tokenPlain}` },
		});
		const project = (await getRes.json()) as { version: number; document: { project: { frames: unknown[] } } };
		expect(project.version).toBe(2);
		expect(project.document.project.frames.length).toBe(1);
	});

	it('needs a name, and renames from the list and from the designer', async () => {
		const github = { exchangeCode: async () => 'token', fetchUser: async () => mockGitHubUser() };
		const app = createTestApp(pool, github);
		const start = await app.request('/api/auth/github?returnTo=/app');
		const state = new URL(start.headers.get('location')!).searchParams.get('state')!;
		const signedIn = await app.request(`/api/auth/github/callback?code=ok&state=${encodeURIComponent(state)}`, {
			headers: { Cookie: cookieHeaderFromResponse(start) },
		});
		const Cookie = cookieHeaderFromResponse(signedIn);
		const send = (method: string, path: string, body: unknown) =>
			app.request(`/api/projects${path}`, { method, headers: { Cookie, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
		type Saved = { id: string; name: string; version: number; document: { project: { name: string } } };
		const read = async (id: string) => (await (await app.request(`/api/projects/${id}`, { headers: { Cookie } })).json()) as Saved;

		expect((await send('POST', '', { name: '   ' })).status).toBe(400);
		const { id } = (await (await send('POST', '', { name: ' Walks ' })).json()) as Saved;
		expect((await read(id)).name).toBe('Walks');

		expect((await send('PATCH', `/${id}`, { name: ' ' })).status).toBe(400);
		expect(await (await send('PATCH', `/${id}`, { name: ' Weekend walks ' })).json()).toEqual({ name: 'Weekend walks', version: 2 });
		const renamed = await read(id);
		expect(renamed).toMatchObject({ name: 'Weekend walks', version: 2, document: { project: { name: 'Weekend walks' } } });

		const save = (name: string, baseVersion: number) =>
			send('PUT', `/${id}/document`, { document: { ...renamed.document, project: { ...renamed.document.project, name } }, baseVersion });
		expect((await save('Trailhead', 2)).status).toBe(200);
		expect(await read(id)).toMatchObject({ name: 'Trailhead', version: 3, document: { project: { name: 'Trailhead' } } });
		// A blank name keeps the one it had.
		expect((await save('', 3)).status).toBe(200);
		expect((await read(id)).name).toBe('Trailhead');

		const other = await upsertUser(pool, { githubId: 77, login: 'other', name: 'Other', avatarUrl: null, email: null });
		const theirs = await createProject(pool, other.user.id, 'Theirs');
		expect((await send('PATCH', `/${theirs.id}`, { name: 'Mine now' })).status).toBeGreaterThanOrEqual(403);
		expect((await getProjectById(pool, theirs.id))!.name).toBe('Theirs');
	});
});
