import { describe, expect, it } from 'vitest';
import {
	applyJourney,
	applyProjectCommand,
	createDefaultCommandContext,
	createEmptyProjectDocument,
	defaultNewId,

	readJourney,
	type JourneyInput,
} from '../src/index.js';

const empty = () => createEmptyProjectDocument('p', 'Walks', 'light', { newId: defaultNewId });
const button = (children: string) => ({ kind: 'component' as const, slug: 'button', props: { children } });

const WALKS: JourneyInput = {
	pages: [
		{ name: 'Find a walk', blocks: [{ kind: 'text', tag: 'h1', text: 'Find a walk' }, { kind: 'row', stackOnPhone: true, layout: { justify: 'space-between' }, children: [button('Show walks')] }] },
		{ name: 'Results', blocks: [{ kind: 'component', slug: 'select', props: { options: ['Near', 'Far'] } }] },
	],
	links: [{ from: 'Find a walk', to: 'Results', button: 'show walks' }],
	start: 'Find a walk',
};

describe('journeys', () => {
	it('lays grids out on the project\'s own columns, and reads pictures back without files', () => {
		const { document } = applyJourney(
			empty(),
			{
				grid: { columns: 8, gap: 24 },
				pages: [{ name: 'Home', blocks: [{ kind: 'grid', children: [{ kind: 'image', shape: 'tall', alt: 'A ridge' }, { ...button('Go'), span: 3, start: 6 }] }] }],
			},
			defaultNewId,
		);
		const read = readJourney(document);
		expect(read.grid).toEqual({ columns: 8, gap: 24 });
		expect(read.pages[0]!.blocks[0]).toMatchObject({
			kind: 'grid',
			columns: 8,
			children: [{ kind: 'image', shape: 'tall', alt: 'A ridge', span: 4 }, { span: 3, start: 6 }],
			layout: { gap: 24 },
		});
	});

	it('names a link once when its label is only the button\'s words', () => {
		const { document } = applyJourney(empty(), { ...WALKS, links: [...WALKS.links!, { from: 'Find a walk', to: 'Results', label: 'No results' }] }, defaultNewId);
		const [first, second] = readJourney(document).links;
		expect(second).toEqual({ from: 'Find a walk', to: 'Results', label: 'No results' });
		expect(first!.button).toBe('Show walks');
	});

	it('writes pages, puts them on the journey and ties links to buttons', () => {
		const { document, notes } = applyJourney(empty(), WALKS, defaultNewId);
		const { pages, frames, connectors, prototypeEntryFrameId } = document.project;
		expect(notes).toEqual([]);
		// The empty page a new project starts with is gone.
		expect(pages.map((p) => p.name)).toEqual(['Find a walk', 'Results']);
		expect(frames).toHaveLength(2);
		expect(frames[1]!.x).toBeGreaterThan(frames[0]!.x);
		expect(prototypeEntryFrameId).toBe(frames[0]!.id);
		expect(pages[0]!.nodes[connectors[0]!.fromNodeId!]!.instance!.props!.children).toBe('Show walks');
	});

	it('reads back what was written, and writing that again changes nothing', () => {
		const first = readJourney(applyJourney(empty(), WALKS, defaultNewId).document);
		expect(first.pages[0]!.blocks).toEqual(WALKS.pages![0]!.blocks);
		const { onJourney: _, ...results } = first.pages[1]!;
		const doc = applyJourney(empty(), WALKS, defaultNewId).document;
		const again = applyJourney(doc, { pages: [{ name: results.name, blocks: results.blocks }] }, defaultNewId).document;
		expect(readJourney(again).links).toEqual(readJourney(doc).links);
		expect(readJourney(again).pages.map((p) => p.blocks)).toEqual(readJourney(doc).pages.map((p) => p.blocks));
	});

	it('leaves other pages, positions and links alone when one page changes', () => {
		const doc = applyJourney(empty(), WALKS, defaultNewId).document;
		doc.project.frames[0]!.x = 999;
		const next = applyJourney(
			doc,
			{
				pages: [
					{ name: 'find a walk', blocks: [button('Show walks')] },
					{ name: 'No walks', blocks: [] },
				],
				links: [{ from: 'Find a walk', to: 'No walks', label: 'Nothing nearby' }],
			},
			defaultNewId,
		).document.project;
		expect(next.pages).toHaveLength(3);
		expect(next.pages[1]).toEqual(doc.project.pages[1]);
		expect(next.frames[0]!.x).toBe(999);
		// The kept link follows its button into the new version of the page.
		expect(next.pages[0]!.nodes[next.connectors[0]!.fromNodeId!]).toBeDefined();
		expect(next.frames[2]!.y).toBeGreaterThan(next.frames[1]!.y);
	});

	it('keeps size-only blocks, table rows and the theme through a write and a read', () => {
		const blocks: NonNullable<JourneyInput['pages']>[number]['blocks'] = [
			{ kind: 'component', slug: 'dropdown-menu', props: { label: 'Menu', items: [{ id: '1', label: 'Walks' }] }, showOn: 'phone' },
			{ kind: 'row', name: 'Links', showOn: 'larger', children: [button('Walks')] },
			{ kind: 'component', slug: 'table', props: { columns: ['Walk', 'Length'], rows: [['Ridge loop', '9 km'], ['River path']] } },
		];
		const { document } = applyJourney(empty(), { pages: [{ name: 'Walks', blocks }], theme: 'nature' }, defaultNewId);
		expect(document.project.defaultThemeId).toBe('nature');
		const read = readJourney(document);
		expect(read.theme).toBe('nature');
		expect(read.pages[0]!.blocks.slice(0, 2)).toEqual(blocks.slice(0, 2));
		expect(read.pages[0]!.blocks[2]).toMatchObject({
			props: { columns: [{ key: 'c1', header: 'Walk' }, { key: 'c2', header: 'Length' }], rows: [{ c1: 'Ridge loop', c2: '9 km' }, { c1: 'River path', c2: '' }] },
		});
		expect(() => applyJourney(empty(), { theme: 'neon' as never }, defaultNewId)).toThrow();
	});

	it('removes links on request', () => {
		const doc = applyJourney(empty(), WALKS, defaultNewId).document;
		const next = applyJourney(doc, { removeLinks: [{ from: 'Find a walk', to: 'Results' }] }, defaultNewId).document;
		expect(next.project.connectors).toEqual([]);
	});

	it('explains mistakes in words an AI can act on', () => {
		const ctx = createDefaultCommandContext(() => true);
		const run = (journey: unknown) => () => applyProjectCommand(empty(), { type: 'design_pages', journey } as never, ctx);
		expect(run({ pages: [{ name: 'A', blocks: [] }], links: [{ from: 'A', to: 'B' }] })).toThrow(/no page called "B"\. Pages: A/);
		expect(run({ pages: [{ name: 'A', blocks: [{ kind: 'component', slug: 'carousel' }] }] })).toThrow(/Unknown component .*carousel/);
		const { notes } = applyJourney(empty(), { pages: [{ name: 'A', blocks: [] }, { name: 'B', blocks: [] }], links: [{ from: 'A', to: 'B', button: 'Go' }] }, defaultNewId);
		expect(notes[0]).toMatch(/no button called "Go"/);
	});

});
