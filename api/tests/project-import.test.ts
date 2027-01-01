import { randomUUID } from 'node:crypto';
import { createEmptyProjectDocument, defaultNewId, type ProjectDocument } from '@bareframe/designer-core';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createPool } from '../src/db/index.js';
import { LIMITS } from '../src/plans/limits.js';
import { createTestApp, mockGitHubUser, setupTestDb, testConfig } from '../src/test-utils.js';
import { cookieHeaderFromResponse } from './helpers.js';

/** Projects designed in the browser before signing in. */

const doc = (name: string): ProjectDocument => createEmptyProjectDocument('browser', name, 'light', { newId: defaultNewId });

describe('moving a project from the browser to an account', () => {
	const pool = createPool(testConfig);

	beforeAll(() => setupTestDb(pool));
	afterAll(() => pool.end());

	async function signIn(id: number) {
		const app = createTestApp(pool, { exchangeCode: async () => 'token', fetchUser: async () => mockGitHubUser({ id, login: `u${id}`, email: `u${id}@example.com` }) });
		const start = await app.request('/api/auth/github?returnTo=/app');
		const state = new URL(start.headers.get('location')!).searchParams.get('state')!;
		const done = await app.request(`/api/auth/github/callback?code=ok&state=${encodeURIComponent(state)}`, {
			headers: { Cookie: cookieHeaderFromResponse(start) },
		});
		const headers = { Cookie: cookieHeaderFromResponse(done), 'Content-Type': 'application/json' };
		const send = (method: string, path: string, body?: unknown) =>
			app.request(`/api/projects${path}`, { method, headers, body: body ? JSON.stringify(body) : undefined });
		return {
			send,
			move: (projectId: string, document: unknown) => send('POST', '/import', { id: projectId, document }),
			list: async () => ((await (await send('GET', '')).json()) as { projects: { id: string; name: string; version: number }[] }).projects,
		};
	}

	it('keeps its id and its work, and sending it again changes nothing', async () => {
		const me = await signIn(1);
		const id = randomUUID();
		const document = doc('Walks');
		const replies = await Promise.all([me.move(id, document), me.move(id, document), me.move(id, document)]);
		expect(replies.map((r) => r.status).sort()).toEqual([200, 200, 201]);
		// Only the view moved.
		document.project.canvas = { zoom: 0.5, x: 40, y: 2 };
		expect((await me.move(id, document)).status).toBe(200);
		expect(await me.list()).toMatchObject([{ id, name: 'Walks', version: 1 }]);
		const saved = (await (await me.send('GET', `/${id}`)).json()) as { document: ProjectDocument };
		expect(saved.document.project.pages).toEqual(document.project.pages);
	});

	it('takes newer work until the project has been edited in the account', async () => {
		const me = await signIn(2);
		const id = randomUUID();
		await me.move(id, doc('First'));
		expect((await me.move(id, doc('Second'))).status).toBe(200);
		expect(await me.list()).toMatchObject([{ id, name: 'Second', version: 2 }]);
		expect((await me.move(id, doc('Third'))).status).toBe(409);
		expect(await me.list()).toMatchObject([{ id, name: 'Second', version: 2 }]);
	});

	it('never touches someone else’s project', async () => {
		const [me, other] = [await signIn(3), await signIn(4)];
		const id = randomUUID();
		await me.move(id, doc('Mine'));
		expect((await other.move(id, doc('Theirs'))).status).toBe(409);
		expect(await other.list()).toEqual([]);
		expect(await me.list()).toMatchObject([{ name: 'Mine', version: 1 }]);
	});

	it('refuses anything that isn’t a project, and anyone not signed in', async () => {
		const me = await signIn(5);
		expect((await me.move('not-an-id', doc('Walks'))).status).toBe(400);
		expect((await me.move(randomUUID(), { project: {} })).status).toBe(400);
		const app = createTestApp(pool, {} as never);
		const res = await app.request('/api/projects/import', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: randomUUID(), document: doc('Walks') }) });
		expect(res.status).toBe(401);
	});

	it('counts towards the project limit, and leaves nothing behind when refused', async () => {
		const me = await signIn(6);
		const before = LIMITS.maxProjects;
		LIMITS.maxProjects = 1;
		try {
			const first = randomUUID();
			const document = doc('One');
			expect((await me.move(first, document)).status).toBe(201);
			expect((await me.move(randomUUID(), doc('Two'))).status).toBe(429);
			expect((await me.move(first, document)).status).toBe(200);
			expect(await me.list()).toHaveLength(1);
		} finally {
			LIMITS.maxProjects = before;
		}
	});
});
