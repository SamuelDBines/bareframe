import { z } from 'zod';
import type { DesignNode, GridSettings, ImageShape, LayoutModel, Page } from './types.js';

/**
 * Pages as plain nested blocks: what the palette, the homepage demo and people's own AI (over MCP)
 * all write, and the same shape comes back when a page is read.
 */

export type LayoutPatch = Partial<LayoutModel>;

/** The looks a project can take. Each is a theme of @bareframe/react. */
export const PAGE_THEMES = [
	'light',
	'dark',
	'modern',
	'simple',
	'aurora',
	'oceanic',
	'nature',
	'desert',
	'sunrise',
	'retro',
	'sprint',
	'noir',
	'nebula',
	'future',
	'matrix',
] as const;
export type PageTheme = (typeof PAGE_THEMES)[number];

/** Blocks that are only for one size, such as a menu button on phones. Left out, a block always shows. */
export type ShowOn = 'phone' | 'larger';

export const IMAGE_SHAPES = ['wide', 'square', 'tall', 'banner', 'video'] as const satisfies readonly ImageShape[];

export const DEFAULT_GRID: GridSettings = { columns: 12, gap: 16 };
export const MAX_COLUMNS = 24;

/** `span` and `start` place a block on the grid it is directly inside. */
export type BlockTree = { showOn?: ShowOn; span?: number; start?: number } & (
	| { kind: 'text'; tag: 'h1' | 'h2' | 'h3' | 'p'; text: string }
	| { kind: 'component'; slug: string; props?: Record<string, unknown>; layout?: LayoutPatch; example?: string }
	/** Without an `assetId` a placeholder is drawn. */
	| { kind: 'image'; assetId?: string; alt?: string; shape?: ImageShape }
	| {
			kind: 'row' | 'stack' | 'section';
			name?: string;
			children: BlockTree[];
			layout?: LayoutPatch;
			/** Rows only: whether it becomes one column on phones. Left out, it is worked out from the contents. */
			stackOnPhone?: boolean;
	  }
	/** Blocks on columns. They become one column on phones, or two when `stackOnPhone` is false. */
	| { kind: 'grid'; name?: string; columns?: number; children: BlockTree[]; layout?: LayoutPatch; stackOnPhone?: boolean }
);

/** Equal widths for blocks that share a grid: up to four on a line. */
export function evenSpan(count: number, columns: number): number {
	const perLine = count <= 4 ? Math.max(1, count) : count % 4 === 0 ? 4 : 3;
	return Math.max(1, Math.floor(columns / perLine));
}

export function visibilityFor(showOn: ShowOn | undefined): DesignNode['visibility'] {
	if (showOn === 'phone') return { md: false };
	if (showOn === 'larger') return { base: false, md: true };
	return undefined;
}

export function showOnOf(node: DesignNode): ShowOn | undefined {
	const v = node.visibility;
	if (v?.base === false && v.md) return 'larger';
	return v?.md === false && v.base !== false ? 'phone' : undefined;
}

export type Fragment = { rootId: string; nodes: Record<string, DesignNode> };

/** Components that sit in a page, with the props worth setting. Overlays (modal, toast) are left out. */
export const PAGE_COMPONENTS: Record<string, { name: string; props: string; hugs?: boolean }> = {
	button: { name: 'Button', hugs: true, props: 'children (label), variant: primary | secondary | ghost | destructive' },
	field: { name: 'Field', props: 'label, hint, error, type: text | email | password (a labelled text box)' },
	input: { name: 'Input', props: 'placeholder, type: text | email | password | search' },
	textarea: { name: 'Textarea', props: 'placeholder, rows' },
	select: { name: 'Select', props: 'options: string[]' },
	combobox: { name: 'Combobox', props: 'label, placeholder, options: string[]' },
	multiselect: { name: 'MultiSelect', props: 'label, placeholder, options: string[]' },
	'radio-group': { name: 'RadioGroup', props: 'options: string[]' },
	checkbox: { name: 'Checkbox', hugs: true, props: 'label, checked' },
	switch: { name: 'Switch', hugs: true, props: 'label, checked' },
	slider: { name: 'Slider', props: 'label, value: 0-100' },
	datepicker: { name: 'DatePicker', props: 'label, time: true to ask for a time as well' },
	calendar: { name: 'Calendar', hugs: true, props: '(none)' },
	card: { name: 'Card', props: 'title, children (text), footer (text), variant: outlined | elevated' },
	alert: { name: 'Alert', props: 'title, children (text), variant: info | success | warning | error' },
	badge: { name: 'Badge', hugs: true, props: 'children (text), variant: default | success | warning | error | outline' },
	avatar: { name: 'Avatar', hugs: true, props: 'name, size: sm | md | lg' },
	'stat-card': { name: 'StatCard', props: 'label, value, delta, trend: up | down' },
	'empty-state': { name: 'EmptyState', props: 'title, description' },
	progress: { name: 'Progress', props: 'label, value: 0-100' },
	tabs: { name: 'Tabs', props: 'items: { label, content }[]' },
	accordion: { name: 'Accordion', props: 'items: { title, content }[]' },
	breadcrumbs: { name: 'Breadcrumbs', props: 'section, current' },
	pagination: { name: 'Pagination', hugs: true, props: 'page, total' },
	table: { name: 'Table', props: 'caption, striped, columns: string[], rows: string[][] (one list of cells per row)' },
	'dropdown-menu': { name: 'DropdownMenu', hugs: true, props: 'label, items: { label }[]' },
	spinner: { name: 'Spinner', hugs: true, props: '(none)' },
	skeleton: { name: 'Skeleton', props: '(none)' },
};

const layoutSchema = z
	.object({
		mode: z.enum(['stack', 'row', 'column']),
		gap: z.number().min(0).max(200),
		padding: z.tuple([z.number(), z.number(), z.number(), z.number()]),
		align: z.enum(['start', 'center', 'end', 'stretch']),
		justify: z.enum(['start', 'center', 'end', 'space-between']),
		widthMode: z.enum(['fill', 'hug']),
		maxWidth: z.number().positive(),
	})
	.partial()
	.strict();

const column = z.number().int().min(1).max(MAX_COLUMNS).optional();
/** What any block can take. */
const placing = { showOn: z.enum(['phone', 'larger']).optional(), span: column, start: column };

export const blockSchema: z.ZodType<BlockTree> = z.lazy(() =>
	z.discriminatedUnion('kind', [
		z.object({ kind: z.literal('text'), tag: z.enum(['h1', 'h2', 'h3', 'p']), text: z.string().max(2000), ...placing }).strict(),
		z
			.object({
				kind: z.literal('component'),
				slug: z.string().refine((s) => Object.hasOwn(PAGE_COMPONENTS, s), (s) => ({
					message: `Unknown component "${s}". Use one of: ${Object.keys(PAGE_COMPONENTS).join(', ')}`,
				})),
				props: z.record(z.unknown()).optional(),
				layout: layoutSchema.optional(),
				example: z.string().max(300).optional(),
				...placing,
			})
			.strict(),
		z.object({ kind: z.literal('image'), assetId: z.string().optional(), alt: z.string().max(300).optional(), shape: z.enum(IMAGE_SHAPES).optional(), ...placing }).strict(),
		...(['row', 'stack', 'section', 'grid'] as const).map((kind) =>
			z
				.object({
					kind: z.literal(kind),
					name: z.string().max(80).optional(),
					children: z.array(blockSchema).max(60),
					layout: layoutSchema.optional(),
					stackOnPhone: z.boolean().optional(),
					...(kind === 'grid' ? { columns: column } : {}),
					...placing,
				})
				.strict(),
		),
	] as never),
) as z.ZodType<BlockTree>;

const BASE_LAYOUT: LayoutModel = {
	mode: 'stack',
	gap: 0,
	padding: [0, 0, 0, 0],
	align: 'stretch',
	justify: 'start',
	widthMode: 'fill',
	heightMode: 'hug',
};

/** Margins for a page that has something on it. */
export const PAGE_PADDING: LayoutModel['padding'] = [24, 24, 48, 24];

function defaultLayout(kind: BlockTree['kind'], slug?: string): LayoutModel {
	if (kind === 'component') return { ...BASE_LAYOUT, widthMode: PAGE_COMPONENTS[slug!]?.hugs ? 'hug' : 'fill' };
	if (kind === 'text' || kind === 'image') return { ...BASE_LAYOUT };
	const row = kind === 'row' || kind === 'grid';
	return {
		...BASE_LAYOUT,
		mode: row ? 'row' : 'stack',
		gap: 16,
		align: kind === 'row' ? 'center' : 'stretch',
		...(kind === 'grid' ? { columns: DEFAULT_GRID.columns } : {}),
		padding: kind === 'section' ? [16, 16, 16, 16] : [0, 0, 0, 0],
	};
}

/** `["Small", "Large"]` as the `{ value, label }` pairs the components take. */
export function toOptions(labels: string[]): { value: string; label: string }[] {
	const seen = new Set<string>();
	return labels.map((label, i) => {
		let value = label.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || `item-${i + 1}`;
		if (seen.has(value)) value = `${value}-${i + 1}`;
		seen.add(value);
		return { value, label };
	});
}

/** `["Name"], [["Ava"]]` as the keyed columns and rows the table takes. */
export function toTable(headers: string[], rows: unknown) {
	const columns = headers.map((header, i) => ({ key: `c${i + 1}`, header }));
	const cells = Array.isArray(rows) ? rows.filter((row): row is unknown[] => Array.isArray(row)) : [];
	return { columns, rows: cells.map((row) => Object.fromEntries(columns.map(({ key }, i) => [key, String(row[i] ?? '')]))) };
}

function normaliseProps(props: Record<string, unknown>): Record<string, unknown> {
	const out = { ...props };
	if (Array.isArray(out.options) && out.options.every((o) => typeof o === 'string')) out.options = toOptions(out.options);
	if (Array.isArray(out.columns) && out.columns.every((c) => typeof c === 'string')) Object.assign(out, toTable(out.columns, out.rows));
	if (Array.isArray(out.items)) {
		out.items = out.items.map((item, i) =>
			item && typeof item === 'object' && !('id' in item) ? { id: String(i + 1), ...item } : item,
		);
	}
	return out;
}

/** Turn a block into page nodes with fresh ids. */
export function buildFragment(
	tree: BlockTree,
	newId: () => string,
	starterProps: (slug: string) => Record<string, unknown> = () => ({}),
	/** For grids that don't say their own columns or spacing. */
	settings: GridSettings = DEFAULT_GRID,
): Fragment {
	const nodes: Record<string, DesignNode> = {};
	const build = (t: BlockTree, parentId: string | null, inGrid?: { columns: number; count: number }): string => {
		const id = newId();
		const visibility = visibilityFor(t.showOn);
		const base = { id, parentId, children: [] as string[], ...(visibility ? { visibility } : {}) };
		if (t.kind === 'text') {
			nodes[id] = {
				...base,
				name: t.tag === 'p' ? 'Text' : 'Heading',
				type: 'text',
				content: { text: t.text, textTag: t.tag },
				layout: defaultLayout('text'),
			};
		} else if (t.kind === 'image') {
			nodes[id] = { ...base, name: 'Image', type: 'image', image: { assetId: t.assetId, alt: t.alt, shape: t.shape }, layout: defaultLayout('image') };
		} else if (t.kind === 'component') {
			const props = normaliseProps(t.props ?? starterProps(t.slug));
			nodes[id] = {
				...base,
				name: PAGE_COMPONENTS[t.slug]?.name ?? t.slug,
				type: 'instance',
				instance: { definitionId: t.slug, variantKey: String(props.variant ?? 'default'), props, ...(t.example ? { example: t.example } : {}) },
				layout: { ...defaultLayout('component', t.slug), ...t.layout },
			};
		} else {
			const grid = t.kind === 'grid';
			const columns = grid ? (t.columns ?? settings.columns) : undefined;
			const node: DesignNode = {
				...base,
				name: t.name ?? (grid ? 'Grid' : 'Group'),
				type: grid ? 'row' : t.kind,
				layout: { ...defaultLayout(t.kind), ...(grid ? { gap: settings.gap } : {}), ...t.layout, ...(columns ? { columns } : {}) },
			};
			if (t.stackOnPhone !== undefined) node.overrides = { base: { layout: { mode: t.stackOnPhone ? 'column' : 'row' } } };
			nodes[id] = node;
			node.children = t.children.map((child) => build(child, id, columns ? { columns, count: t.children.length } : undefined));
		}
		if (inGrid) {
			const span = Math.min(t.span ?? evenSpan(inGrid.count, inGrid.columns), inGrid.columns);
			const start = t.start && Math.min(t.start, inGrid.columns - span + 1);
			nodes[id]!.layout = { ...nodes[id]!.layout, span, ...(start ? { start } : {}) };
		}
		return id;
	};
	return { rootId: build(tree, null), nodes };
}

/** A whole page's blocks, inside a root with the usual margins. */
export function buildPage(blocks: BlockTree[], newId: () => string, starterProps?: (slug: string) => Record<string, unknown>, grid?: GridSettings): Fragment {
	return buildFragment({ kind: 'stack', name: 'Page root', children: blocks, layout: { gap: 24, padding: PAGE_PADDING } }, newId, starterProps, grid);
}

const LAYOUT_KEYS = ['mode', 'gap', 'padding', 'align', 'justify', 'widthMode', 'maxWidth'] as const;

/** Only what differs from the block's usual layout, so pages read back short. */
function layoutPatch(layout: LayoutModel, usual: LayoutModel): { layout?: LayoutPatch } {
	const changed = LAYOUT_KEYS.filter((k) => layout[k] !== undefined && JSON.stringify(layout[k]) !== JSON.stringify(usual[k]));
	return changed.length ? { layout: Object.fromEntries(changed.map((k) => [k, layout[k]])) as LayoutPatch } : {};
}

/** A page's content as blocks, top to bottom: the reverse of `buildFragment`. */
export function pageToBlocks(page: Page): BlockTree[] {
	const seen = new Set<string>();
	const read = (id: string, inGrid = false): BlockTree[] => {
		const node = page.nodes[id];
		if (!node || seen.has(id)) return [];
		seen.add(id);
		const only = showOnOf(node);
		const shown = { ...(only ? { showOn: only } : {}), ...(inGrid ? { span: node.layout.span, ...(node.layout.start ? { start: node.layout.start } : {}) } : {}) };
		if (node.type === 'text') return [{ ...shown, kind: 'text', tag: node.content?.textTag ?? 'p', text: node.content?.text ?? '' }];
		if (node.type === 'image') return node.image ? [{ ...shown, kind: 'image', ...node.image }] : [];
		if (node.type === 'instance') {
			if (!node.instance) return [];
			const { definitionId: slug, props, variantKey, example } = node.instance;
			const all = { ...props };
			if (all.variant === undefined && variantKey && variantKey !== 'default') all.variant = variantKey;
			return [{ ...shown, kind: 'component', slug, props: all, ...(example ? { example } : {}), ...layoutPatch(node.layout, defaultLayout('component', slug)) }];
		}
		const { columns } = node.layout;
		const kind = node.type === 'row' && columns ? 'grid' : node.type === 'row' || node.type === 'section' ? node.type : 'stack';
		const phone = node.overrides?.base?.layout?.mode;
		return [
			{
				...shown,
				kind,
				...(node.name && node.name !== (kind === 'grid' ? 'Grid' : 'Group') ? { name: node.name } : {}),
				...(kind === 'grid' ? { columns } : {}),
				children: node.children.flatMap((child) => read(child, kind === 'grid')),
				...layoutPatch(node.layout, defaultLayout(kind)),
				...(phone ? { stackOnPhone: phone !== 'row' } : {}),
			},
		];
	};
	seen.add(page.rootNodeId);
	return (page.nodes[page.rootNodeId]?.children ?? []).flatMap((child) => read(child));
}
