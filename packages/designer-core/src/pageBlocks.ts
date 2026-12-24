import { z } from 'zod';
import type { DesignNode, LayoutModel, Page } from './types.js';

/**
 * Pages as plain nested blocks: what the palette, the homepage demo and people's own AI (over MCP)
 * all write, and the same shape comes back when a page is read.
 */

export type LayoutPatch = Partial<LayoutModel>;

export type BlockTree =
	| { kind: 'text'; tag: 'h1' | 'h2' | 'h3' | 'p'; text: string }
	| { kind: 'component'; slug: string; props?: Record<string, unknown>; layout?: LayoutPatch }
	| { kind: 'image'; assetId: string; alt?: string }
	| {
			kind: 'row' | 'stack' | 'section';
			name?: string;
			children: BlockTree[];
			layout?: LayoutPatch;
			/** Rows only: whether it becomes one column on phones. Left out, it is worked out from the contents. */
			stackOnPhone?: boolean;
	  };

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
	datepicker: { name: 'DatePicker', props: 'label' },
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
	table: { name: 'Table', props: 'caption, striped (shows sample rows)' },
	'dropdown-menu': { name: 'DropdownMenu', hugs: true, props: 'label' },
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

export const blockSchema: z.ZodType<BlockTree> = z.lazy(() =>
	z.discriminatedUnion('kind', [
		z.object({ kind: z.literal('text'), tag: z.enum(['h1', 'h2', 'h3', 'p']), text: z.string().max(2000) }).strict(),
		z
			.object({
				kind: z.literal('component'),
				slug: z.string().refine((s) => Object.hasOwn(PAGE_COMPONENTS, s), (s) => ({
					message: `Unknown component "${s}". Use one of: ${Object.keys(PAGE_COMPONENTS).join(', ')}`,
				})),
				props: z.record(z.unknown()).optional(),
				layout: layoutSchema.optional(),
			})
			.strict(),
		z.object({ kind: z.literal('image'), assetId: z.string(), alt: z.string().optional() }).strict(),
		...(['row', 'stack', 'section'] as const).map((kind) =>
			z
				.object({
					kind: z.literal(kind),
					name: z.string().max(80).optional(),
					children: z.array(blockSchema).max(60),
					layout: layoutSchema.optional(),
					stackOnPhone: z.boolean().optional(),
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
	const row = kind === 'row';
	return {
		...BASE_LAYOUT,
		mode: row ? 'row' : 'stack',
		gap: 16,
		align: row ? 'center' : 'stretch',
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

function normaliseProps(props: Record<string, unknown>): Record<string, unknown> {
	const out = { ...props };
	if (Array.isArray(out.options) && out.options.every((o) => typeof o === 'string')) out.options = toOptions(out.options);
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
): Fragment {
	const nodes: Record<string, DesignNode> = {};
	const build = (t: BlockTree, parentId: string | null): string => {
		const id = newId();
		const base = { id, parentId, children: [] as string[] };
		if (t.kind === 'text') {
			nodes[id] = {
				...base,
				name: t.tag === 'p' ? 'Text' : 'Heading',
				type: 'text',
				content: { text: t.text, textTag: t.tag },
				layout: defaultLayout('text'),
			};
		} else if (t.kind === 'image') {
			nodes[id] = { ...base, name: 'Image', type: 'image', image: { assetId: t.assetId, alt: t.alt }, layout: defaultLayout('image') };
		} else if (t.kind === 'component') {
			const props = normaliseProps(t.props ?? starterProps(t.slug));
			nodes[id] = {
				...base,
				name: PAGE_COMPONENTS[t.slug]?.name ?? t.slug,
				type: 'instance',
				instance: { definitionId: t.slug, variantKey: String(props.variant ?? 'default'), props },
				layout: { ...defaultLayout('component', t.slug), ...t.layout },
			};
		} else {
			const node: DesignNode = { ...base, name: t.name ?? 'Group', type: t.kind, layout: { ...defaultLayout(t.kind), ...t.layout } };
			if (t.stackOnPhone !== undefined) node.overrides = { base: { layout: { mode: t.stackOnPhone ? 'column' : 'row' } } };
			nodes[id] = node;
			node.children = t.children.map((child) => build(child, id));
		}
		return id;
	};
	return { rootId: build(tree, null), nodes };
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
	const read = (id: string): BlockTree[] => {
		const node = page.nodes[id];
		if (!node || seen.has(id)) return [];
		seen.add(id);
		if (node.type === 'text') return [{ kind: 'text', tag: node.content?.textTag ?? 'p', text: node.content?.text ?? '' }];
		if (node.type === 'image') return node.image ? [{ kind: 'image', assetId: node.image.assetId, alt: node.image.alt }] : [];
		if (node.type === 'instance') {
			if (!node.instance) return [];
			const { definitionId: slug, props, variantKey } = node.instance;
			const all = { ...props };
			if (all.variant === undefined && variantKey && variantKey !== 'default') all.variant = variantKey;
			return [{ kind: 'component', slug, props: all, ...layoutPatch(node.layout, defaultLayout('component', slug)) }];
		}
		const kind = node.type === 'row' || node.type === 'section' ? node.type : 'stack';
		const phone = node.overrides?.base?.layout?.mode;
		return [
			{
				kind,
				...(node.name && node.name !== 'Group' ? { name: node.name } : {}),
				children: node.children.flatMap(read),
				...layoutPatch(node.layout, defaultLayout(kind)),
				...(phone ? { stackOnPhone: phone !== 'row' } : {}),
			},
		];
	};
	seen.add(page.rootNodeId);
	return (page.nodes[page.rootNodeId]?.children ?? []).flatMap(read);
}
