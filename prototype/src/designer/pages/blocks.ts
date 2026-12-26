import type { GridSettings } from '../types';
import { COMPONENT_REGISTRY } from '../../components/library/registry';
import type { ComponentRegistryEntry, PropControl } from '../../components/library/types';
import { buildFragment as buildBlocks, toOptions as options, toTable, type BlockTree, type Fragment } from '@bareframe/designer-core';
import { c, grid, h, LATIN, p, picture, READY_PARTS, stack } from './readyMade';

const ENTRIES = new Map(COMPONENT_REGISTRY.map((c) => [c.slug, c]));

export function getComponentEntry(slug: string): ComponentRegistryEntry | undefined {
	return ENTRIES.get(slug);
}

export type { BlockTree, Fragment };

export type PaletteItem = { id: string; name: string; group: string; hint: string; tree: BlockTree };

/** Starting copy that reads like a product, where the docs' defaults talk about the library. */
const STARTER_PROPS: Record<string, Record<string, unknown>> = {
	alert: { variant: 'info', title: 'Heads up', children: 'Something people should know on this page.' },
	accordion: {
		items: [
			{ id: '1', title: 'How does it work?', content: LATIN.Medium },
			{ id: '2', title: 'Can I change my mind?', content: LATIN.Medium },
			{ id: '3', title: 'Who do I contact?', content: LATIN.Medium },
		],
	},
	avatar: { name: 'Ava Chen', size: 'md' },
	badge: { variant: 'default', size: 'md', children: 'New' },
	button: { variant: 'primary', size: 'md', children: 'Continue' },
	card: { variant: 'outlined', title: 'Card title', children: LATIN.Medium },
	checkbox: { label: 'Remember me', checked: false },
	combobox: { label: 'Country', placeholder: 'Search…', options: options(['France', 'Spain', 'United Kingdom']) },
	'dropdown-menu': { label: 'Actions', items: options(['Edit', 'Duplicate', 'Archive']).map(({ value, label }) => ({ id: value, label })) },
	'empty-state': { title: 'Nothing here yet', description: 'Say what will appear here and how to add it.' },
	field: { label: 'Email', hint: '' },
	input: { placeholder: 'Search…', type: 'text' },
	multiselect: { label: 'Tags', placeholder: 'Add…', options: options(['Design', 'Engineering', 'Marketing']) },
	progress: { value: 45, label: 'Progress' },
	'radio-group': { value: 'option-1', options: options(['Option 1', 'Option 2', 'Option 3']) },
	select: { value: 'option-1', options: options(['Option 1', 'Option 2', 'Option 3']) },
	slider: { value: 40, label: 'Amount' },
	switch: { label: 'Notifications', checked: true },
	table: {
		caption: 'Team members',
		...toTable(['Name', 'Role'], [['Ava Chen', 'Designer'], ['Jordan Lee', 'Engineer'], ['Priya Patel', 'Product']]),
	},
	tabs: {
		variant: 'line',
		items: [
			{ id: 'overview', label: 'Overview', content: 'Overview content' },
			{ id: 'activity', label: 'Activity', content: 'Activity content' },
			{ id: 'settings', label: 'Settings', content: 'Settings content' },
		],
	},
	textarea: { placeholder: 'Write a message…', rows: 3 },
};

/** Things that open over a page or float beside it: they don't sit in a page's layout. */
const NOT_ON_A_PAGE = new Set(['modal', 'drawer', 'toast', 'tooltip', 'popover']);

export function starterProps(slug: string): Record<string, unknown> {
	const entry = ENTRIES.get(slug);
	return structuredClone(STARTER_PROPS[slug] ?? entry?.defaultProps ?? {});
}

const LAYOUT_ITEMS: PaletteItem[] = [
	{ id: 'heading', name: 'Heading', group: 'Basics', hint: 'A title', tree: h('h2', LATIN.Short) },
	{ id: 'text', name: 'Text', group: 'Basics', hint: 'A paragraph', tree: p(LATIN.Medium) },
	{
		id: 'columns',
		name: 'Columns',
		group: 'Basics',
		hint: 'Two halves, stacked on phones',
		tree: grid([stack([], { name: 'Column' }), stack([], { name: 'Column' })], { name: 'Columns' }),
	},
	{ id: 'grid', name: 'Grid', group: 'Basics', hint: 'Drop blocks on any column', tree: grid([]) },
	{ id: 'image', name: 'Picture', group: 'Basics', hint: 'A placeholder until you have one', tree: picture() },
	{
		id: 'box',
		name: 'Box',
		group: 'Basics',
		hint: 'A bordered group',
		tree: { kind: 'section', name: 'Box', layout: { padding: [16, 16, 16, 16] }, children: [] },
	},
];

export const PALETTE: PaletteItem[] = [
	...LAYOUT_ITEMS,
	...READY_PARTS,
	...COMPONENT_REGISTRY.filter((e) => e.status !== 'coming' && !NOT_ON_A_PAGE.has(e.slug)).map((e) => ({
		id: `component:${e.slug}`,
		name: e.name,
		group: e.category,
		hint: e.description,
		tree: c(e.slug),
	})),
];

export function paletteItem(id: string): PaletteItem | undefined {
	return PALETTE.find((i) => i.id === id);
}

export function newNodeId() {
	return `node-${Math.random().toString(36).slice(2, 10)}`;
}

/** Turn a block into page nodes with fresh ids. */
export function buildFragment(tree: BlockTree, grid?: GridSettings): Fragment {
	return buildBlocks(tree, newNodeId, starterProps, grid);
}

type Props = Record<string, unknown>;

/** Lists people edit as one line per item. */
export type ListControl = { label: string; hint?: string; read: (props: Props) => string[]; write: (lines: string[], prev: Props) => Props };

type Labelled = { id?: string; value?: string; label?: string; title?: string; content?: unknown };
const asList = (v: unknown): Labelled[] => (Array.isArray(v) ? (v as Labelled[]) : []);

const OPTIONS_CONTROL: ListControl = {
	label: 'Options, one per line',
	read: ({ options: v }) => asList(v).map((o) => o.label ?? ''),
	write: (lines) => ({ options: options(lines) }),
};

type Column = { key: string; header: string };
const splitCells = (line: string) => line.split(',').map((cell) => cell.trim());

export const LIST_CONTROLS: Record<string, ListControl> = {
	select: OPTIONS_CONTROL,
	'radio-group': OPTIONS_CONTROL,
	combobox: OPTIONS_CONTROL,
	multiselect: OPTIONS_CONTROL,
	'dropdown-menu': {
		label: 'Items, one per line',
		read: ({ items }) => asList(items).map((o) => o.label ?? ''),
		write: (lines) => ({ items: options(lines).map(({ value, label }) => ({ id: value, label })) }),
	},
	tabs: {
		label: 'Tabs, one per line',
		read: ({ items }) => asList(items).map((o) => o.label ?? ''),
		write: (lines, { items }) => ({
			items: lines.map((label, i) => ({ id: String(i + 1), label, content: asList(items)[i]?.label === label ? asList(items)[i]!.content : `${label} content` })),
		}),
	},
	accordion: {
		label: 'Sections, one per line',
		read: ({ items }) => asList(items).map((o) => o.title ?? ''),
		write: (lines, { items }) => ({
			items: lines.map((title, i) => ({ id: String(i + 1), title, content: asList(items)[i]?.content ?? LATIN.Medium })),
		}),
	},
	table: {
		label: 'Rows, one per line',
		hint: 'The first line is the headings. Put a comma between columns.',
		read: ({ columns, rows }) => {
			if (!Array.isArray(columns)) return [];
			const cols = columns as Column[];
			return [cols.map((col) => col.header).join(', '), ...((rows ?? []) as Record<string, unknown>[]).map((r) => cols.map(({ key }) => String(r[key] ?? '')).join(', '))];
		},
		write: ([head = '', ...rows]) => toTable(splitCells(head), rows.map(splitCells)),
	},
};

/** Docs-only controls, or ones a list control replaces. */
const HIDDEN_PROPS: Record<string, string[]> = {
	select: ['value'],
	'radio-group': ['value'],
	tabs: ['defaultValue'],
	accordion: ['firstTitle', 'firstOpen'],
	alert: ['dismissible'],
	table: ['empty'],
	'dropdown-menu': ['disableLast'],
};

/** Worth setting on a page, but not shown in the docs playground. */
const EXTRA_CONTROLS: Record<string, PropControl[]> = {
	'empty-state': [{ prop: 'actionLabel', label: 'Button', kind: 'text' }],
	datepicker: [{ prop: 'time', label: 'Ask for a time too', kind: 'boolean' }],
};

export function controlsFor(slug: string): PropControl[] {
	const hidden = HIDDEN_PROPS[slug] ?? [];
	const controls = (ENTRIES.get(slug)?.controls ?? []).filter((x) => x.kind !== 'interaction' && !hidden.includes(x.prop));
	return [...controls, ...(EXTRA_CONTROLS[slug] ?? [])];
}
