import Anthropic from '@anthropic-ai/sdk';
import { createEmptyProjectDocument, defaultNewId, type DesignNode, type ProjectDocument } from '@bareframe/designer-core';
import { describe, expect, it } from 'vitest';
import { createClaudeReviewLlm, outlineProject } from '../src/reviews/claude.js';
import type { ReviewIssue } from '../src/reviews/process-review.js';

function twoPages(): ProjectDocument {
	const doc = createEmptyProjectDocument('p1', 'Shop', 'light', { newId: defaultNewId });
	const { project } = doc;
	const home = project.pages[0]!;
	home.name = 'Home';
	const layout = home.nodes[home.rootNodeId]!.layout;
	const add = (node: Partial<DesignNode> & Pick<DesignNode, 'id' | 'type'>) => {
		home.nodes[node.id] = { name: node.id, parentId: home.rootNodeId, children: [], layout, ...node };
		home.nodes[home.rootNodeId]!.children.push(node.id);
	};
	add({ id: 't', type: 'text', content: { text: 'Welcome', textTag: 'h1' } });
	add({ id: 'b', type: 'instance', instance: { definitionId: 'button', variantKey: 'default', props: { children: 'Go' } } });
	const cart = { ...structuredClone(home), id: 'cart', name: 'Cart' };
	cart.nodes[cart.rootNodeId]!.children = [];
	project.pages.push(cart);
	const frame = (id: string, pageId: string) => ({
		id,
		name: id,
		pageId,
		x: 0,
		y: 0,
		width: 393,
		height: 852,
		devicePresetId: 'iphone-15',
		heightMode: 'fixed' as const,
	});
	project.frames = [frame('f1', home.id), frame('f2', 'cart')];
	project.connectors = [{ id: 'c', fromFrameId: 'f1', toFrameId: 'f2', label: 'Go', trigger: 'tap' }];
	return doc;
}

function fakeClaude(text: string, stop_reason = 'end_turn') {
	const sent: Record<string, unknown>[] = [];
	const client = new Anthropic({
		apiKey: 'test',
		maxRetries: 0,
		fetch: async (_url, init) => {
			sent.push(JSON.parse(String(init?.body)) as Record<string, unknown>);
			return Response.json({
				id: 'msg_1',
				type: 'message',
				role: 'assistant',
				model: 'claude-haiku-5-5',
				content: [{ type: 'text', text }],
				stop_reason,
				stop_sequence: null,
				usage: { input_tokens: 1, output_tokens: 1 },
			});
		},
	});
	return { client, sent };
}

const run = (client: Anthropic, doc: ProjectDocument) =>
	createClaudeReviewLlm(client, doc).completeJson<{ issues: ReviewIssue[] }>({ projectName: 'Shop', frameCount: 2, pageCount: 2 });

describe('Claude check', () => {
	it('outlines what is on each page and how pages link', () => {
		const outline = outlineProject(twoPages());
		expect(outline).toContain('Page 1 to page 2: "Go"');
		expect(outline).toContain('Page 1: Home\n- h1: Welcome\n- button {"children":"Go"}');
		expect(outline).toContain('Page 2: Cart\n(empty)');
	});

	it('ties findings to pages and drops ones for pages that do not exist', async () => {
		const doc = twoPages();
		const finding = { title: 'Go where?', why: 'The button does not say.', fix: 'Name the next step.', serious: true };
		const { client, sent } = fakeClaude(JSON.stringify({ findings: [{ page: 1, ...finding }, { page: 9, ...finding }] }));
		const { issues } = await run(client, doc);
		expect(issues).toHaveLength(1);
		expect(issues[0]).toMatchObject({
			pageId: doc.project.pages[0]!.id,
			frameId: 'f1',
			severity: 'major',
			title: 'Go where?',
			explanation: 'The button does not say.',
		});
		expect(sent[0]).toMatchObject({ model: 'claude-haiku-5-5', output_config: { effort: 'low', format: { type: 'json_schema' } } });
	});

	it('fails the check when Claude declines or is cut off', async () => {
		await expect(run(fakeClaude('', 'refusal').client, twoPages())).rejects.toThrow();
		await expect(run(fakeClaude('{"findings":[', 'max_tokens').client, twoPages())).rejects.toThrow();
	});

	it('does not call Claude for a project with nothing on its pages', async () => {
		const { client, sent } = fakeClaude('{"findings":[]}');
		const doc = createEmptyProjectDocument('p2', 'New', 'light', { newId: defaultNewId });
		expect((await run(client, doc)).issues).toEqual([]);
		expect(sent).toHaveLength(0);
	});
});
