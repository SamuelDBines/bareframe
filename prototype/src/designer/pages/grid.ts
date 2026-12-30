import { DEFAULT_GRID, type GridSettings } from '@bareframe/designer-core';
import type { DesignNode, DesignerProject, Page } from '../types';

/** The column grid: where blocks sit on it, and what happens to their widths when one is dropped in. */

export type Placed = { id: string; start: number; span: number };

/** Where a dragged block would go in a grid, and the widths it and its neighbours would have. */
export type GridSpot = { index: number; /** Pinned to a column; left out, it follows its neighbour. */ start?: number; /** The column it will be drawn at. */ from?: number; span: number; spans: Record<string, number>; beside?: { id: string; side: 'before' | 'after' } };

export function gridOf(project: Pick<DesignerProject, 'grid'>): GridSettings {
	return project.grid ?? DEFAULT_GRID;
}

export function isGrid(node: DesignNode | undefined): boolean {
	return Boolean(node && node.type === 'row' && node.layout.columns);
}

export function spanOf(node: DesignNode, columns: number): number {
	return Math.max(1, Math.min(node.layout.span ?? columns, columns));
}

/** The lines a grid's blocks fall on, worked out the way the browser places them. */
export function gridLines(children: DesignNode[], columns: number): Placed[][] {
	const lines: Placed[][] = [];
	let next = columns + 1;
	for (const node of children) {
		const span = spanOf(node, columns);
		const wanted = node.layout.start;
		const start = wanted ? Math.min(wanted, columns - span + 1) : next + span - 1 > columns ? 1 : next;
		if (!lines.length || start < next || next > columns) lines.push([]);
		lines.at(-1)!.push({ id: node.id, start, span });
		next = start + span;
	}
	return lines;
}

/** Shrinks widths in proportion until they fit on one line. Widths that already fit are left alone. */
export function fitSpans(spans: number[], columns: number): number[] {
	const total = spans.reduce((a, b) => a + b, 0);
	if (total <= columns || spans.length > columns) return spans;
	const exact = spans.map((span) => (span * columns) / total);
	const fitted = exact.map((span) => Math.max(1, Math.floor(span)));
	const byRemainder = exact.map((span, i) => ({ i, left: span - Math.floor(span) })).sort((a, b) => b.left - a.left);
	for (let k = 0; fitted.reduce((a, b) => a + b, 0) < columns; k++) fitted[byRemainder[k % spans.length]!.i]! += 1;
	while (fitted.reduce((a, b) => a + b, 0) > columns) fitted[fitted.indexOf(Math.max(...fitted))]! -= 1;
	return fitted;
}

/**
 * Where a block lands when dropped on a line at a column (1 is the first; a fraction says how far
 * across that column). Free columns take it as it is; over another block, the line makes room.
 */
export function spotOnLine(line: Placed[], order: string[], columns: number, at: number, want?: number): GridSpot {
	const over = line.find((item) => at >= item.start && at < item.start + item.span);
	if (over) {
		const after = at >= over.start + over.span / 2;
		const i = line.indexOf(over) + (after ? 1 : 0);
		const average = Math.max(1, Math.round(line.reduce((sum, item) => sum + item.span, 0) / line.length));
		const widths = line.map((item) => item.span);
		widths.splice(i, 0, want ?? average);
		const fitted = fitSpans(widths, columns);
		const [span] = fitted.splice(i, 1);
		return {
			index: order.indexOf(over.id) + (after ? 1 : 0),
			span: span!,
			spans: Object.fromEntries(line.map((item, k) => [item.id, fitted[k]!])),
			beside: { id: over.id, side: after ? 'after' : 'before' },
		};
	}
	const column = Math.max(1, Math.min(columns, Math.floor(at)));
	const before = line.filter((item) => item.start + item.span <= column).at(-1);
	const after = line.find((item) => item.start > column);
	const from = before ? before.start + before.span : 1;
	const room = (after ? after.start : columns + 1) - from;
	// A new block fills a small gap; with more room, it takes a third of the grid from where it is dropped.
	const span = Math.min(want ?? (room > columns / 2 ? Math.max(1, Math.round(columns / 3)) : room), room);
	const start = Math.max(from, Math.min(column, from + room - span));
	return {
		index: after ? order.indexOf(after.id) : before ? order.indexOf(before.id) + 1 : order.length,
		// Straight after its neighbour, it doesn't need pinning to a column.
		...(start === from ? {} : { start }),
		from: start,
		span,
		spans: {},
	};
}

/** The same page on a grid with another number of columns: full lines stay full, and spacing set by hand is kept. */
export function regridPage(page: Page, { columns: from, gap }: GridSettings, to: GridSettings, only?: string): Page {
	const nodes = { ...page.nodes };
	let changed = false;
	for (const grid of Object.values(page.nodes)) {
		if (!isGrid(grid) || grid.layout.columns !== from || (only && grid.id !== only)) continue;
		changed = true;
		nodes[grid.id] = { ...grid, layout: { ...grid.layout, columns: to.columns, gap: grid.layout.gap === gap ? to.gap : grid.layout.gap } };
		const children = grid.children.flatMap((id) => page.nodes[id] ?? []);
		for (const line of gridLines(children, from)) {
			const scaled = line.map((item) => Math.max(1, Math.round((item.span * to.columns) / from)));
			const spans = fitSpans(scaled, to.columns);
			const full = line.reduce((sum, item) => sum + item.span, 0) === from;
			for (let spare = to.columns - spans.reduce((a, b) => a + b, 0), k = 0; full && spare > 0; spare--, k++) spans[k % spans.length]! += 1;
			line.forEach((item, i) => {
				const node = page.nodes[item.id]!;
				const start = node.layout.start && Math.max(1, Math.min(Math.round(((item.start - 1) * to.columns) / from) + 1, to.columns - spans[i]! + 1));
				nodes[item.id] = { ...nodes[item.id]!, layout: { ...nodes[item.id]!.layout, span: spans[i]!, start: start || undefined } };
			});
		}
	}
	return changed ? { ...page, nodes } : page;
}
