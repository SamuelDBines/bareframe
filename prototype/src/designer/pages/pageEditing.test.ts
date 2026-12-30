import { describe, expect, it } from 'vitest';
import type { Page } from '../types';
import { cameraToFitBounds } from '../frameLayout';
import { clearSpot, FLOW_CARD_SIZES } from '../flowmap/flowMapLayout';
import { buildFragment, LIST_CONTROLS, PALETTE, paletteItem } from './blocks';
import { duplicateNode, insertFragment, moveNode, nudgeNode, removeNode, slotAfter, slotForDrop } from './pageEditing';
import { READY_PAGES, READY_PARTS, readyPage } from './readyMade';
import { buildPage } from '@bareframe/designer-core';
import { isVisible } from '../resolveNode';
import { layoutAtWidth, stacksOnPhone } from './pageLayout';

function emptyPage(): Page {
	return {
		id: 'p',
		name: 'Home',
		routePath: '/',
		rootNodeId: 'root',
		nodes: {
			root: {
				id: 'root',
				name: 'Page',
				type: 'stack',
				parentId: null,
				children: [],
				layout: { mode: 'stack', gap: 0, padding: [0, 0, 0, 0], align: 'stretch', justify: 'start', widthMode: 'fill', heightMode: 'hug' },
			},
		},
	};
}

function add(page: Page, itemId: string, after: string | null = null) {
	const fragment = buildFragment(paletteItem(itemId)!.tree);
	return { page: insertFragment(page, fragment, slotAfter(page, after)), id: fragment.rootId };
}

function expectSound(page: Page) {
	for (const node of Object.values(page.nodes)) {
		for (const child of node.children) expect(page.nodes[child]?.parentId).toBe(node.id);
		if (node.id !== page.rootNodeId) expect(page.nodes[node.parentId!]?.children).toContain(node.id);
	}
}

describe('page editing', () => {
	it('adds blocks after the selected one, and gives a bare page margins', () => {
		const a = add(emptyPage(), 'heading');
		const b = add(a.page, 'text');
		const c = add(b.page, 'component:button', a.id);
		expect(c.page.nodes.root!.children).toEqual([a.id, c.id, b.id]);
		expect(c.page.nodes.root!.layout.padding).toEqual([24, 24, 48, 24]);
		expect(c.page.handEdited).toBe(true);
		expectSound(c.page);
	});

	it('fills empty columns first', () => {
		const cols = add(emptyPage(), 'columns');
		const [left, right] = cols.page.nodes[cols.id]!.children as [string, string];
		const one = add(cols.page, 'text', cols.id);
		const two = add(one.page, 'text', cols.id);
		expect(two.page.nodes[left]!.children).toEqual([one.id]);
		expect(two.page.nodes[right]!.children).toEqual([two.id]);
	});

	it('moves blocks in both directions and into groups, never into themselves', () => {
		const a = add(emptyPage(), 'heading');
		const b = add(a.page, 'text');
		const box = add(b.page, 'box');
		expect(nudgeNode(box.page, a.id, 1).nodes.root!.children).toEqual([b.id, a.id, box.id]);
		expect(nudgeNode(box.page, box.id, -1).nodes.root!.children).toEqual([a.id, box.id, b.id]);
		expect(nudgeNode(box.page, a.id, -1)).toBe(box.page);
		expect(moveNode(box.page, a.id, slotForDrop(box.page, box.id, 'before')).nodes.root!.children).toEqual([b.id, a.id, box.id]);
		const inside = moveNode(box.page, a.id, slotForDrop(box.page, box.id, 'inside'));
		expect(inside.nodes[box.id]!.children).toEqual([a.id]);
		expectSound(inside);
		expect(moveNode(inside, box.id, { parentId: box.id, index: 0 })).toBe(inside);
		expect(moveNode(inside, 'root', { parentId: box.id, index: 0 })).toBe(inside);
	});

	it('duplicates and deletes whole groups', () => {
		const hero = add(emptyPage(), 'ready:hero');
		const copy = duplicateNode(hero.page, hero.id);
		expectSound(copy.page);
		expect(copy.page.nodes.root!.children).toEqual([hero.id, copy.newId]);
		const removed = removeNode(copy.page, copy.newId!);
		expect(Object.keys(removed.nodes).sort()).toEqual(Object.keys(hero.page.nodes).sort());
		expect(removeNode(hero.page, 'root')).toBe(hero.page);
	});

	it('builds every palette block without sharing state between copies', () => {
		for (const item of PALETTE) {
			const one = buildFragment(item.tree);
			const two = buildFragment(item.tree);
			expect(one.nodes[one.rootId]).toBeDefined();
			expect(JSON.parse(JSON.stringify(one.nodes))).toEqual(one.nodes);
			expect(Object.keys(one.nodes).some((id) => id in two.nodes)).toBe(false);
		}
	});
});

describe('responsive layout', () => {
	it('stacks columns and cards on phones but keeps button rows', () => {
		const cards = add(emptyPage(), 'ready:features');
		const row = cards.page.nodes[cards.id]!;
		expect(layoutAtWidth(row, cards.page, 390).mode).toBe('column');
		expect(layoutAtWidth(row, cards.page, 768).mode).toBe('row');
		expect(layoutAtWidth(row, cards.page, 1440).mode).toBe('row');

		const hero = add(emptyPage(), 'ready:hero');
		const actions = Object.values(hero.page.nodes).find((n) => n.name === 'Actions')!;
		expect(layoutAtWidth(actions, hero.page, 390).mode).toBe('row');
	});

	it('respects a row told to stay side by side', () => {
		const cards = add(emptyPage(), 'ready:features');
		const row = { ...cards.page.nodes[cards.id]!, overrides: { base: { layout: { mode: 'row' as const } } } };
		expect(stacksOnPhone(row, cards.page)).toBe(false);
		expect(layoutAtWidth(row, cards.page, 390).mode).toBe('row');
	});
});

describe('list controls', () => {
	it('keeps repeated options distinct', () => {
		const written = LIST_CONTROLS.select!.write(['Red', 'Red', '!!'], {}).options as { value: string; label: string }[];
		expect(new Set(written.map((o) => o.value)).size).toBe(3);
		expect(LIST_CONTROLS.select!.read({ options: written })).toEqual(['Red', 'Red', '!!']);
	});
});

describe('tables', () => {
	it('turns lines into columns and rows, and back', () => {
		const lines = ['Name, Role', 'Ava, Owner', 'Jordan'];
		const props = LIST_CONTROLS.table!.write(lines, {});
		expect(props).toEqual({ columns: [{ key: 'c1', header: 'Name' }, { key: 'c2', header: 'Role' }], rows: [{ c1: 'Ava', c2: 'Owner' }, { c1: 'Jordan', c2: '' }] });
		expect(LIST_CONTROLS.table!.read(props)).toEqual(['Name, Role', 'Ava, Owner', 'Jordan, ']);
	});
});

describe('ready-made blocks and pages', () => {
	it('have their own names and ids', () => {
		for (const list of [READY_PARTS, READY_PAGES]) {
			expect(new Set(list.map((i) => i.id)).size).toBe(list.length);
			expect(new Set(list.map((i) => i.name)).size).toBe(list.length);
		}
	});

	it('fold the side menu into one button on phones', () => {
		const { nodes } = buildPage(readyPage('dashboard')!.blocks, () => `n${Math.random()}`);
		const shown = (name: string, bp: 'base' | 'md' | 'lg') => isVisible(Object.values(nodes).find((n) => n.name === name)!, bp);
		expect([shown('Side menu', 'base'), shown('Phone header', 'base')]).toEqual([false, true]);
		expect([shown('Side menu', 'md'), shown('Phone header', 'md')]).toEqual([true, false]);
		expect([shown('Side menu', 'lg'), shown('Phone header', 'lg')]).toEqual([true, false]);
	});
});

describe('fitting the journey', () => {
	it('centres what it shows, at any zoom', () => {
		const b = { x: 100, y: 50, w: 1200, h: 400 };
		for (const [w, h] of [[375, 450], [1440, 700]] as const) {
			const cam = cameraToFitBounds(b, w, h, 80);
			expect((b.x + b.w / 2) * cam.zoom + cam.x).toBeCloseTo(w / 2);
			expect((b.y + b.h / 2) * cam.zoom + cam.y).toBeCloseTo(h / 2);
		}
	});
});

describe('dropping pages on the journey', () => {
	const size = FLOW_CARD_SIZES.desktop;

	it('keeps a clear drop where it landed', () => {
		expect(clearSpot({ x: 900, y: 40 }, [{ x: 0, y: 0 }], size)).toEqual({ x: 900, y: 40 });
	});

	it('moves an overlapping drop past every card in its way', () => {
		const others = [{ x: 600, y: 0 }, { x: 0, y: 0 }];
		const at = clearSpot({ x: 200, y: 40 }, others, size);
		expect(at.x).toBeGreaterThanOrEqual(600 + size.w);
		expect(at.y).toBe(40);
	});
});
