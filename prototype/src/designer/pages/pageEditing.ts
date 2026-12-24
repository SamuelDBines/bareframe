import { PAGE_PADDING } from '@bareframe/designer-core';
import type { DesignNode, Page } from '../types';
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

export function insertFragment(page: Page, fragment: Fragment, slot: Slot): Page {
	if (!page.nodes[slot.parentId]) return page;
	const nodes = insertChild({ ...page.nodes, ...fragment.nodes }, slot, fragment.rootId);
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
	return withNodes(page, insertChild(detach(page.nodes, id), { parentId: slot.parentId, index }, id));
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
	const nodes = detach(page.nodes, id);
	return withNodes(page, Object.fromEntries(Object.entries(nodes).filter(([key]) => !gone.has(key))));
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
