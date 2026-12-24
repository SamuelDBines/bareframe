import { Component, memo, type CSSProperties, type ReactNode } from 'react';
import * as Bf from '@bareframe/react';
import { getComponentEntry } from './blocks';
import { breakpointForWidth } from '../breakpoints';
import { isVisible } from '../resolveNode';
import type { DesignNode, LayoutModel, Page } from '../types';
import { childStyle, containerStyle, isContainer, layoutAtWidth } from './pageLayout';
import { usePreviewTheme } from './usePreviewTheme';
import './page-view.css';

export type DropMark = { nodeId: string; place: 'before' | 'after' | 'inside'; axis: 'x' | 'y' } | null;

type Editing = {
	selectedNodeId: string | null;
	drop: DropMark;
	onSelect: (nodeId: string) => void;
	onDragStart: (nodeId: string, e: React.DragEvent) => void;
};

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

/** The real @bareframe/react component for a block, with the props saved on it. */
function renderComponent(node: DesignNode, live: boolean): ReactNode {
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

	if (definitionId === 'input') {
		// Older screens keep the field's name in `children`, or as a separate label.
		const { children, label, ...rest } = all;
		const placeholder = rest.placeholder ?? children;
		if (label) return <Bf.Field label={String(label)} />;
		return entry.render({ ...rest, placeholder });
	}
	return entry.render(all);
}

export function describeNode(node: DesignNode): string {
	if (node.type === 'text') return node.content?.text || 'Empty text';
	const p = node.instance?.props ?? {};
	const text = [p.children, p.title, p.label, p.placeholder].find((v) => typeof v === 'string' && v);
	return text ? `${node.name}: ${String(text)}` : node.name;
}

function PageNode({ id, parent, atRoot, shared }: { id: string; parent: LayoutModel | null; atRoot: boolean; shared: Shared }) {
	const { page, width, editing, links, onFollow, projectId, live } = shared;
	const node = page.nodes[id];
	if (!node || !isVisible(node, breakpointForWidth(width))) return null;

	const selected = editing?.selectedNodeId === id;
	const drop = editing?.drop?.nodeId === id ? editing.drop.place : undefined;
	const style = childStyle(node, parent, atRoot);
	const common = {
		'data-node-id': id,
		'data-selected': selected || undefined,
		'data-drop': drop,
		'data-drop-axis': drop ? editing?.drop?.axis : undefined,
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

	if (isContainer(node)) {
		const layout = layoutAtWidth(node, page, width);
		const boxed = node.type === 'section';
		return (
			<div
				{...common}
				{...editable}
				className={`page-node page-node--${boxed ? 'section' : 'group'}${editing ? ' is-editable' : ''}`}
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
				{node.children.map((child) => (
					<PageNode key={child} id={child} parent={layout} atRoot={!parent} shared={shared} />
				))}
				{editing && node.children.length === 0 && parent ? <span className="page-node__empty">Drop blocks here</span> : null}
			</div>
		);
	}

	let content: ReactNode = null;
	if (node.type === 'text') {
		const Tag = node.content?.textTag ?? 'p';
		content = <Tag>{node.content?.text || (editing ? 'Empty text' : '')}</Tag>;
	} else if (node.type === 'image' && node.image) {
		content = projectId ? (
			<img src={`/api/projects/${projectId}/assets/${node.image.assetId}`} alt={node.image.alt ?? ''} draggable={false} />
		) : (
			<div className="page-view__image" role="img" aria-label={node.image.alt ?? 'Image'} />
		);
	} else if (node.type === 'instance' && node.instance) {
		content = (
			<BlockBoundary name={node.name} resetKey={node.instance}>
				{renderComponent(node, live)}
			</BlockBoundary>
		);
	}

	const kind = node.type === 'instance' ? node.instance?.definitionId : node.type;
	const className = `page-node page-node--leaf page-node--${kind}${parent && parent.mode !== 'row' ? ' is-stacked' : ''}`;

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
	return (
		<div {...common} className={className} style={style}>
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
