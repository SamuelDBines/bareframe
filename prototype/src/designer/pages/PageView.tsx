import { Component, memo, type CSSProperties, type ReactNode } from 'react';
import * as Bf from '@bareframe/react';
import { getComponentEntry } from './blocks';
import { breakpointForWidth } from '../breakpoints';
import { isVisible } from '../resolveNode';
import type { DesignNode, GridSettings, Page } from '../types';
import type { DropMark } from './dropTarget';
import { Placeholder } from './Placeholder';
import { childStyle, containerStyle, isContainer, layoutAtWidth, PAGE_CONTENT_MAX, type DrawnLayout } from './pageLayout';
import type { PrototypeFields } from './prototypeFields';
import { usePreviewTheme } from './usePreviewTheme';
import './page-view.css';

type Editing = {
	selectedNodeId: string | null;
	drop: DropMark;
	onSelect: (nodeId: string) => void;
	onDragStart: (nodeId: string, e: React.DragEvent) => void;
	/** Drag the selected block's edge to change its width. Absent where its group decides the width. */
	onResizeStart?: (nodeId: string, e: React.MouseEvent) => void;
	/** The page's columns, and whether to draw them all the time. */
	grid: GridSettings;
	showGrid: boolean;
};

/** The columns, drawn behind the blocks. */
function GridLines({ columns, gap, padding, drop }: { columns: number; gap: number; padding?: string; drop?: DropMark }) {
	const spot = drop?.spot && !drop.spot.beside ? drop.spot : undefined;
	return (
		<div className="page-grid" aria-hidden="true" data-testid="grid-lines" style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`, gap, padding }}>
			{Array.from({ length: columns }, (_, i) => (
				<i key={i} />
			))}
			{spot && drop?.band ? (
				<b data-testid="drop-cell" style={{ gridColumn: `${spot.start ?? spot.from ?? 1} / span ${spot.span}`, top: drop.band.top, height: Math.max(drop.band.height, 24) }} />
			) : null}
		</div>
	);
}

type Shared = {
	/** Controls respond, as in the finished page. */
	live: boolean;
	page: Page;
	width: number;
	projectId?: string;
	editing?: Editing;
	/** Prototype: blocks that lead to another page. */
	links?: Map<string, string>;
	onFollow?: (nodeId: string) => void;
	/** Prototype: what has been filled in so far. */
	fields?: PrototypeFields;
};

/** One bad prop must not blank the whole canvas. */
class BlockBoundary extends Component<{ name: string; resetKey: unknown; children: ReactNode }, { failed: boolean }> {
	state = { failed: false };
	static getDerivedStateFromError() {
		return { failed: true };
	}
	componentDidUpdate(prev: { resetKey: unknown }) {
		if (this.state.failed && prev.resetKey !== this.props.resetKey) this.setState({ failed: false });
	}
	render() {
		return this.state.failed ? <p className="page-view__broken">{this.props.name} can’t be shown</p> : this.props.children;
	}
}

const LEGACY_VARIANTS: Record<string, string> = { danger: 'error' };

/** Saved values are starting points: in the prototype people can tick, pick and drag. */
const STARTING_PROPS: Record<string, Record<string, string>> = {
	checkbox: { checked: 'defaultChecked' },
	switch: { checked: 'defaultChecked' },
	slider: { value: 'defaultValue' },
	'radio-group': { value: 'defaultValue' },
	select: { value: 'defaultSelectedKey' },
};

/** The library fills these in with sample words; on a page, show only what was put there. */
const LEFT_BLANK: Record<string, Record<string, string>> = {
	'empty-state': { actionLabel: '' },
	'stat-card': { delta: '' },
};

/** Hand a field's value to the prototype, so it can be filled in and remembered. */
function bindField(node: DesignNode, all: Record<string, unknown>, fields: PrototypeFields) {
	const { id } = node;
	const value = fields.values[id];
	const set = (v: unknown) => fields.change(id, v);
	const popup = { isOpen: fields.open === id, onOpenChange: (open: boolean) => fields.setOpen(open ? id : null) };
	switch (node.instance!.definitionId) {
		case 'field':
		case 'input':
			return Object.assign(all, { value: value ?? all.value ?? '', onChange: set });
		case 'textarea':
			return Object.assign(all, { value: value ?? all.value ?? '', onChange: (e: React.ChangeEvent<HTMLTextAreaElement>) => set(e.target.value) });
		case 'checkbox':
			return Object.assign(all, { checked: value ?? all.defaultChecked ?? false, defaultChecked: undefined, onChange: (e: React.ChangeEvent<HTMLInputElement>) => set(e.target.checked) });
		case 'select':
			return Object.assign(all, { value: value ?? all.defaultSelectedKey ?? null, defaultSelectedKey: undefined, onSelectionChange: (key: unknown) => set(key), ...popup });
		case 'datepicker':
			return Object.assign(all, { value: value ?? null, onChange: set, ...popup });
		case 'calendar':
			return Object.assign(all, { value: value ?? null, onChange: set });
		case 'combobox':
			// Clearing the box reports the word "null".
			return Object.assign(all, { value: value ?? null, onChange: (key: string) => set(key === 'null' ? null : key) });
		case 'multiselect':
			return Object.assign(all, { value: value ?? [], onChange: set });
		case 'radio-group':
			return Object.assign(all, { value: value ?? all.defaultValue ?? '', defaultValue: undefined, onChange: set });
	}
}

/** The real @bareframe/react component for a block, with the props saved on it. */
function renderComponent(node: DesignNode, live: boolean, fields?: PrototypeFields): ReactNode {
	const { definitionId, variantKey, props = {} } = node.instance!;
	const entry = getComponentEntry(definitionId);
	if (!entry) return <p className="page-view__broken">{node.name}</p>;
	const variant = String(props.variant ?? variantKey);
	const all: Record<string, unknown> = { ...LEFT_BLANK[definitionId], ...props };
	const known = LEGACY_VARIANTS[variant] ?? variant;
	if (entry.variants.includes(known) && known !== 'default') all.variant = known;
	else delete all.variant;

	for (const [saved, starting] of Object.entries((live && STARTING_PROPS[definitionId]) || {})) {
		if (all[saved] === undefined) continue;
		all[starting] = all[saved];
		delete all[saved];
	}

	if (definitionId === 'datepicker') {
		if (all.time) all.granularity = 'minute';
		delete all.time;
	}
	if (fields) bindField(node, all, fields);

	if (definitionId === 'input') {
		// Older screens keep the field's name in `children`, or as a separate label.
		const { children, label, value, onChange, ...rest } = all;
		const placeholder = rest.placeholder ?? children;
		if (label) return <Bf.Field label={String(label)} value={value as string} onChange={onChange as (v: string) => void} />;
		return entry.render({ ...rest, ...(onChange ? { value, onChange } : {}), placeholder });
	}
	return entry.render(all);
}

export function describeNode(node: DesignNode): string {
	if (node.type === 'text') return node.content?.text || 'Empty text';
	if (node.type === 'image') return node.image?.alt || node.name;
	const p = node.instance?.props ?? {};
	const text = [p.children, p.title, p.label, p.placeholder].find((v) => typeof v === 'string' && v);
	return text ? `${node.name}: ${String(text)}` : node.name;
}

function PageNode({ id, parent, atRoot, shared }: { id: string; parent: DrawnLayout | null; atRoot: boolean; shared: Shared }) {
	const { page, width, editing, links, onFollow, projectId, live, fields } = shared;
	const node = page.nodes[id];
	if (!node || !isVisible(node, breakpointForWidth(width))) return null;

	const selected = editing?.selectedNodeId === id;
	const mark = editing?.drop;
	const beside = mark?.spot?.beside?.id === id ? mark.spot.beside.side : undefined;
	const drop = beside ?? (mark?.nodeId === id && mark.place !== 'grid' ? mark.place : undefined);
	const style = childStyle(node, parent, atRoot);
	const common = {
		'data-node-id': id,
		'data-selected': selected || undefined,
		'data-drop': drop,
		'data-drop-axis': drop ? mark?.axis : undefined,
	};
	const editable = editing && parent
		? {
				draggable: true,
				onDragStart: (e: React.DragEvent) => {
					e.stopPropagation();
					editing.onDragStart(id, e);
				},
			}
		: {};
	// The settings panel has the same control for the keyboard.
	const handle =
		selected && parent && editing?.onResizeStart ? (
			<span
				className="page-node__resize"
				data-testid="resize-block"
				aria-hidden="true"
				onClick={(e) => e.stopPropagation()}
				// Safari leaves out the pointer event for the first press after a drag and drop.
				onMouseDown={(e) => {
					e.stopPropagation();
					editing.onResizeStart!(id, e);
				}}
				onPointerDown={(e) => {
					e.stopPropagation();
					if (e.pointerType !== 'mouse') editing.onResizeStart!(id, e);
				}}
			/>
		) : null;

	if (isContainer(node)) {
		const layout = layoutAtWidth(node, page, width);
		const boxed = node.type === 'section';
		const columns = layout.mode === 'row' && !layout.from ? layout.columns : undefined;
		const picked = editing?.selectedNodeId;
		const guides = editing && (editing.showGrid || mark || picked === id || (picked && node.children.includes(picked)));
		return (
			<div
				{...common}
				{...editable}
				className={`page-node page-node--${boxed ? 'section' : 'group'}${columns ? ' page-node--grid' : ''}${editing ? ' is-editable' : ''}`}
				style={{ ...style, ...containerStyle(layout) }}
				onClick={
					editing
						? (e) => {
								e.stopPropagation();
								editing.onSelect(id);
							}
						: undefined
				}
			>
				{columns && guides ? (
					<GridLines columns={columns} gap={layout.gap} padding={layout.padding.map((p) => `${p}px`).join(' ')} drop={mark?.nodeId === id ? mark : undefined} />
				) : null}
				{!parent && editing && breakpointForWidth(width) !== 'base' && (editing.showGrid || mark) ? (
					<div className="page-grid-frame" style={{ inset: `0 ${layout.padding[1]}px 0 ${layout.padding[3]}px`, maxWidth: PAGE_CONTENT_MAX }}>
						<GridLines columns={editing.grid.columns} gap={editing.grid.gap} />
					</div>
				) : null}
				{node.children.map((child) => (
					<PageNode key={child} id={child} parent={layout} atRoot={!parent} shared={shared} />
				))}
				{editing && node.children.length === 0 && parent ? <span className="page-node__empty">Drop blocks here</span> : null}
				{handle}
			</div>
		);
	}

	let content: ReactNode = null;
	if (node.type === 'text') {
		const Tag = node.content?.textTag ?? 'p';
		content = <Tag>{node.content?.text || (editing ? 'Empty text' : '')}</Tag>;
	} else if (node.type === 'image') {
		content = projectId && node.image?.assetId ? (
			<img src={`/api/projects/${projectId}/assets/${node.image.assetId}`} alt={node.image.alt ?? ''} draggable={false} />
		) : (
			<Placeholder shape={node.image?.shape} alt={node.image?.alt} />
		);
	} else if (node.type === 'instance' && node.instance) {
		content = (
			<BlockBoundary name={node.name} resetKey={node.instance}>
				{renderComponent(node, live, fields)}
			</BlockBoundary>
		);
	}

	const kind = node.type === 'instance' ? node.instance?.definitionId : node.type;
	const className = `page-node page-node--leaf page-node--${kind}${parent && parent.mode !== 'row' ? ' is-stacked' : ''}${node.layout.widthMode === 'fill' ? ' is-wide' : ''}`;

	if (editing) {
		return (
			<div
				{...common}
				{...editable}
				className={`${className} is-editable`}
				style={style}
				role="button"
				tabIndex={0}
				aria-pressed={selected}
				aria-label={describeNode(node)}
				onClick={(e) => {
					e.stopPropagation();
					editing.onSelect(id);
				}}
				onKeyDown={(e) => {
					if (e.key !== 'Enter' && e.key !== ' ') return;
					e.preventDefault();
					editing.onSelect(id);
				}}
			>
				<div className="page-node__content" inert>
					{content}
				</div>
				{handle}
			</div>
		);
	}

	if (links?.has(id) && onFollow) {
		return (
			<div
				{...common}
				className={`${className} is-link`}
				style={style}
				data-proto-hotspot="true"
				onClickCapture={(e) => {
					e.preventDefault();
					e.stopPropagation();
					onFollow(id);
				}}
			>
				{content}
			</div>
		);
	}
	const filling = fields?.filling === id;
	return (
		<div {...common} {...fields?.clickToFill(node)} className={`${className}${filling ? ' is-filling' : ''}`} style={style}>
			{content}
		</div>
	);
}

type Props = Omit<Shared, 'editing' | 'live'> & {
	themeId: string;
	customTokens?: Record<string, string>;
	editing?: Editing;
	/** A picture of the page (map cards): nothing inside can be focused or clicked. */
	still?: boolean;
	minHeight?: number;
};

/** A page drawn with the real Bareframe components at a given width. */
export const PageView = memo(function PageView({ themeId, customTokens, still, minHeight, ...rest }: Props) {
	const shared: Shared = { ...rest, live: !still && !rest.editing };
	usePreviewTheme(themeId);
	const { page, width } = shared;
	const breakpoint = breakpointForWidth(width);
	return (
		<div
			className="page-view"
			data-bf-theme={themeId}
			data-narrow={breakpoint === 'base' || breakpoint === 'sm' ? 'true' : undefined}
			data-testid="page-view"
			inert={still}
			style={{ ...(customTokens as CSSProperties), width, minHeight }}
		>
			<PageNode id={page.rootNodeId} parent={null} atRoot={false} shared={shared} />
		</div>
	);
});
