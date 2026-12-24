import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import { serve } from '@hono/node-server';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Server } from 'node:http';
import { createApp } from '../../api/src/app.js';
import { loadConfig as loadApiConfig } from '../../api/src/config.js';
import { createPool, upsertUser } from '../../api/src/db/index.js';
import { createAccountToken } from '../../api/src/db/accountTokens.js';
import { randomToken } from '../../api/src/auth/crypto.js';
import { setupTestDb } from '../../api/src/test-utils.js';
import { loadConfig } from './config.js';
import { createHttpApp, resetTokenRateLimitBucketsForTests } from './app.js';
import { resetRateLimitBucketsForTests } from './rate-limit.js';

const databaseUrl = process.env.DATABASE_URL;

describe.skipIf(!databaseUrl)('Studio MCP prototype tools', () => {
	let apiServer: Server;
	let mcpServer: Server;
	let studioUrl = '';
	let accountToken = '';

	beforeAll(async () => {
		resetRateLimitBucketsForTests();
		resetTokenRateLimitBucketsForTests();
		process.env.DATABASE_URL = databaseUrl;
		process.env.SESSION_SECRET = 'test-session-secret-32chars!!!!';
		process.env.PUBLIC_URL = 'http://127.0.0.1:8080';
		process.env.GITHUB_CLIENT_ID = 'test';
		process.env.GITHUB_CLIENT_SECRET = 'test';
		process.env.LLM_ADAPTER = 'fixture';
		const apiConfig = loadApiConfig();
		const pool = createPool(apiConfig);
		await setupTestDb(pool);
		const { user } = await upsertUser(pool, {
			githubId: 88,
			login: 'mcp-acc',
			name: null,
			avatarUrl: null,
			email: null,
		});
		accountToken = `bf_acc_${randomToken(32)}`;
		await createAccountToken(
			pool,
			user.id,
			'MCP',
			['projects:create', 'projects:write', 'share:create'],
			accountToken,
		);

		const apiApp = createApp({ config: apiConfig, pool, github: {} as never });
		await new Promise<void>((resolve) => {
			apiServer = serve({ fetch: apiApp.fetch, port: 0 }, (info) => {
				process.env.BAREFRAME_API_URL = `http://127.0.0.1:${info.port}`;
				resolve();
			});
		});

		process.env.BAREFRAME_MCP_BASE_PATH = '/mcp';
		process.env.BAREFRAME_MCP_RATE_MAX = '10000';
		const mcpConfig = loadConfig();
		const expressApp = createHttpApp(mcpConfig);
		await new Promise<void>((resolve) => {
			mcpServer = expressApp.listen(0, '127.0.0.1', () => {
				const addr = mcpServer.address();
				if (addr && typeof addr === 'object') studioUrl = `http://127.0.0.1:${addr.port}/mcp/studio`;
				resolve();
			});
		});
	});

	afterAll(() => {
		apiServer?.close();
		mcpServer?.close();
	});

	it('create_project via account token', async () => {
		const origFetch = globalThis.fetch;
		globalThis.fetch = (input: RequestInfo | URL, init?: RequestInit) => {
			const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
			if (url.startsWith(studioUrl)) {
				const headers = new Headers(init?.headers);
				headers.set('Authorization', `Bearer ${accountToken}`);
				return origFetch(input, { ...init, headers });
			}
			return origFetch(input, init);
		};
		const transport = new StreamableHTTPClientTransport(new URL(studioUrl));
		const client = new Client({ name: 'studio-acc', version: '1.0.0' });
		await client.connect(transport);
		const result = await client.callTool({ name: 'create_project', arguments: { name: 'MCP created' } });
		const text = (result.content as { type: string; text: string }[])[0]?.text ?? '';
		const data = JSON.parse(text) as { id: string };
		expect(data.id).toBeTruthy();
		await client.close();
		globalThis.fetch = origFetch;
	});

	it('designs a journey, reads it back, and saves a check the owner can see', async () => {
		const transport = new StreamableHTTPClientTransport(new URL(studioUrl), {
			requestInit: { headers: { Authorization: `Bearer ${accountToken}` } },
		});
		const client = new Client({ name: 'studio-journey', version: '1.0.0' });
		await client.connect(transport);
		const call = async (name: string, args: Record<string, unknown>) => {
			const result = await client.callTool({ name, arguments: args });
			return { isError: Boolean(result.isError), text: (result.content as { text: string }[])[0]?.text ?? '' };
		};
		expect(client.getInstructions()).toContain('design_pages');

		const { id: projectId } = JSON.parse((await call('create_project', { name: 'Walks' })).text) as { id: string };
		const designed = await call('design_pages', {
			projectId,
			pages: [
				{ name: 'Find a walk', blocks: [{ kind: 'text', tag: 'h1', text: 'Find a walk' }, { kind: 'component', slug: 'button', props: { children: 'Show walks' } }] },
				{ name: 'Results', blocks: [] },
			],
			links: [{ from: 'Find a walk', to: 'Results', button: 'Show walks' }],
		});
		expect(designed).toEqual({ isError: false, text: 'Saved. The project has 2 pages (Find a walk, Results) and 1 link.' });

		const read = JSON.parse((await call('read_journey', { projectId })).text);
		expect(read.pages[0].blocks).toHaveLength(2);
		expect(read.links).toEqual([{ from: 'Find a walk', to: 'Results', button: 'Show walks', label: 'Show walks' }]);

		// Mistakes come back in words the AI can act on.
		const wrong = await call('design_pages', { projectId, pages: [{ name: 'X', blocks: [{ kind: 'component', slug: 'carousel' }] }] });
		expect(wrong.isError).toBe(true);
		expect(wrong.text).toContain('Unknown component');
		expect((await call('save_check', { projectId, findings: [{ page: 'Nope', title: 'a', why: 'b' }] })).text).toContain('Pages: Find a walk, Results');

		const findings = [{ page: 'results', title: 'Nothing to pick', why: 'The page is empty.', fix: 'List the walks.', peopleLeave: true }];
		expect((await call('save_check', { projectId, findings })).text).toContain('Saved 1 finding.');
		const api = (path: string) =>
			fetch(`${process.env.BAREFRAME_API_URL}/api/projects/${projectId}${path}`, { headers: { Authorization: `Bearer ${accountToken}` } }).then((r) => r.json());
		const { runs } = await api('/reviews');
		const run = await api(`/reviews/${runs[0].id}`);
		expect(run.status).toBe('completed');
		expect(run.issues[0]).toMatchObject({ category: 'drop_off_estimate', pageId: read.pages[1].id, title: 'Nothing to pick' });
		await client.close();
	});
});
