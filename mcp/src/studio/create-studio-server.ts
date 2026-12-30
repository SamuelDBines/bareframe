import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import * as z from 'zod';
import { getComponent, listComponents, loadCatalog } from '../catalog.js';
import { MAX_COLUMNS, PAGE_COMPONENTS, PAGE_THEMES, SAMPLE_FIELDS } from '@bareframe/designer-core';
import { createStudioApiClient, type StudioApiClient } from './api-client.js';

export const STUDIO_TOOL_NAMES = [
	'list_projects',
	'get_project',
	'create_project',
	'read_journey',
	'design_pages',
	'save_check',
	'create_share_link',
	'generate_flow',
	'generate_screen_design',
	'generate_all_designs',
	'create_click_through_prototype',
	'create_canvas',
	'add_screen',
	'add_component',
	'add_connector',
	'add_annotation',
	'update_node',
	'delete_node',
	'import_screenshots',
	'get_upload_url',
	'create_flow_map',
	'screenshot_url',
	'render_frame',
	'list_recordings',
	'build_flow_from_recording',
	'review_project',
	'list_notes',
	'add_note',
	'update_note',
	'check_url',
	'list_templates',
	'insert_template',
] as const;

const PAGE_COMPONENT_GUIDE = Object.entries(PAGE_COMPONENTS)
	.map(([slug, c]) => `- ${slug}: ${c.props}`)
	.join('\n');

const INSTRUCTIONS = `Bareframe is a canvas for roughing out responsive pages from real components and linking them into a click-through journey.

The usual way to work:
1. list_projects or create_project.
2. read_journey to see the pages and links.
3. design_pages to add or change pages and link them. The person sees changes appear on their canvas.
4. save_check to tell them where people would get stuck. It appears beside their canvas.
5. create_share_link with play=true for a link to the click-through prototype.

Prefer these over the lower-level tools, which edit one node at a time.`;

const BLOCK_GUIDE = `Blocks, top to bottom:
- { "kind": "text", "tag": "h1" | "h2" | "h3" | "p", "text": "..." }
- { "kind": "component", "slug": "button", "props": { "children": "Continue" } }
- { "kind": "image", "shape": "wide" | "square" | "tall" | "banner" | "video", "alt": "What it shows" } a grey placeholder; there is no need to find a picture
- { "kind": "grid", "children": [blocks] } side by side on the project's columns (12 unless changed), sharing the width evenly. Use it for cards, a picture beside words, forms beside a summary. A child takes "span": 8 for its width in columns and "start": 3 to begin at a column. It becomes one column on phones; "stackOnPhone": false keeps two, for galleries
- { "kind": "row", "children": [blocks] } side by side at their own size and centred on each other, for buttons, a logo and links
- { "kind": "stack", "children": [blocks] } one above the other
- { "kind": "section", "children": [blocks] } a bordered box
Groups and components also take "layout": { "gap", "padding": [top, right, bottom, left], "align": "start" | "center" | "end" | "stretch", "justify": "start" | "center" | "end" | "space-between", "widthMode": "fill" | "hug", "maxWidth" }. Pages have margins already.
Write real words where they matter to the journey (headings, buttons, labels). Where the words aren't decided, use lorem ipsum.
In the prototype, empty fields fill themselves in when clicked: emails, names, addresses and so on from their label, and date pickers with tomorrow at 10:00. Ask for dates with a datepicker, not a field. Where the label doesn't say enough, give the component an "example": "100 paying customers".
Any block takes "showOn": "phone" | "larger" to appear only at that size, such as a row of links on larger screens and a dropdown-menu called "Menu" on phones.

Components and their props:
${PAGE_COMPONENT_GUIDE}`;

type ProjectSummary = { id: string; name: string; version: number; updatedAt?: string };

export function createBareframeStudioMcpServer(api: StudioApiClient): McpServer {
	const catalog = loadCatalog();
	const server = new McpServer(
		{
			name: 'bareframe-studio',
			version: catalog.bareframeVersion,
		},
		{ capabilities: { logging: {} }, instructions: INSTRUCTIONS },
	);

	async function loadProject(projectId: string) {
		return api.request<{
			id: string;
			name: string;
			version: number;
			document: {
				project: {
					pages: { id: string; name: string; rootNodeId: string }[];
					frames: { id: string; pageId: string; ghost?: boolean }[];
				};
			};
		}>(`/api/projects/${projectId}`);
	}

	server.registerTool(
		'list_projects',
		{
			description: 'List Bareframe Designer projects visible to the current project token or user session.',
			inputSchema: z.object({}),
		},
		async () => {
			const data = await api.request<{ projects: ProjectSummary[] }>('/api/projects');
			return { content: [{ type: 'text', text: JSON.stringify(data, null, 2) }] };
		},
	);

	server.registerTool(
		'get_project',
		{
			description: 'Fetch a project document and optimistic-concurrency version.',
			inputSchema: {
				projectId: z.string().describe('Project UUID'),
			},
		},
		async ({ projectId }) => {
			const data = await loadProject(projectId);
			return { content: [{ type: 'text', text: JSON.stringify(data, null, 2) }] };
		},
	);

	server.registerTool(
		'create_project',
		{
			description:
				'Create a new Bareframe project (requires account token with projects:create). It starts with one empty page called Home, which design_pages fills or replaces.',
			inputSchema: {
				name: z.string().optional(),
				themeId: z.string().optional(),
			},
		},
		async (args) => {
			const data = await api.request<{ id: string; name: string; version: number; document: unknown }>(
				'/api/projects',
				{
					method: 'POST',
					body: JSON.stringify({ name: args.name, themeId: args.themeId ?? 'light' }),
				},
			);
			const { id, name, version } = data;
			return { content: [{ type: 'text', text: JSON.stringify({ id, name, version }) }] };
		},
	);

	server.registerTool(
		'read_journey',
		{
			description:
				'Read every page as plain blocks, and the links between them. This is the same shape design_pages takes, so read before you change a page. To check a design for problems, read it with this and then call save_check.',
			inputSchema: {
				projectId: z.string(),
				pages: z.array(z.string()).optional().describe('Only the blocks of these pages, by name or id. An empty list gives just the page names and links'),
			},
			annotations: { readOnlyHint: true },
		},
		async ({ projectId, pages }) => {
			const journey = await api.request<{ pages: { id: string; name: string; blocks?: unknown[] }[] }>(`/api/projects/${projectId}/journey`);
			if (pages) {
				const wanted = new Set(pages.map((p) => p.trim().toLowerCase()));
				const known = (p: { id: string; name: string }) => wanted.has(p.id.toLowerCase()) || wanted.has(p.name.trim().toLowerCase());
				if (wanted.size && !journey.pages.some(known)) {
					return { isError: true, content: [{ type: 'text', text: `None of those pages exist. Pages: ${journey.pages.map((p) => p.name).join(', ')}` }] };
				}
				journey.pages = journey.pages.map((p) => (known(p) ? p : { ...p, blocks: undefined }));
			}
			return { content: [{ type: 'text', text: JSON.stringify(journey) }] };
		},
	);

	server.registerTool(
		'design_pages',
		{
			description: `Add or change pages and link them into a journey, all in one call. A page whose name already exists has its content replaced, so send all of its blocks; pages you don't mention stay as they are. Pages are responsive: design one version for desktop, tablet and mobile.

Links go from a button to a page, so the prototype can be clicked through. Include the paths where things go wrong (no results, payment declined), not only the happy one.
- "button" is matched by its words, and the first match on the page wins, so give buttons on one page different words.
- When a button can lead to different pages, give it one link for each and a "when": { "from": "Basket", "to": "Pay", "button": "Buy", "when": { "question": "Signed in?", "answer": "Yes" } } and the same from "Basket" to "Sign in" with the answer "No". Pressing the button in the prototype asks the question and follows the answer. A link from that button without a "when" is for every other answer. Reuse the same question on other pages when it is the same thing, so it is only asked once.
- A link without a "button" is still clickable: the prototype lists every link under the screen. Use one for something that happens by itself, such as "Session ran out".
- Items inside a dropdown-menu can't be linked. Link the same pages from buttons, or without a "button".
- A header or footer is part of each page, so repeat it on the pages that need it. Don't link its buttons on every page: that buries the journey under lines. Link the ones people need to get through it.

${BLOCK_GUIDE}`,
			inputSchema: {
				projectId: z.string(),
				pages: z
					.array(
						z.object({
							id: z.string().optional().describe('Only needed when two pages share a name'),
							name: z.string(),
							blocks: z.array(z.record(z.unknown())).describe('Blocks as described above'),
						}),
					)
					.optional(),
				links: z
					.array(
						z.object({
							from: z.string().describe('Page name'),
							to: z.string().describe('Page name'),
							button: z.string().optional().describe('The words on the button that leads there'),
							label: z.string().optional().describe('What happens, when it is not a button, such as "No results"'),
							when: z
								.object({ question: z.string(), answer: z.string() })
								.optional()
								.describe('Only follow this link when the question has this answer, such as "Signed in?" "Yes"'),
						}),
					)
					.optional(),
				removeLinks: z.array(z.object({ from: z.string(), to: z.string() })).optional(),
				start: z.string().optional().describe('The page the prototype starts on'),
				theme: z.enum(PAGE_THEMES).optional().describe('The look of every page'),
				sample: z
					.object(Object.fromEntries(Object.keys(SAMPLE_FIELDS).map((k) => [k, z.string().optional()])))
					.optional()
					.describe(`Made-up details the prototype fills fields in with: ${Object.keys(SAMPLE_FIELDS).join(', ')}. Sensible ones are used for any left out`),
				grid: z
					.object({ columns: z.number().int().min(1).max(MAX_COLUMNS), gap: z.number().min(0).max(80) })
					.optional()
					.describe('The columns pages line up to. 12 columns with a 16 gap unless set; only change it if asked. Pages already designed keep theirs'),
			},
		},
		async ({ projectId, ...journey }) => {
			const { version } = await api.request<{ version: number }>(`/api/projects/${projectId}/journey`);
			const result = await api.request<{ version: number; effects: { notes: string[] } }>(`/api/projects/${projectId}/commands`, {
				method: 'POST',
				body: JSON.stringify({ baseVersion: version, command: { type: 'design_pages', journey } }),
			});
			const saved = await api.request<{ pages: { name: string }[]; links: unknown[] }>(`/api/projects/${projectId}/journey`);
			const text = [
				`Saved. The project has ${saved.pages.length} pages (${saved.pages.map((p) => p.name).join(', ')}) and ${saved.links.length} link${saved.links.length === 1 ? '' : 's'}.`,
				...result.effects.notes,
			].join('\n');
			return { content: [{ type: 'text', text }] };
		},
	);

	server.registerTool(
		'save_check',
		{
			description: `Save what you found wrong with a journey, so it shows beside the person's canvas. Read the pages with read_journey first, then think as a first-time visitor going from page to page.

Look for: a page with no way on, two buttons that seem to do the same thing, being asked for an account or details before seeing why, words that don't say what happens next, and missing pages for when things go wrong.

These are rough drafts, so ignore placeholder copy and plain styling. Aim for 6 findings or fewer, worst first, and only ones you can point to. Each call replaces the check shown before it; send an empty list if nothing is wrong.`,
			inputSchema: {
				projectId: z.string(),
				findings: z
					.array(
						z.object({
							page: z.string().optional().describe('Page name'),
							title: z.string().describe('What is wrong, in under 10 words'),
							why: z.string().describe('One or two plain sentences on where someone gets stuck'),
							fix: z.string().optional().describe('One concrete change'),
							peopleLeave: z.boolean().optional().describe('True only if people would probably give up here'),
						}),
					)
					.max(20),
			},
		},
		async ({ projectId, findings }) => {
			const { saved } = await api.request<{ saved: number }>(`/api/projects/${projectId}/findings`, {
				method: 'POST',
				body: JSON.stringify({ findings }),
			});
			return { content: [{ type: 'text', text: `Saved ${saved} finding${saved === 1 ? '' : 's'}. They show in the AI check panel beside the canvas.` }] };
		},
	);

	server.registerTool(
		'create_share_link',
		{
			description: 'Mint a public share link for a project. Set play=true for a prototype player URL.',
			inputSchema: {
				projectId: z.string(),
				play: z.boolean().optional(),
				startFrameId: z.string().optional(),
			},
		},
		async (args) => {
			const data = await api.request(`/api/projects/${args.projectId}/share`, {
				method: 'POST',
				body: JSON.stringify({ play: args.play ?? false, startFrameId: args.startFrameId }),
			});
			return { content: [{ type: 'text', text: JSON.stringify(data, null, 2) }] };
		},
	);

	server.registerTool(
		'generate_flow',
		{
			description: 'Generate or refine the journey flow from a product description (uses plan limits).',
			inputSchema: {
				projectId: z.string(),
				baseVersion: z.number().int().positive(),
				description: z.string().min(10).optional(),
				platform: z.enum(['mobile', 'tablet', 'desktop', 'all']).optional(),
				instruction: z.string().min(3).optional(),
			},
		},
		async (args) => {
			const data = await api.request(`/api/projects/${args.projectId}/flow/generate`, {
				method: 'POST',
				body: JSON.stringify({
					baseVersion: args.baseVersion,
					description: args.description,
					platform: args.platform,
					instruction: args.instruction,
				}),
			});
			return { content: [{ type: 'text', text: JSON.stringify(data, null, 2) }] };
		},
	);

	server.registerTool(
		'generate_screen_design',
		{
			description: 'Generate UI design for one screen (page) on a device preset.',
			inputSchema: {
				projectId: z.string(),
				baseVersion: z.number().int().positive(),
				frameId: z.string().optional(),
				pageId: z.string().optional(),
				device: z.enum(['phone', 'tablet', 'desktop']),
			},
		},
		async (args) => {
			let pageId = args.pageId;
			if (!pageId && args.frameId) {
				const proj = await loadProject(args.projectId);
				const frames = proj.document.project.frames;
				pageId = frames.find((f) => f.id === args.frameId)?.pageId;
			}
			if (!pageId) {
				return { isError: true, content: [{ type: 'text', text: 'Provide pageId or frameId' }] };
			}
			const data = await api.request(`/api/projects/${args.projectId}/screens/${pageId}/design`, {
				method: 'POST',
				body: JSON.stringify({ baseVersion: args.baseVersion, device: args.device }),
			});
			return { content: [{ type: 'text', text: JSON.stringify(data, null, 2) }] };
		},
	);

	server.registerTool(
		'generate_all_designs',
		{
			description: 'Queue design generation for every non-ghost screen in the project.',
			inputSchema: {
				projectId: z.string(),
				device: z.enum(['phone', 'tablet', 'desktop']),
			},
		},
		async (args) => {
			const proj = await loadProject(args.projectId);
			type DocShape = {
				version: number;
				document: { project: { pages: { id: string }[]; frames: { id: string; pageId: string; ghost?: boolean }[] } };
			};
			const full = proj as unknown as DocShape;
			let version = full.version;
			const frames = full.document.project.frames.filter((f) => !f.ghost);
			const pageIds = [...new Set(frames.map((f) => f.pageId))];
			const results: unknown[] = [];
			for (const pageId of pageIds) {
				const data = await api.request(`/api/projects/${args.projectId}/screens/${pageId}/design`, {
					method: 'POST',
					body: JSON.stringify({ baseVersion: version, device: args.device }),
				});
				results.push({ pageId, ...(data as object) });
				version = (data as { version: number }).version ?? version;
			}
			return { content: [{ type: 'text', text: JSON.stringify({ version, results }, null, 2) }] };
		},
	);

	server.registerTool(
		'create_click_through_prototype',
		{
			description:
				'One-shot: create project, generate flow + designs for a device, mint playable share link.',
			inputSchema: {
				description: z.string().min(10),
				platform: z.enum(['mobile', 'tablet', 'desktop', 'all']),
				name: z.string().optional(),
				device: z.enum(['phone', 'tablet', 'desktop']).optional(),
			},
		},
		async (args) => {
			const device =
				args.device ??
				(args.platform === 'tablet' ? 'tablet' : args.platform === 'desktop' ? 'desktop' : 'phone');
			const created = await api.request<{ id: string; version: number }>('/api/projects', {
				method: 'POST',
				body: JSON.stringify({ name: args.name ?? 'Prototype', themeId: 'light' }),
			});
			const projectId = created.id;
			let version = created.version;
			const flow = await api.request<{ version: number }>(`/api/projects/${projectId}/flow/generate`, {
				method: 'POST',
				body: JSON.stringify({
					baseVersion: version,
					description: args.description,
					platform: args.platform,
				}),
			});
			version = flow.version;
			const proj = await loadProject(projectId);
			type DocShape = {
				document: { project: { frames: { ghost?: boolean; pageId: string }[] } };
			};
			const pageIds = [
				...new Set(
					(proj as unknown as DocShape).document.project.frames
						.filter((f) => !f.ghost)
						.map((f) => f.pageId),
				),
			];
			for (const pageId of pageIds) {
				const design = await api.request<{ version: number }>(
					`/api/projects/${projectId}/screens/${pageId}/design`,
					{
						method: 'POST',
						body: JSON.stringify({ baseVersion: version, device }),
					},
				);
				version = design.version;
			}
			const share = await api.request<{ playUrl?: string; publicUrl: string; token: string }>(
				`/api/projects/${projectId}/share`,
				{
					method: 'POST',
					body: JSON.stringify({ play: true }),
				},
			);
			return {
				content: [
					{
						type: 'text',
						text: JSON.stringify(
							{
								projectId,
								version,
								playUrl: share.playUrl ?? `${share.publicUrl}?play=1`,
								shareToken: share.token,
							},
							null,
							2,
						),
					},
				],
			};
		},
	);

	server.registerTool(
		'create_canvas',
		{
			description: 'Add a canvas page with an initial device frame.',
			inputSchema: {
				projectId: z.string(),
				baseVersion: z.number().int().positive(),
				name: z.string(),
				routePath: z.string().optional(),
				presetId: z.string().optional(),
			},
		},
		async (args) => {
			const result = await api.request(`/api/projects/${args.projectId}/commands`, {
				method: 'POST',
				body: JSON.stringify({
					baseVersion: args.baseVersion,
					command: {
						type: 'create_canvas',
						name: args.name,
						routePath: args.routePath,
						presetId: args.presetId,
					},
				}),
			});
			return { content: [{ type: 'text', text: JSON.stringify(result, null, 2) }] };
		},
	);

	server.registerTool(
		'add_screen',
		{
			description: 'Add a named screen (device frame) to a page.',
			inputSchema: {
				projectId: z.string(),
				baseVersion: z.number().int().positive(),
				name: z.string(),
				pageId: z.string().optional(),
				routePath: z.string().optional(),
				presetId: z.string().optional(),
			},
		},
		async (args) => {
			const result = await api.request(`/api/projects/${args.projectId}/commands`, {
				method: 'POST',
				body: JSON.stringify({
					baseVersion: args.baseVersion,
					command: {
						type: 'add_screen',
						name: args.name,
						pageId: args.pageId,
						routePath: args.routePath,
						presetId: args.presetId,
					},
				}),
			});
			return { content: [{ type: 'text', text: JSON.stringify(result, null, 2) }] };
		},
	);

	server.registerTool(
		'add_component',
		{
			description: 'Insert a catalog component instance into the page tree.',
			inputSchema: {
				projectId: z.string(),
				baseVersion: z.number().int().positive(),
				pageId: z.string(),
				parentNodeId: z.string(),
				slug: z.string(),
				variantKey: z.string().optional(),
				props: z.record(z.unknown()).optional(),
				index: z.number().int().optional(),
			},
		},
		async (args) => {
			if (!getComponent(catalog, args.slug)) {
				return {
					isError: true,
					content: [{ type: 'text', text: `Unknown component slug: ${args.slug}` }],
				};
			}
			const result = await api.request(`/api/projects/${args.projectId}/commands`, {
				method: 'POST',
				body: JSON.stringify({
					baseVersion: args.baseVersion,
					command: {
						type: 'add_component',
						pageId: args.pageId,
						parentNodeId: args.parentNodeId,
						slug: args.slug,
						variantKey: args.variantKey,
						props: args.props,
						index: args.index,
					},
				}),
			});
			return { content: [{ type: 'text', text: JSON.stringify(result, null, 2) }] };
		},
	);

	server.registerTool(
		'add_connector',
		{
			description: 'Add a flow arrow between two frames.',
			inputSchema: {
				projectId: z.string(),
				baseVersion: z.number().int().positive(),
				fromFrameId: z.string(),
				toFrameId: z.string(),
				label: z.string().optional(),
				trigger: z.string().optional(),
				fromNodeId: z.string().optional(),
			},
		},
		async (args) => {
			const result = await api.request(`/api/projects/${args.projectId}/commands`, {
				method: 'POST',
				body: JSON.stringify({
					baseVersion: args.baseVersion,
					command: {
						type: 'add_connector',
						fromFrameId: args.fromFrameId,
						toFrameId: args.toFrameId,
						label: args.label,
						trigger: args.trigger,
						fromNodeId: args.fromNodeId,
					},
				}),
			});
			return { content: [{ type: 'text', text: JSON.stringify(result, null, 2) }] };
		},
	);

	server.registerTool(
		'add_annotation',
		{
			description: 'Add a callout, arrow, box, or note anchored to a frame.',
			inputSchema: {
				projectId: z.string(),
				baseVersion: z.number().int().positive(),
				frameId: z.string(),
				kind: z.enum(['callout', 'arrow', 'box', 'note']),
				target: z.union([
					z.object({ kind: z.literal('node'), nodeId: z.string() }),
					z.object({ kind: z.literal('rect'), x: z.number(), y: z.number(), w: z.number(), h: z.number() }),
				]),
				text: z.string(),
				index: z.number().int().optional(),
			},
		},
		async (args) => {
			const result = await api.request(`/api/projects/${args.projectId}/commands`, {
				method: 'POST',
				body: JSON.stringify({
					baseVersion: args.baseVersion,
					command: {
						type: 'add_annotation',
						frameId: args.frameId,
						kind: args.kind,
						target: args.target,
						text: args.text,
						index: args.index,
					},
				}),
			});
			return { content: [{ type: 'text', text: JSON.stringify(result, null, 2) }] };
		},
	);

	server.registerTool(
		'update_node',
		{
			description: 'Patch layout, content, variant, or props on a node.',
			inputSchema: {
				projectId: z.string(),
				baseVersion: z.number().int().positive(),
				pageId: z.string(),
				nodeId: z.string(),
				layout: z.record(z.unknown()).optional(),
				content: z.object({ text: z.string().optional() }).optional(),
				variantKey: z.string().optional(),
				props: z.record(z.unknown()).optional(),
				name: z.string().optional(),
			},
		},
		async (args) => {
			const result = await api.request(`/api/projects/${args.projectId}/commands`, {
				method: 'POST',
				body: JSON.stringify({
					baseVersion: args.baseVersion,
					command: {
						type: 'update_node',
						pageId: args.pageId,
						nodeId: args.nodeId,
						layout: args.layout,
						content: args.content,
						variantKey: args.variantKey,
						props: args.props,
						name: args.name,
					},
				}),
			});
			return { content: [{ type: 'text', text: JSON.stringify(result, null, 2) }] };
		},
	);

	server.registerTool(
		'delete_node',
		{
			description: 'Remove a node and its subtree from a page.',
			inputSchema: {
				projectId: z.string(),
				baseVersion: z.number().int().positive(),
				pageId: z.string(),
				nodeId: z.string(),
			},
		},
		async (args) => {
			const result = await api.request(`/api/projects/${args.projectId}/commands`, {
				method: 'POST',
				body: JSON.stringify({
					baseVersion: args.baseVersion,
					command: { type: 'delete_node', pageId: args.pageId, nodeId: args.nodeId },
				}),
			});
			return { content: [{ type: 'text', text: JSON.stringify(result, null, 2) }] };
		},
	);

	server.registerTool(
		'import_screenshots',
		{
			description:
				'Lay out uploaded screenshot assets as image frames and optional flow connectors. Upload images via get_upload_url first.',
			inputSchema: {
				projectId: z.string(),
				baseVersion: z.number().int().positive(),
				shots: z.array(
					z.object({
						assetId: z.string(),
						title: z.string().optional(),
						url: z.string().optional(),
					}),
				),
				links: z
					.array(
						z.object({
							fromAssetId: z.string(),
							toAssetId: z.string(),
							label: z.string().optional(),
							trigger: z.string().optional(),
						}),
					)
					.optional(),
			},
		},
		async (args) => {
			const result = await api.request(`/api/projects/${args.projectId}/import-screenshots`, {
				method: 'POST',
				body: JSON.stringify({
					baseVersion: args.baseVersion,
					shots: args.shots,
					links: args.links ?? [],
				}),
			});
			return { content: [{ type: 'text', text: JSON.stringify(result, null, 2) }] };
		},
	);

	server.registerTool(
		'get_upload_url',
		{
			description: 'Returns the authenticated asset upload endpoint for large binary payloads.',
			inputSchema: {
				projectId: z.string(),
				contentType: z.string().optional(),
				size: z.number().int().optional(),
			},
		},
		async (args) => {
			const result = await api.request(`/api/projects/${args.projectId}/upload-url`, {
				method: 'POST',
				body: JSON.stringify({
					contentType: args.contentType,
					size: args.size,
				}),
			});
			return { content: [{ type: 'text', text: JSON.stringify(result, null, 2) }] };
		},
	);

	server.registerTool(
		'create_flow_map',
		{
			description:
				'Crawl a URL (or route list), screenshot pages, build a flow canvas with connectors, and run a consistency audit.',
			inputSchema: {
				projectId: z.string(),
				baseVersion: z.number().int().positive(),
				url: z.string().optional(),
				routes: z.array(z.string()).optional(),
				viewports: z.array(z.enum(['mobile', 'desktop'])).optional(),
				maxPages: z.number().int().optional(),
			},
		},
		async (args) => {
			const created = await api.request<{ jobId: string; renderJobId: string }>(
				`/api/projects/${args.projectId}/flow-maps`,
				{
					method: 'POST',
					body: JSON.stringify({
						baseVersion: args.baseVersion,
						url: args.url,
						routes: args.routes,
						viewports: args.viewports,
						maxPages: args.maxPages,
					}),
				},
			);
			let status = 'queued';
			let result: unknown = null;
			for (let i = 0; i < 60; i++) {
				const job = await api.request<{ status: string; result: unknown }>(
					`/api/projects/${args.projectId}/flow-maps/${created.jobId}`,
				);
				status = job.status;
				result = job.result;
				if (status === 'completed' || status === 'failed') break;
				await new Promise((r) => setTimeout(r, 500));
			}
			return {
				content: [
					{
						type: 'text',
						text: JSON.stringify({ jobId: created.jobId, status, result }, null, 2),
					},
				],
			};
		},
	);

	server.registerTool(
		'screenshot_url',
		{
			description: 'Capture a live URL to PNG at a mobile or desktop viewport preset.',
			inputSchema: {
				projectId: z.string(),
				url: z.string(),
				viewport: z.enum(['mobile', 'desktop']).optional(),
			},
		},
		async (args) => {
			const { jobId } = await api.request<{ jobId: string }>(
				`/api/projects/${args.projectId}/render-jobs`,
				{
					method: 'POST',
					body: JSON.stringify({
						kind: 'screenshot_url',
						url: args.url,
						viewport: args.viewport ?? 'mobile',
					}),
				},
			);
			for (let i = 0; i < 40; i++) {
				const job = await api.request<{ status: string; result: unknown }>(
					`/api/projects/${args.projectId}/render-jobs/${jobId}`,
				);
				if (job.status === 'completed' || job.status === 'failed') {
					return { content: [{ type: 'text', text: JSON.stringify(job, null, 2) }] };
				}
				await new Promise((r) => setTimeout(r, 300));
			}
			return { isError: true, content: [{ type: 'text', text: 'Screenshot timed out' }] };
		},
	);

	server.registerTool(
		'render_frame',
		{
			description: 'Render a page on the journey to PNG, optionally including annotation overlays.',
			inputSchema: {
				projectId: z.string(),
				frameId: z.string().describe('A page name or page id from read_journey, or a frame id from get_project'),
				withAnnotations: z.boolean().optional(),
			},
		},
		async (args) => {
			const { document } = await loadProject(args.projectId);
			const wanted = args.frameId.trim().toLowerCase();
			const page = document.project.pages.find((p) => p.id === args.frameId) ?? document.project.pages.find((p) => p.name.trim().toLowerCase() === wanted);
			const frame = document.project.frames.find((f) => f.id === args.frameId) ?? document.project.frames.find((f) => page && f.pageId === page.id && !f.ghost);
			if (!frame) {
				return { isError: true, content: [{ type: 'text', text: `There is no page or frame "${args.frameId}" on the journey. Pages: ${document.project.pages.map((p) => p.name).join(', ')}` }] };
			}
			const { jobId } = await api.request<{ jobId: string }>(
				`/api/projects/${args.projectId}/render-jobs`,
				{
					method: 'POST',
					body: JSON.stringify({
						kind: 'render_frame',
						frameId: frame.id,
						withAnnotations: args.withAnnotations ?? true,
					}),
				},
			);
			for (let i = 0; i < 40; i++) {
				const job = await api.request<{ status: string; result: unknown }>(
					`/api/projects/${args.projectId}/render-jobs/${jobId}`,
				);
				if (job.status === 'completed' || job.status === 'failed') {
					return { content: [{ type: 'text', text: JSON.stringify(job, null, 2) }] };
				}
				await new Promise((r) => setTimeout(r, 300));
			}
			return { isError: true, content: [{ type: 'text', text: 'The picture was not ready in time. The page is saved; open the project or a share link to see it.' }] };
		},
	);

	server.registerTool(
		'list_recordings',
		{
			description: 'List flow recordings uploaded for a project.',
			inputSchema: { projectId: z.string() },
		},
		async ({ projectId }) => {
			const data = await api.request(`/api/projects/${projectId}/recordings`);
			return { content: [{ type: 'text', text: JSON.stringify(data, null, 2) }] };
		},
	);

	server.registerTool(
		'build_flow_from_recording',
		{
			description: 'Build a canvas journey from a completed recording.',
			inputSchema: {
				projectId: z.string(),
				recordingId: z.string(),
				baseVersion: z.number().int().positive(),
			},
		},
		async (args) => {
			const result = await api.request(
				`/api/projects/${args.projectId}/recordings/${args.recordingId}/build`,
				{
					method: 'POST',
					body: JSON.stringify({ baseVersion: args.baseVersion }),
				},
			);
			return { content: [{ type: 'text', text: JSON.stringify(result, null, 2) }] };
		},
	);

	server.registerTool(
		'review_project',
		{
			description:
				'Ask the Bareframe server to run its own AI check, if it has one set up. To check a journey yourself, use read_journey and save_check.',
			inputSchema: {
				projectId: z.string(),
				waitSeconds: z.number().int().min(1).max(120).optional().default(45),
			},
		},
		async ({ projectId, waitSeconds }) => {
			const started = await api.request<{ runId: string; status: string }>(
				`/api/projects/${projectId}/reviews`,
				{ method: 'POST' },
			);
			const deadline = Date.now() + waitSeconds * 1000;
			let last: Record<string, unknown> = { ...started };
			while (Date.now() < deadline && last.status !== 'completed' && last.status !== 'failed') {
				await new Promise((r) => setTimeout(r, 800));
				last = await api.request<Record<string, unknown>>(
					`/api/projects/${projectId}/reviews/${started.runId}`,
				);
			}
			return { content: [{ type: 'text', text: JSON.stringify(last, null, 2) }] };
		},
	);

	server.registerTool(
		'list_notes',
		{
			description: 'List project review notes (filter by status, screen frameId, tag, or body search).',
			inputSchema: {
				projectId: z.string(),
				status: z.enum(['open', 'done', 'all']).optional(),
				frameId: z.string().optional(),
				tag: z.string().optional(),
				q: z.string().optional(),
			},
		},
		async (args) => {
			const q = new URLSearchParams();
			if (args.status) q.set('status', args.status);
			if (args.frameId) q.set('frameId', args.frameId);
			if (args.tag) q.set('tag', args.tag);
			if (args.q) q.set('q', args.q);
			const suffix = q.toString() ? `?${q.toString()}` : '';
			const data = await api.request(`/api/projects/${args.projectId}/notes${suffix}`);
			return { content: [{ type: 'text', text: JSON.stringify(data, null, 2) }] };
		},
	);

	server.registerTool(
		'add_note',
		{
			description: 'Add a project note while reviewing a site (requires notes:write or projects:write).',
			inputSchema: {
				projectId: z.string(),
				where: z.string().optional(),
				body: z.string().min(1),
				frameId: z.string().optional(),
				nodeId: z.string().optional(),
				pageUrl: z.string().optional(),
				tags: z.array(z.string()).optional(),
			},
		},
		async (args) => {
			const data = await api.request(`/api/projects/${args.projectId}/notes`, {
				method: 'POST',
				body: JSON.stringify({
					where: args.where,
					body: args.body,
					frameId: args.frameId,
					nodeId: args.nodeId,
					pageUrl: args.pageUrl,
					tags: args.tags,
				}),
			});
			return { content: [{ type: 'text', text: JSON.stringify(data, null, 2) }] };
		},
	);

	server.registerTool(
		'update_note',
		{
			description: 'Update note Where, Issue, pins, tags, or mark open/done.',
			inputSchema: {
				projectId: z.string(),
				noteId: z.string().uuid(),
				where: z.string().nullable().optional(),
				body: z.string().min(1).optional(),
				frameId: z.string().nullable().optional(),
				nodeId: z.string().nullable().optional(),
				pageUrl: z.string().nullable().optional(),
				status: z.enum(['open', 'done']).optional(),
				tags: z.array(z.string()).optional(),
			},
		},
		async (args) => {
			const { projectId, noteId, ...patch } = args;
			const data = await api.request(`/api/projects/${projectId}/notes/${noteId}`, {
				method: 'PATCH',
				body: JSON.stringify(patch),
			});
			return { content: [{ type: 'text', text: JSON.stringify(data, null, 2) }] };
		},
	);

	server.registerTool(
		'check_url',
		{
			description:
				'Public-style URL check: screenshot metrics and flow-map audit findings for a single page (uses studio API credentials).',
			inputSchema: { url: z.string().url() },
		},
		async ({ url }) => {
			const data = await api.request(`/api/public/check-url`, {
				method: 'POST',
				body: JSON.stringify({ url }),
			});
			return { content: [{ type: 'text', text: JSON.stringify(data, null, 2) }] };
		},
	);

	server.registerTool(
		'list_templates',
		{
			description: 'List Bareframe screen and flow templates (filter by category).',
			inputSchema: { category: z.string().optional() },
		},
		async (args) => {
			const q = args.category ? `?category=${encodeURIComponent(args.category)}` : '';
			const data = await api.request(`/api/templates${q}`);
			return { content: [{ type: 'text', text: JSON.stringify(data, null, 2) }] };
		},
	);

	server.registerTool(
		'insert_template',
		{
			description: 'Insert a screen or flow template into a project document.',
			inputSchema: {
				projectId: z.string(),
				kind: z.enum(['screen', 'flow']),
				screenTemplateId: z.string().optional(),
				variantId: z.string().optional(),
				flowTemplateId: z.string().optional(),
				device: z.enum(['phone', 'tablet', 'desktop']).optional(),
				devices: z.array(z.enum(['mobile', 'tablet', 'desktop'])).optional(),
				merge: z.boolean().optional(),
			},
		},
		async (args) => {
			const project = await loadProject(args.projectId);
			const body =
				args.kind === 'flow'
					? {
							kind: 'flow',
							flowTemplateId: args.flowTemplateId,
							devices: args.devices ?? ['mobile'],
							merge: args.merge,
							baseVersion: project.version,
						}
					: {
							kind: 'screen',
							screenTemplateId: args.screenTemplateId,
							variantId: args.variantId,
							device: args.device ?? 'phone',
							baseVersion: project.version,
						};
			const data = await api.request(`/api/projects/${args.projectId}/templates/insert`, {
				method: 'POST',
				body: JSON.stringify(body),
			});
			return { content: [{ type: 'text', text: JSON.stringify(data, null, 2) }] };
		},
	);

	// Expose catalog helper for tests
	void listComponents;

	return server;
}

export { createStudioApiClient };
