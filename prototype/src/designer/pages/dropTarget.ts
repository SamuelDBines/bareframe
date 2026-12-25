import type { DesignNode, Page } from '../types';
import { gridLines, isGrid, spotOnLine, type GridSpot } from './grid';
import { isContainer } from './pageLayout';

export type DropMark = {
	nodeId: string;
	/** `left` and `right` start a new line of the grid shared by both blocks. */
	place: 'before' | 'after' | 'inside' | 'left' | 'right' | 'grid';
	axis: 'x' | 'y';
	/** For `grid`: which columns, and how far down the line it lands on is, in page pixels. */
	spot?: GridSpot;
	band?: { top: number; height: number };
} | null;

type Context = { page: Page; zoom: number; /** Phones show one column, so there are no sides to drop on. */ narrow: boolean; draggedId?: string };
type Point = { x: number; y: number };
type Box = { id: string; el: HTMLElement; rect: DOMRect };

const elementOf = (from: Element) => from.closest<HTMLElement>('[data-node-id]');

function childBoxes(el: HTMLElement, skip?: string): Box[] {
	return [...el.children]
		.filter((child): child is HTMLElement => child instanceof HTMLElement && Boolean(child.dataset.nodeId) && child.dataset.nodeId !== skip)
		.map((child) => ({ id: child.dataset.nodeId!, el: child, rect: child.getBoundingClientRect() }));
}

/** How far a point is outside a span; 0 when it is within it. */
const outside = (at: number, from: number, to: number) => Math.max(from - at, at - to, 0);

function onGrid(el: HTMLElement, grid: DesignNode, { x, y }: Point, { page, zoom, draggedId }: Context): DropMark {
	const columns = grid.layout.columns!;
	const rect = el.getBoundingClientRect();
	const [, right, , left] = grid.layout.padding;
	const width = rect.width - (left + right) * zoom;
	const column = (width + grid.layout.gap * zoom) / columns;
	const boxes = new Map(childBoxes(el, draggedId).map((box) => [box.id, box.rect]));
	const children = grid.children.filter((id) => boxes.has(id));
	const lines = gridLines(children.map((id) => page.nodes[id]!), columns).map((items) => {
		const rects = items.map((item) => boxes.get(item.id)!);
		return { items, top: Math.min(...rects.map((r) => r.top)), bottom: Math.max(...rects.map((r) => r.bottom)) };
	});
	const line = lines.sort((a, b) => outside(y, a.top, a.bottom) - outside(y, b.top, b.bottom))[0];

	const dragged = draggedId ? page.nodes[draggedId] : undefined;
	const from = dragged?.parentId ? page.nodes[dragged.parentId] : undefined;
	const want = dragged?.layout.span && isGrid(from) ? Math.max(1, Math.round((dragged.layout.span * columns) / from!.layout.columns!)) : undefined;
	const at = Math.max(1, Math.min(columns + 0.99, (x - rect.left - left * zoom) / column + 1));
	// The dragged block is still in the list, so count places as if it weren't.
	const order = grid.children.filter((id) => id !== draggedId);
	return {
		nodeId: grid.id,
		place: 'grid',
		axis: 'x',
		spot: spotOnLine(line?.items ?? [], order, columns, at, want),
		band: line ? { top: (line.top - rect.top) / zoom, height: (line.bottom - line.top) / zoom } : { top: 0, height: rect.height / zoom },
	};
}

function inContainer(el: HTMLElement, node: DesignNode, point: Point, context: Context): DropMark {
	if (isGrid(node) && !context.narrow) return onGrid(el, node, point, context);
	const style = getComputedStyle(el);
	const axis = style.display === 'grid' || style.flexDirection === 'row' ? 'x' : 'y';
	const boxes = childBoxes(el, context.draggedId);
	if (!boxes.length) return { nodeId: node.id, place: 'inside', axis };
	const at = axis === 'x' ? point.x : point.y;
	const edges = (r: DOMRect): [number, number] => (axis === 'x' ? [r.left, r.right] : [r.top, r.bottom]);
	const near = boxes.reduce((a, b) => (outside(at, ...edges(b.rect)) < outside(at, ...edges(a.rect)) ? b : a));
	const [from, to] = edges(near.rect);
	// Level with a block but past its side: next to it.
	if (axis === 'y' && !context.narrow && at >= from && at <= to) {
		const child = context.page.nodes[near.id]!;
		if (isGrid(child)) return onGrid(near.el, child, point, context);
		if (point.x < near.rect.left) return { nodeId: near.id, place: 'left', axis: 'x' };
		if (point.x > near.rect.right) return { nodeId: near.id, place: 'right', axis: 'x' };
	}
	return { nodeId: near.id, place: at < (from + to) / 2 ? 'before' : 'after', axis };
}

/** Where a block dragged over the page would land. Null over itself. */
export function dropTarget(target: Element, point: Point, context: Context): DropMark {
	const { page, narrow, draggedId, zoom } = context;
	const el = elementOf(target);
	const root = page.nodes[page.rootNodeId]!;
	const node = el ? page.nodes[el.dataset.nodeId!] : undefined;
	if (!el || !node) return root.children.length ? null : { nodeId: root.id, place: 'inside', axis: 'y' };
	if (draggedId && el.closest(`[data-node-id="${draggedId}"]`)) return null;
	const parent = node.parentId ? page.nodes[node.parentId] : undefined;
	const parentEl = el.parentElement && elementOf(el.parentElement);
	if (!parent || !parentEl) return inContainer(el, node, point, context);

	const rect = el.getBoundingClientRect();
	const container = isContainer(node);
	const acrossAt = (point.x - rect.left) / rect.width;
	if (isGrid(parent) && !narrow) {
		return container && acrossAt > 0.2 && acrossAt < 0.8 ? inContainer(el, node, point, context) : onGrid(parentEl, parent, point, context);
	}

	const style = getComputedStyle(parentEl);
	if (style.display === 'grid' || style.flexDirection === 'row') {
		if (container && acrossAt > 0.2 && acrossAt < 0.8) return inContainer(el, node, point, context);
		return { nodeId: node.id, place: acrossAt < 0.5 ? 'before' : 'after', axis: 'x' };
	}

	// In a column of blocks: the top and bottom go above and below, the sides go beside.
	if (!narrow && !isGrid(node)) {
		const side = Math.min(rect.width * (container ? 0.08 : 0.25), 90 * zoom);
		if (point.x < rect.left + side) return { nodeId: node.id, place: 'left', axis: 'x' };
		if (point.x > rect.right - side) return { nodeId: node.id, place: 'right', axis: 'x' };
	}
	const downAt = (point.y - rect.top) / rect.height;
	if (container) {
		const edge = Math.min(0.2, (20 * zoom) / rect.height);
		if (downAt > edge && downAt < 1 - edge) return inContainer(el, node, point, context);
	}
	return { nodeId: node.id, place: downAt < 0.5 ? 'before' : 'after', axis: 'y' };
}
