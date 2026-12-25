import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import { serve } from '@hono/node-server';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Server } from 'node:http';
import { createApp } from '../../api/src/app.js';
import { loadConfig as loadApiConfig } from '../../api/src/config.js';
import { createPool, upsertUser } from '../../api/src/db/index.js';
import { createProject, createProjectToken } from '../../api/src/db/projects.js';
import { setupTestDb } from '../../api/src/test-utils.js';
import { loadConfig } from './config.js';
import { createHttpApp, resetTokenRateLimitBucketsForTests } from './app.js';
import { resetRateLimitBucketsForTests } from './rate-limit.js';

const databaseUrl = process.env.DATABASE_URL;

describe.skipIf(!databaseUrl)('Studio MCP end-to-end', () => {
	let apiBase = '';
	let studioUrl = '';
	let apiServer: Server;
	let mcpServer: Server;
	let projectId = '';
	let token = '';
	let pageId = '';
	let baseVersion = 1;

	beforeAll(async () => {
		resetRateLimitBucketsForTests();
		resetTokenRateLimitBucketsForTests();
		process.env.DATABASE_URL = databaseUrl;
		process.env.SESSION_SECRET = 'test-session-secret-32chars!!!!';
		process.env.PUBLIC_URL = 'http://127.0.0.1:8080';
		process.env.GITHUB_CLIENT_ID = 'test';
		process.env.GITHUB_CLIENT_SECRET = 'test';

		const apiConfig = loadApiConfig();
		const pool = createPool(apiConfig);
		await setupTestDb(pool);
		const { user } = await upsertUser(pool, {
			githubId: 99,
			login: 'studio-bot',
			name: null,
			avatarUrl: null,
			email: null,
		});
		const created = await createProject(pool, user.id, 'Studio e2e');
		projectId = created.id;
		pageId = created.document.project.pages[0]!.id;
		baseVersion = created.version;
		token = `bf_proj_${'b'.repeat(48)}`;
		await createProjectToken(pool, projectId, user.id, 'e2e', ['projects:read', 'projects:write'], token);

		const apiApp = createApp({ config: apiConfig, pool, github: {} as never });
		await new Promise<void>((resolve) => {
			apiServer = serve({ fetch: apiApp.fetch, port: 0 }, (info) => {
				apiBase = `http://127.0.0.1:${info.port}`;
				process.env.BAREFRAME_API_URL = apiBase;
				resolve();
			});
		});

		process.env.PORT = '0';
		process.env.BAREFRAME_MCP_BASE_PATH = '/mcp';
		process.env.BAREFRAME_MCP_RATE_MAX = '10000';
		const mcpConfig = loadConfig();
		const expressApp = createHttpApp(mcpConfig);
		await new Promise<void>((resolve) => {
			mcpServer = expressApp.listen(0, '127.0.0.1', () => {
				const addr = mcpServer.address();
				if (addr && typeof addr === 'object') {
					studioUrl = `http://127.0.0.1:${addr.port}/mcp/studio`;
				}
				resolve();
			});
		});
	});

	afterAll(async () => {
		apiServer?.close();
		mcpServer?.close();
	});

	it('add_screen via MCP appears in project document', async () => {
		const origFetch = globalThis.fetch;
		globalThis.fetch = (input: RequestInfo | URL, init?: RequestInit) => {
			const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
			if (url.startsWith(studioUrl)) {
				const headers = new Headers(init?.headers);
				headers.set('Authorization', `Bearer ${token}`);
				return origFetch(input, { ...init, headers });
			}
			return origFetch(input, init);
		};

		const transport = new StreamableHTTPClientTransport(new URL(studioUrl));
		const client = new Client({ name: 'studio-e2e', version: '1.0.0' });
		await client.connect(transport);

		const toolResult = await client.callTool({
			name: 'add_screen',
			arguments: {
				projectId,
				baseVersion,
				name: 'Checkout',
				pageId,
				presetId: 'mobile',
			},
		});
		expect(toolResult.isError).not.toBe(true);

		const getRes = await fetch(`${apiBase}/api/projects/${projectId}`, {
			headers: { Authorization: `Bearer ${token}` },
		});
		const body = (await getRes.json()) as { document: { project: { frames: { name: string }[] } } };
		expect(body.document.project.frames.some((f) => f.name === 'Checkout')).toBe(true);

		await client.close();
		globalThis.fetch = origFetch;
	});

	it('add_note and list_notes via MCP', async () => {
		const origFetch = globalThis.fetch;
		globalThis.fetch = (input: RequestInfo | URL, init?: RequestInit) => {
			const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
			if (url.startsWith(studioUrl)) {
				const headers = new Headers(init?.headers);
				headers.set('Authorization', `Bearer ${token}`);
				return origFetch(input, { ...init, headers });
			}
			return origFetch(input, init);
		};

		const transport = new StreamableHTTPClientTransport(new URL(studioUrl));
		const client = new Client({ name: 'studio-notes', version: '1.0.0' });
		await client.connect(transport);

		const added = await client.callTool({
			name: 'add_note',
			arguments: { projectId, where: 'Sign up screen', body: 'Signup form lacks labels' },
		});
		expect(added.isError).not.toBe(true);
		const addedText = (added.content as { type: string; text: string }[])[0]?.text ?? '';
		const created = JSON.parse(addedText) as { note: { id: string } };

		const listed = await client.callTool({
			name: 'list_notes',
			arguments: { projectId, status: 'open' },
		});
		const listText = (listed.content as { type: string; text: string }[])[0]?.text ?? '';
		const list = JSON.parse(listText) as { notes: { id: string }[] };
		expect(list.notes.some((n) => n.id === created.note.id)).toBe(true);

		const updated = await client.callTool({
			name: 'update_note',
			arguments: { projectId, noteId: created.note.id, status: 'done' },
		});
		expect(updated.isError).not.toBe(true);

		await client.close();
		globalThis.fetch = origFetch;
	});

	it('designs a page on the grid with pictures, and reads back only what is asked for', async () => {
		const transport = new StreamableHTTPClientTransport(new URL(studioUrl), { requestInit: { headers: { Authorization: `Bearer ${token}` } } });
		const client = new Client({ name: 'studio-design', version: '1.0.0' });
		await client.connect(transport);
		const call = async (name: string, args: Record<string, unknown>) => {
			const result = await client.callTool({ name, arguments: { projectId, ...args } });
			return { isError: result.isError, text: (result.content as { text: string }[])[0]!.text };
		};
		const designed = await call('design_pages', {
			pages: [
				{ name: 'Walks', blocks: [{ kind: 'grid', children: [{ kind: 'image', shape: 'square', span: 4 }, { kind: 'component', slug: 'button', props: { children: 'Book' }, span: 8 }] }] },
				{ name: 'Booked', blocks: [{ kind: 'text', tag: 'h1', text: 'Booked' }] },
			],
			links: [{ from: 'Walks', to: 'Booked', button: 'Book' }],
		});
		expect(designed.isError).not.toBe(true);

		const read = JSON.parse((await call('read_journey', { pages: ['walks'] })).text) as { pages: { name: string; blocks?: unknown[] }[]; links: unknown[] };
		expect(read.pages.find((p) => p.name === 'Walks')!.blocks).toMatchObject([{ kind: 'grid', children: [{ kind: 'image', shape: 'square', span: 4 }, { span: 8 }] }]);
		expect(read.pages.find((p) => p.name === 'Booked')).not.toHaveProperty('blocks');
		expect(read.links).toContainEqual({ from: 'Walks', to: 'Booked', button: 'Book' });

		expect(await call('read_journey', { pages: ['Nope'] })).toMatchObject({ isError: true, text: expect.stringContaining('Booked') });
		expect(await call('render_frame', { frameId: 'Nope' })).toMatchObject({ isError: true, text: expect.stringContaining('Booked') });
		await client.close();
	});
});
