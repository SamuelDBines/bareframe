import type { CSSProperties } from 'react';
import { breakpointForWidth } from '../breakpoints';
import { resolveLayout } from '../resolveNode';
import type { DesignNode, LayoutModel, Page } from '../types';

const CONTAINERS = new Set<DesignNode['type']>(['frame-root', 'stack', 'row', 'column', 'section']);

export function isContainer(node: DesignNode): boolean {
	return CONTAINERS.has(node.type);
}

/** Whether a row stacks into one column on phones: its own setting, or a guess from what is in it. */
export function stacksOnPhone(node: DesignNode, page: Page): boolean {
	const own = node.overrides?.base?.layout?.mode;
	if (own) return own !== 'row';
	if (node.layout.columns) return true;
	// Rows of buttons and badges wrap; rows of columns, cards and fields need the full width.
	return node.children.filter((id) => page.nodes[id]?.layout.widthMode === 'fill').length > 1;
}

/** On phones a grid that doesn't stack has two columns; `from` is how many it had. */
export type DrawnLayout = LayoutModel & { from?: number };

/** The layout used at a page width, after breakpoint overrides and phone stacking. */
export function layoutAtWidth(node: DesignNode, page: Page, width: number): DrawnLayout {
	const breakpoint = breakpointForWidth(width);
	const layout = resolveLayout(node, breakpoint);
	const narrow = breakpoint === 'base' || breakpoint === 'sm';
	if (narrow && node.type === 'row' && layout.mode === 'row' && stacksOnPhone(node, page)) {
		return { ...layout, mode: 'column', align: 'stretch' };
	}
	if (narrow && layout.mode === 'row' && layout.columns && layout.columns > 2) return { ...layout, columns: 2, from: layout.columns };
	return layout;
}

const FLEX: Record<string, string> = { start: 'flex-start', end: 'flex-end' };

export function containerStyle(layout: LayoutModel): CSSProperties {
	const row = layout.mode === 'row';
	if (row && layout.columns) {
		return {
			display: 'grid',
			gridTemplateColumns: `repeat(${layout.columns}, minmax(0, 1fr))`,
			gap: layout.gap,
			padding: layout.padding.map((p) => `${p}px`).join(' '),
			alignItems: layout.align,
		};
	}
	return {
		display: 'flex',
		flexDirection: row ? 'row' : 'column',
		flexWrap: row ? 'wrap' : undefined,
		gap: layout.gap,
		padding: layout.padding.map((p) => `${p}px`).join(' '),
		alignItems: FLEX[layout.align] ?? layout.align,
		justifyContent: FLEX[layout.justify] ?? layout.justify,
	};
}

/** Page content stops growing here on wide screens, like most real sites. */
export const PAGE_CONTENT_MAX = 1120;

/** How a block sits in its parent: columns share a row evenly, everything else hugs or fills. */
export function childStyle(node: DesignNode, parent: DrawnLayout | null, atRoot: boolean): CSSProperties {
	const { layout } = node;
	const fill = layout.widthMode === 'fill';
	const style: CSSProperties = { minWidth: 0 };
	if (!parent) return style;
	if (parent.mode === 'row' && parent.columns) {
		const span = Math.min(layout.span ?? parent.columns, parent.from ?? parent.columns);
		if (parent.from) style.gridColumn = `span ${span > parent.from / 2 ? 2 : 1}`;
		else style.gridColumn = `${layout.start ?? 'auto'} / span ${span}`;
		// Buttons and badges keep their size; everything else fills its columns.
		if (!fill && node.type === 'instance') Object.assign(style, { justifySelf: 'start', alignSelf: parent.align === 'stretch' ? 'start' : undefined });
		if (layout.maxWidth) style.maxWidth = layout.maxWidth;
		return style;
	}
	if (parent.mode === 'row') {
		// A row of links in a spread-out or centred row keeps its size, or there would be nothing to spread.
		const keepsSize = node.type === 'row' && !layout.columns && parent.justify !== 'start';
		style.flex = fill && !keepsSize ? '1 1 0' : '0 1 auto';
		if (layout.maxWidth) style.maxWidth = layout.maxWidth;
		return style;
	}
	if (fill || node.type === 'text') {
		if (parent.align === 'stretch') style.width = '100%';
	} else if (parent.align === 'stretch') {
		style.alignSelf = 'flex-start';
		// Small blocks keep to the same left edge as the full-width ones.
		if (atRoot && !layout.maxWidth) style.marginInline = `max(0px, (100% - ${PAGE_CONTENT_MAX}px) / 2)`;
	}
	const max = layout.maxWidth ?? (atRoot && !(node.type === 'image' && node.image?.assetId) ? PAGE_CONTENT_MAX : undefined);
	if (max) {
		style.maxWidth = max;
		if (fill || node.type === 'text') {
			style.width = '100%';
			style.marginInline = 'auto';
		}
	}
	return style;
}
