import { buildPage, DEFAULT_GRID, pageToBlocks, type BlockTree } from '@bareframe/designer-core';
import { describe, expect, it } from 'vitest';
import type { Page } from '../types';
import { buildFragment } from './blocks';
import { fitSpans, gridLines, regridPage, spotOnLine } from './grid';
import { dropBeside, dropOnGrid, insertFragment, moveNode, removeNode, setWidth } from './pageEditing';
import { childStyle, containerStyle, layoutAtWidth } from './pageLayout';

let n = 0;
const text = (t: string, at: { span?: number; start?: number } = {}): BlockTree => ({ kind: 'text', tag: 'p', text: t, ...at });
const make = (blocks: BlockTree[]): Page => {
	const { rootId, nodes } = buildPage(blocks, () => `n${n++}`);
	return { id: 'p', name: 'Home', routePath: '/', rootNodeId: rootId, nodes };
};
const top = (page: Page) => page.nodes[page.rootNodeId]!.children;
const inside = (page: Page, id: string) => page.nodes[id]!.children.map((c) => page.nodes[c]!);
const said = (page: Page, id: string) => inside(page, id).map((c) => [c.content?.text, c.layout.span, c.layout.start]);
const one = (label: string) => buildFragment(text(label));

describe('grid lines', () => {
	it('follow the browser: a block that does not fit, or starts further back, goes on the next line', () => {
		const page = make([{ kind: 'grid', children: [text('a', { span: 6 }), text('b', { span: 4 }), text('c', { span: 4 }), text('d', { span: 2, start: 2 })] }]);
		const lines = gridLines(inside(page, top(page)[0]!), 12).map((line) => line.map(({ start, span }) => [start, span]));
		expect(lines).toEqual([[[1, 6], [7, 4]], [[1, 4]], [[2, 2]]]);
	});

	it('widths shrink in proportion, and only when they have to', () => {
		expect(fitSpans([6, 4], 12)).toEqual([6, 4]);
		expect(fitSpans([6, 6, 6], 12)).toEqual([4, 4, 4]);
		expect(fitSpans([8, 4, 4], 12)).toEqual([6, 3, 3]);
		for (const spans of [[11, 1, 1], [12, 12, 12, 12, 12], [7, 7, 3]]) {
			const fitted = fitSpans(spans, 12);
			expect(fitted.reduce((a, b) => a + b, 0)).toBe(12);
			expect(Math.min(...fitted)).toBeGreaterThan(0);
		}
	});
});

describe('dropping on the grid', () => {
	const line = [{ id: 'a', start: 1, span: 6 }, { id: 'b', start: 7, span: 6 }];

	it('over a block, the line makes room on the side pointed at', () => {
		const before = spotOnLine(line, ['a', 'b'], 12, 7.5);
		expect(before).toMatchObject({ index: 1, span: 4, spans: { a: 4, b: 4 }, beside: { id: 'b', side: 'before' } });
		expect(spotOnLine(line, ['a', 'b'], 12, 12.5)).toMatchObject({ index: 2, beside: { id: 'b', side: 'after' } });
	});

	it('in free columns, the block lands where it was pointed and never overlaps', () => {
		expect(spotOnLine([], [], 12, 7.2)).toMatchObject({ index: 0, start: 7, span: 4 });
		expect(spotOnLine([], [], 12, 12.9)).toMatchObject({ start: 9, span: 4 });
		const gap = spotOnLine([{ id: 'a', start: 1, span: 4 }, { id: 'b', start: 8, span: 5 }], ['a', 'b'], 12, 6);
		expect(gap).toEqual({ index: 1, from: 5, span: 3, spans: {} });
	});

	it('puts the block there and closes up its neighbours', () => {
		const page = make([{ kind: 'grid', children: [text('a'), text('b')] }]);
		const grid = top(page)[0]!;
		const children = inside(page, grid);
		const spot = spotOnLine(gridLines(children, 12)[0]!, page.nodes[grid]!.children, 12, 7.5);
		expect(said(dropOnGrid(page, grid, one('c'), spot), grid)).toEqual([['a', 4, undefined], ['c', 4, undefined], ['b', 4, undefined]]);
	});

	it('beside a block, the two share a line; the last one out takes the grid with it', () => {
		const page = make([text('a'), text('b')]);
		const [a, b] = top(page) as [string, string];
		const shared = dropBeside(page, a, 'left', b, DEFAULT_GRID);
		expect(top(shared)).toHaveLength(1);
		const grid = top(shared)[0]!;
		expect(said(shared, grid)).toEqual([['b', 6, undefined], ['a', 6, undefined]]);
		const out = moveNode(shared, b, { parentId: shared.rootNodeId, index: 1 });
		expect(out.nodes[b]!.layout.span).toBeUndefined();
		const empty = removeNode(out, a);
		expect(top(empty)).toEqual([b]);
		expect(empty.nodes[grid]).toBeUndefined();
	});

	it('never puts a group inside itself', () => {
		const page = make([{ kind: 'stack', children: [{ kind: 'grid', children: [text('a')] }] }]);
		const stack = top(page)[0]!;
		const grid = page.nodes[stack]!.children[0]!;
		expect(dropOnGrid(page, grid, stack, { index: 0, span: 4, spans: {} })).toBe(page);
		expect(dropBeside(page, grid, 'left', stack, DEFAULT_GRID)).toBe(page);
	});
});

describe('widths', () => {
	it('narrowing a full-width block gives it a line on the grid', () => {
		const page = make([text('a')]);
		const a = top(page)[0]!;
		expect(setWidth(page, a, { span: 12 }, DEFAULT_GRID)).toBe(page);
		const narrow = setWidth(page, a, { span: 5, start: 11 }, DEFAULT_GRID);
		expect(said(narrow, top(narrow)[0]!)).toEqual([['a', 5, 8]]);
	});

	it('a block added to a grid takes the rest of the line', () => {
		const page = make([{ kind: 'grid', children: [text('a', { span: 7 })] }]);
		const grid = top(page)[0]!;
		const more = insertFragment(page, one('b'), { parentId: grid, index: 1 });
		expect(said(more, grid)).toEqual([['a', 7, undefined], ['b', 5, undefined]]);
	});

	it('a new number of columns keeps full lines full, and spacing set by hand', () => {
		const three = [text('a'), text('b'), text('c')];
		const page = make([{ kind: 'grid', children: three }, { kind: 'grid', layout: { gap: 40 }, children: three }, { kind: 'grid', columns: 6, children: three }]);
		const next = regridPage(page, DEFAULT_GRID, { columns: 8, gap: 24 });
		const [first, own, six] = top(next) as [string, string, string];
		expect(inside(next, first).reduce((sum, c) => sum + c.layout.span!, 0)).toBe(8);
		expect([first, own, six].map((id) => [next.nodes[id]!.layout.columns, next.nodes[id]!.layout.gap])).toEqual([[8, 24], [8, 40], [6, 16]]);
	});
});

describe('grids on phones', () => {
	const drawn = (stackOnPhone?: boolean) => {
		const page = make([{ kind: 'grid', stackOnPhone, children: [text('a', { span: 3 }), text('b', { span: 9 })] }]);
		const grid = page.nodes[top(page)[0]!]!;
		const layout = layoutAtWidth(grid, page, 390);
		return { box: containerStyle(layout), items: inside(page, grid.id).map((c) => childStyle(c, layout, false).gridColumn) };
	};

	it('become one column, or two for galleries', () => {
		expect(drawn().box.display).not.toBe('grid');
		expect(drawn(false)).toMatchObject({ box: { gridTemplateColumns: 'repeat(2, minmax(0, 1fr))' }, items: ['span 1', 'span 2'] });
	});
});

it('grids and pictures read back as they were written', () => {
	const blocks: BlockTree[] = [
		{ kind: 'grid', columns: 12, stackOnPhone: false, children: [{ kind: 'image', shape: 'square', alt: 'A dog', span: 4, start: 3 }, text('a', { span: 6 })] },
	];
	expect(pageToBlocks(make(blocks))).toEqual(blocks);
});
