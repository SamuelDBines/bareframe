import { PAGE_PADDING } from '@bareframe/designer-core';
import type { DesignNode, GridSettings, Page } from '../types';
import { gridLines, isGrid, spanOf, type GridSpot } from './grid';
import { newNodeId, type Fragment } from './blocks';
import { isContainer } from './pageLayout';

/** Pure edits to a page's block tree. Each returns a new page, or the same one if nothing changed. */

export type Slot = { parentId: string; index: number };

type Nodes = Record<string, DesignNode>;

function withNodes(page: Page, nodes: Nodes): Page {
	return { ...page, nodes, handEdited: true };
}

function descendants(nodes: Nodes, id: string): string[] {
	return [id, ...(nodes[id]?.children ?? []).flatMap((child) => descendants(nodes, child))];
}

function insertChild(nodes: Nodes, { parentId, index }: Slot, childId: string): Nodes {
	const parent = nodes[parentId]!;
	const children = [...parent.children];
	children.splice(Math.max(0, Math.min(index, children.length)), 0, childId);
	return { ...nodes, [parentId]: { ...parent, children }, [childId]: { ...nodes[childId]!, parentId } };
}

function detach(nodes: Nodes, id: string): Nodes {
	const parentId = nodes[id]?.parentId;
	const parent = parentId ? nodes[parentId] : undefined;
	if (!parent) return nodes;
	return { ...nodes, [parent.id]: { ...parent, children: parent.children.filter((c) => c !== id) } };
}

/** A block added to a grid without saying where fills the rest of the last line, or matches the one before it. */
function giveWidth(nodes: Nodes, before: Nodes, id: string) {
	const grid = nodes[nodes[id]!.parentId!]!;
	if (!isGrid(grid) || nodes[id]!.layout.span) return;
	const columns = grid.layout.columns!;
	const last = gridLines(grid.children.filter((c) => c !== id && before[c]).map((c) => before[c]!), columns).at(-1)?.at(-1);
	const left = last ? columns + 1 - last.start - last.span : 0;
	nodes[id] = onGrid(nodes[id]!, left >= 2 ? left : (last?.span ?? Math.max(1, Math.round(columns / 3))));
}

export function insertFragment(page: Page, fragment: Fragment, slot: Slot): Page {
	if (!page.nodes[slot.parentId]) return page;
	const nodes = insertChild({ ...page.nodes, ...fragment.nodes }, slot, fragment.rootId);
	giveWidth(nodes, page.nodes, fragment.rootId);
	const root = page.nodes[page.rootNodeId]!;
	// The starter page has no margins; give it some once there is something on it.
	if (root.children.length === 0 && root.layout.padding.every((p) => p === 0)) {
		nodes[root.id] = { ...nodes[root.id]!, layout: { ...root.layout, padding: PAGE_PADDING, gap: root.layout.gap || 24 } };
	}
	return withNodes(page, nodes);
}

/** Where a new block goes: into the selected group, after the selected block, or at the end. */
export function slotAfter(page: Page, selectedId: string | null): Slot {
	const root = page.nodes[page.rootNodeId]!;
	const node = selectedId ? page.nodes[selectedId] : undefined;
	if (!node || node.id === root.id) return { parentId: root.id, index: root.children.length };
	if (isContainer(node)) {
		// With fresh columns selected, fill the first empty one rather than adding a third column.
		const empty = node.children.find((id) => isContainer(page.nodes[id]!) && page.nodes[id]!.children.length === 0);
		return empty ? { parentId: empty, index: 0 } : { parentId: node.id, index: node.children.length };
	}
	const parent = node.parentId ? page.nodes[node.parentId] : undefined;
	if (!parent) return { parentId: root.id, index: root.children.length };
	return { parentId: parent.id, index: parent.children.indexOf(node.id) + 1 };
}

export function moveNode(page: Page, id: string, slot: Slot): Page {
	const node = page.nodes[id];
	if (!node || id === page.rootNodeId || !page.nodes[slot.parentId]) return page;
	// A group can't go inside itself.
	if (descendants(page.nodes, id).includes(slot.parentId)) return page;
	const from = node.parentId ? page.nodes[node.parentId]!.children.indexOf(id) : -1;
	const sameParent = node.parentId === slot.parentId;
	const index = sameParent && from < slot.index ? slot.index - 1 : slot.index;
	if (sameParent && index === from) return page;
	const nodes = insertChild(detach(page.nodes, id), { parentId: slot.parentId, index }, id);
	// A width belongs to the grid it was on.
	if (!sameParent) {
		nodes[id] = onGrid(nodes[id]!, undefined);
		giveWidth(nodes, page.nodes, id);
	}
	return withNodes(page, sameParent ? nodes : dropEmptyGrid(nodes, node.parentId));
}

/** Move a block one place up or down among its siblings. */
export function nudgeNode(page: Page, id: string, by: -1 | 1): Page {
	const parentId = page.nodes[id]?.parentId;
	const parent = parentId ? page.nodes[parentId] : undefined;
	if (!parent) return page;
	const from = parent.children.indexOf(id);
	const to = from + by;
	if (to < 0 || to >= parent.children.length) return page;
	return moveNode(page, id, { parentId: parent.id, index: by === 1 ? to + 1 : to });
}

export function removeNode(page: Page, id: string): Page {
	if (!page.nodes[id] || id === page.rootNodeId) return page;
	const gone = new Set(descendants(page.nodes, id));
	const nodes = dropEmptyGrid(detach(page.nodes, id), page.nodes[id]!.parentId);
	return withNodes(page, Object.fromEntries(Object.entries(nodes).filter(([key]) => !gone.has(key))));
}

/** A grid whose last block has gone goes too, rather than leaving a gap. */
function dropEmptyGrid(nodes: Nodes, id: string | null): Nodes {
	const grid = id ? nodes[id] : undefined;
	if (!grid || !isGrid(grid) || grid.children.length > 0 || !grid.parentId) return nodes;
	const { [grid.id]: _gone, ...rest } = detach(nodes, grid.id);
	return rest;
}

function onGrid(node: DesignNode, span: number | undefined, start?: number): DesignNode {
	return { ...node, layout: { ...node.layout, span, start } };
}

/** What is being dropped: a block already on the page, or a new one. */
export type Dropped = string | Fragment;

function take(page: Page, dropped: Dropped): { nodes: Nodes; id: string; from: string | null } {
	if (typeof dropped !== 'string') return { nodes: { ...page.nodes, ...dropped.nodes }, id: dropped.rootId, from: null };
	return { nodes: detach(page.nodes, dropped), id: dropped, from: page.nodes[dropped]!.parentId };
}

const canDrop = (page: Page, dropped: Dropped, into: string) =>
	typeof dropped !== 'string' || (dropped !== page.rootNodeId && Boolean(page.nodes[dropped]) && !descendants(page.nodes, dropped).includes(into));

/** Put a block where the grid said it would go. */
export function dropOnGrid(page: Page, gridId: string, dropped: Dropped, spot: GridSpot): Page {
	if (!canDrop(page, dropped, gridId)) return page;
	const { nodes: taken, id, from } = take(page, dropped);
	const nodes = insertChild(taken, { parentId: gridId, index: spot.index }, id);
	// Where the line made room, everything on it closes up.
	for (const [other, span] of Object.entries(spot.spans)) nodes[other] = onGrid(nodes[other]!, span);
	nodes[id] = onGrid(nodes[id]!, spot.span, spot.start);
	return withNodes(page, from === gridId ? nodes : dropEmptyGrid(nodes, from));
}

function wrap(nodes: Nodes, targetId: string, { columns, gap }: GridSettings): { nodes: Nodes; gridId: string } {
	const target = nodes[targetId]!;
	const parent = nodes[target.parentId!]!;
	const gridId = newNodeId();
	const grid: DesignNode = {
		id: gridId,
		name: 'Grid',
		type: 'row',
		parentId: parent.id,
		children: [targetId],
		layout: { mode: 'row', columns, gap, padding: [0, 0, 0, 0], align: 'stretch', justify: 'start', widthMode: 'fill', heightMode: 'hug' },
	};
	return {
		gridId,
		nodes: {
			...nodes,
			[parent.id]: { ...parent, children: parent.children.map((c) => (c === targetId ? gridId : c)) },
			[gridId]: grid,
			[targetId]: { ...onGrid(target, columns), parentId: gridId },
		},
	};
}

/** Drop a block to the left or right of another: the two share a new line of the grid. */
export function dropBeside(page: Page, targetId: string, side: 'left' | 'right', dropped: Dropped, grid: GridSettings): Page {
	if (dropped === targetId || targetId === page.rootNodeId || !canDrop(page, dropped, targetId)) return page;
	const { nodes: taken, id, from } = take(page, dropped);
	const { nodes: wrapped, gridId } = wrap(taken, targetId, grid);
	const nodes = insertChild(wrapped, { parentId: gridId, index: side === 'left' ? 0 : 1 }, id);
	const half = Math.max(1, Math.floor(grid.columns / 2));
	nodes[targetId] = onGrid(nodes[targetId]!, half);
	nodes[id] = onGrid(nodes[id]!, half);
	return withNodes(page, dropEmptyGrid(nodes, from));
}

/** How many columns a block takes, and out of how many. Null where its group decides instead. */
export function widthOnGrid(page: Page, id: string, grid: GridSettings): { span: number; start?: number; columns: number; onGrid: boolean } | null {
	const node = page.nodes[id];
	const parent = node?.parentId ? page.nodes[node.parentId] : undefined;
	if (!node || !parent) return null;
	if (isGrid(parent)) {
		const columns = parent.layout.columns!;
		return { span: spanOf(node, columns), start: node.layout.start, columns, onGrid: true };
	}
	return parent.type === 'row' ? null : { span: grid.columns, columns: grid.columns, onGrid: false };
}

/** Set a block's width in columns. One that isn't on a grid yet gets a line of its own. */
export function setWidth(page: Page, id: string, width: { span: number; start?: number }, grid: GridSettings): Page {
	const now = widthOnGrid(page, id, grid);
	if (!now) return page;
	const span = Math.max(1, Math.min(Math.round(width.span), now.columns));
	const start = width.start && Math.max(1, Math.min(width.start, now.columns - span + 1));
	if (span === now.span && (start || undefined) === now.start) return page;
	const nodes = now.onGrid ? { ...page.nodes } : wrap(page.nodes, id, grid).nodes;
	const placed = onGrid(nodes[id]!, span, start || undefined);
	// A width in columns replaces a narrower limit, and small blocks grow to fill it.
	nodes[id] = { ...placed, layout: { ...placed.layout, widthMode: 'fill', maxWidth: undefined } };
	return withNodes(page, nodes);
}

/** The first column a block covers, wherever the browser put it. */
export function startOnGrid(page: Page, id: string): number {
	const grid = page.nodes[page.nodes[id]?.parentId ?? ''];
	if (!grid || !isGrid(grid)) return 1;
	const lines = gridLines(grid.children.flatMap((c) => page.nodes[c] ?? []), grid.layout.columns!);
	return lines.flat().find((item) => item.id === id)?.start ?? 1;
}

export function duplicateNode(page: Page, id: string): { page: Page; newId: string | null } {
	const node = page.nodes[id];
	const parent = node?.parentId ? page.nodes[node.parentId] : undefined;
	if (!node || !parent) return { page, newId: null };
	const ids = new Map(descendants(page.nodes, id).map((old) => [old, newNodeId()]));
	const nodes: Nodes = {};
	for (const [old, fresh] of ids) {
		const copy = structuredClone(page.nodes[old]!);
		nodes[fresh] = {
			...copy,
			id: fresh,
			parentId: copy.parentId ? (ids.get(copy.parentId) ?? null) : null,
			children: copy.children.map((child) => ids.get(child)!),
		};
	}
	const rootId = ids.get(id)!;
	return {
		page: insertFragment(page, { rootId, nodes }, { parentId: parent.id, index: parent.children.indexOf(id) + 1 }),
		newId: rootId,
	};
}

export function updateNode(page: Page, id: string, change: (node: DesignNode) => DesignNode): Page {
	const node = page.nodes[id];
	if (!node) return page;
	return withNodes(page, { ...page.nodes, [id]: change(node) });
}

/** The drop position for a pointer over a block: beside it, or inside an empty group. */
export function slotForDrop(page: Page, targetId: string, place: 'before' | 'after' | 'inside'): Slot {
	const node = page.nodes[targetId]!;
	if (place === 'inside' || !node.parentId) return { parentId: targetId, index: node.children.length };
	const index = page.nodes[node.parentId]!.children.indexOf(targetId);
	return { parentId: node.parentId, index: place === 'before' ? index : index + 1 };
}
