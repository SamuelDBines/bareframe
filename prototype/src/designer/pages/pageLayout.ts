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
	// Rows of buttons and badges wrap; rows of columns, cards and fields need the full width.
	return node.children.filter((id) => page.nodes[id]?.layout.widthMode === 'fill').length > 1;
}

/** The layout used at a page width, after breakpoint overrides and phone stacking. */
export function layoutAtWidth(node: DesignNode, page: Page, width: number): LayoutModel {
	const breakpoint = breakpointForWidth(width);
	const layout = resolveLayout(node, breakpoint);
	const narrow = breakpoint === 'base' || breakpoint === 'sm';
	if (narrow && node.type === 'row' && layout.mode === 'row' && stacksOnPhone(node, page)) {
		return { ...layout, mode: 'column', align: 'stretch' };
	}
	return layout;
}

const FLEX: Record<string, string> = { start: 'flex-start', end: 'flex-end' };

export function containerStyle(layout: LayoutModel): CSSProperties {
	const row = layout.mode === 'row';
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
export function childStyle(node: DesignNode, parent: LayoutModel | null, atRoot: boolean): CSSProperties {
	const { layout } = node;
	const fill = layout.widthMode === 'fill';
	const style: CSSProperties = { minWidth: 0 };
	if (!parent) return style;
	if (parent.mode === 'row') {
		style.flex = fill ? '1 1 0' : '0 1 auto';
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
	const max = layout.maxWidth ?? (atRoot && node.type !== 'image' ? PAGE_CONTENT_MAX : undefined);
	if (max) {
		style.maxWidth = max;
		if (fill || node.type === 'text') {
			style.width = '100%';
			style.marginInline = 'auto';
		}
	}
	return style;
}
