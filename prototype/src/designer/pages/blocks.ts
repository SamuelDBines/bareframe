import { COMPONENT_REGISTRY } from '../../components/library/registry';
import type { ComponentRegistryEntry, PropControl } from '../../components/library/types';
import type { DesignNode, LayoutModel } from '../types';

const ENTRIES = new Map(COMPONENT_REGISTRY.map((c) => [c.slug, c]));

export function getComponentEntry(slug: string): ComponentRegistryEntry | undefined {
	return ENTRIES.get(slug);
}

export type LayoutPatch = Partial<LayoutModel>;

/** A block before it is on a page: text, a Bareframe component, or a group of either. */
export type BlockTree =
	| { kind: 'text'; tag: 'h1' | 'h2' | 'h3' | 'p'; text: string }
	| { kind: 'component'; slug: string; props?: Record<string, unknown>; layout?: LayoutPatch }
	| { kind: 'row' | 'stack' | 'section'; name?: string; children: BlockTree[]; layout?: LayoutPatch };

export type Fragment = { rootId: string; nodes: Record<string, DesignNode> };

export type PaletteItem = { id: string; name: string; group: string; hint: string; tree: BlockTree };

const h = (tag: 'h1' | 'h2' | 'h3', text: string): BlockTree => ({ kind: 'text', tag, text });
const p = (text: string): BlockTree => ({ kind: 'text', tag: 'p', text });
const c = (slug: string, props?: Record<string, unknown>, layout?: LayoutPatch): BlockTree => ({
	kind: 'component',
	slug,
	props,
	layout,
});

/** Starting copy that reads like a product, where the docs' defaults talk about the library. */
const STARTER_PROPS: Record<string, Record<string, unknown>> = {
	alert: { variant: 'info', title: 'Heads up', children: 'Something people should know on this page.' },
	accordion: {
		items: [
			{ id: '1', title: 'How does it work?', content: 'Add your answer here.' },
			{ id: '2', title: 'Can I change my mind?', content: 'Add your answer here.' },
			{ id: '3', title: 'Who do I contact?', content: 'Add your answer here.' },
		],
	},
	avatar: { name: 'Ava Chen', size: 'md' },
	badge: { variant: 'default', size: 'md', children: 'New' },
	button: { variant: 'primary', size: 'md', children: 'Continue' },
	card: { variant: 'outlined', title: 'Card title', children: 'A short description goes here.' },
	checkbox: { label: 'Remember me', checked: false },
	combobox: { label: 'Country', placeholder: 'Search…', options: options(['France', 'Spain', 'United Kingdom']) },
	'dropdown-menu': { label: 'Actions' },
	'empty-state': { title: 'Nothing here yet', description: 'Say what will appear here and how to add it.' },
	field: { label: 'Email', hint: '' },
	input: { placeholder: 'Search…', type: 'text' },
	multiselect: { label: 'Tags', placeholder: 'Add…', options: options(['Design', 'Engineering', 'Marketing']) },
	progress: { value: 45, label: 'Progress' },
	'radio-group': { value: 'option-1', options: options(['Option 1', 'Option 2', 'Option 3']) },
	select: { value: 'option-1', options: options(['Option 1', 'Option 2', 'Option 3']) },
	slider: { value: 40, label: 'Amount' },
	switch: { label: 'Notifications', checked: true },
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
/** Components that keep their own width instead of filling the column. */
const HUGS = new Set(['button', 'badge', 'avatar', 'spinner', 'checkbox', 'switch', 'dropdown-menu', 'pagination', 'calendar']);

export function starterProps(slug: string): Record<string, unknown> {
	const entry = ENTRIES.get(slug);
	return structuredClone(STARTER_PROPS[slug] ?? entry?.defaultProps ?? {});
}

function slugify(text: string, index: number) {
	return text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || `item-${index + 1}`;
}

function options(labels: string[]) {
	const seen = new Set<string>();
	return labels.map((label, i) => {
		let value = slugify(label, i);
		if (seen.has(value)) value = `${value}-${i + 1}`;
		seen.add(value);
		return { value, label };
	});
}

const READY_MADE: PaletteItem[] = [
	{
		id: 'ready:header',
		name: 'Header',
		group: 'Ready-made',
		hint: 'Name and navigation',
		tree: {
			kind: 'row',
			name: 'Header',
			layout: { justify: 'space-between', align: 'center' },
			children: [
				h('h3', 'Your product'),
				{
					kind: 'row',
					name: 'Navigation',
					layout: { widthMode: 'hug', align: 'center', gap: 8 },
					children: [c('button', { variant: 'ghost', children: 'Features' }), c('button', { variant: 'secondary', children: 'Sign in' })],
				},
			],
		},
	},
	{
		id: 'ready:hero',
		name: 'Hero',
		group: 'Ready-made',
		hint: 'Headline and main action',
		tree: {
			kind: 'stack',
			name: 'Hero',
			layout: { padding: [40, 0, 40, 0] },
			children: [
				h('h1', 'Say what this does for people'),
				p('One or two sentences that explain it in plain words.'),
				{ kind: 'row', name: 'Actions', children: [c('button', { variant: 'primary', children: 'Get started' }), c('button', { variant: 'secondary', children: 'See how it works' })] },
			],
		},
	},
	{
		id: 'ready:sign-in',
		name: 'Sign-in form',
		group: 'Ready-made',
		hint: 'Email, password, button',
		tree: {
			kind: 'section',
			name: 'Sign-in form',
			layout: { padding: [24, 24, 24, 24], maxWidth: 420 },
			children: [
				h('h2', 'Sign in'),
				c('field', { label: 'Email' }),
				c('field', { label: 'Password', type: 'password' }),
				c('checkbox', { label: 'Remember me', checked: false }),
				c('button', { variant: 'primary', children: 'Sign in' }),
				c('button', { variant: 'ghost', children: 'Forgot password?' }),
			],
		},
	},
	{
		id: 'ready:features',
		name: 'Three cards',
		group: 'Ready-made',
		hint: 'Side by side, stacked on phones',
		tree: {
			kind: 'row',
			name: 'Cards',
			layout: { align: 'stretch' },
			children: ['First thing', 'Second thing', 'Third thing'].map((title) =>
				c('card', { variant: 'outlined', title, children: 'A short description goes here.' }),
			),
		},
	},
	{
		id: 'ready:stats',
		name: 'Stats row',
		group: 'Ready-made',
		hint: 'Three numbers',
		tree: {
			kind: 'row',
			name: 'Stats',
			layout: { align: 'stretch' },
			children: [
				c('stat-card', { label: 'Active users', value: '1,280', delta: '+12%', trend: 'up' }),
				c('stat-card', { label: 'Orders', value: '342', delta: '+4%', trend: 'up' }),
				c('stat-card', { label: 'Refunds', value: '9', delta: '-2%', trend: 'down' }),
			],
		},
	},
];

const LAYOUT_ITEMS: PaletteItem[] = [
	{ id: 'heading', name: 'Heading', group: 'Basics', hint: 'A title', tree: h('h2', 'Heading') },
	{ id: 'text', name: 'Text', group: 'Basics', hint: 'A paragraph', tree: p('Write something here.') },
	{
		id: 'columns',
		name: 'Columns',
		group: 'Basics',
		hint: 'Side by side, stacked on phones',
		tree: {
			kind: 'row',
			name: 'Columns',
			layout: { align: 'start' },
			children: [
				{ kind: 'stack', name: 'Column', children: [] },
				{ kind: 'stack', name: 'Column', children: [] },
			],
		},
	},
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
	...READY_MADE,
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

const BASE_LAYOUT: LayoutModel = {
	mode: 'stack',
	gap: 0,
	padding: [0, 0, 0, 0],
	align: 'stretch',
	justify: 'start',
	widthMode: 'fill',
	heightMode: 'hug',
};

export function newNodeId() {
	return `node-${Math.random().toString(36).slice(2, 10)}`;
}

/** Turn a block into page nodes with fresh ids. */
export function buildFragment(tree: BlockTree): Fragment {
	const nodes: Record<string, DesignNode> = {};
	const build = (t: BlockTree, parentId: string | null): string => {
		const id = newNodeId();
		if (t.kind === 'text') {
			nodes[id] = {
				id,
				name: t.tag === 'p' ? 'Text' : 'Heading',
				type: 'text',
				parentId,
				children: [],
				content: { text: t.text, textTag: t.tag },
				layout: { ...BASE_LAYOUT },
			};
			return id;
		}
		if (t.kind === 'component') {
			const props = { ...(t.props ?? starterProps(t.slug)) };
			nodes[id] = {
				id,
				name: ENTRIES.get(t.slug)?.name ?? t.slug,
				type: 'instance',
				parentId,
				children: [],
				instance: { definitionId: t.slug, variantKey: String(props.variant ?? 'default'), props },
				layout: { ...BASE_LAYOUT, widthMode: HUGS.has(t.slug) ? 'hug' : 'fill', ...t.layout },
			};
			return id;
		}
		nodes[id] = {
			id,
			name: t.name ?? 'Group',
			type: t.kind,
			parentId,
			children: [],
			layout: { ...BASE_LAYOUT, mode: t.kind === 'row' ? 'row' : 'stack', gap: 16, align: t.kind === 'row' ? 'center' : 'stretch', ...t.layout },
		};
		nodes[id]!.children = t.children.map((child) => build(child, id));
		return id;
	};
	return { rootId: build(tree, null), nodes };
}

/** Lists people edit as one line per item. */
export type ListControl = { prop: string; label: string; read: (v: unknown) => string[]; write: (lines: string[], prev: unknown) => unknown };

type Labelled = { id?: string; value?: string; label?: string; title?: string; content?: unknown };
const asList = (v: unknown): Labelled[] => (Array.isArray(v) ? (v as Labelled[]) : []);

const OPTIONS_CONTROL: ListControl = {
	prop: 'options',
	label: 'Options, one per line',
	read: (v) => asList(v).map((o) => o.label ?? ''),
	write: (lines) => options(lines),
};

export const LIST_CONTROLS: Record<string, ListControl> = {
	select: OPTIONS_CONTROL,
	'radio-group': OPTIONS_CONTROL,
	combobox: OPTIONS_CONTROL,
	multiselect: OPTIONS_CONTROL,
	tabs: {
		prop: 'items',
		label: 'Tabs, one per line',
		read: (v) => asList(v).map((o) => o.label ?? ''),
		write: (lines) => options(lines).map(({ value, label }) => ({ id: value, label, content: `${label} content` })),
	},
	accordion: {
		prop: 'items',
		label: 'Sections, one per line',
		read: (v) => asList(v).map((o) => o.title ?? ''),
		write: (lines, prev) =>
			lines.map((title, i) => ({ id: String(i + 1), title, content: asList(prev)[i]?.content ?? 'Add your answer here.' })),
	},
};

/** Docs-only controls, or ones a list control replaces. */
const HIDDEN_PROPS: Record<string, string[]> = {
	select: ['value'],
	'radio-group': ['value'],
	tabs: ['defaultValue'],
	accordion: ['firstTitle', 'firstOpen'],
	alert: ['dismissible'],
};

export function controlsFor(slug: string): PropControl[] {
	const hidden = HIDDEN_PROPS[slug] ?? [];
	return (ENTRIES.get(slug)?.controls ?? []).filter((x) => x.kind !== 'interaction' && !hidden.includes(x.prop));
}
