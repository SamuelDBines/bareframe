import {
	designToNodes,
	screenKeyForPage,
	type DesignDevice,
	type DesignSpec,
	type Page,
} from '@bareframe/designer-core';
import { buildTemplateFallbackPage } from './templateFallbackPage';

let previewNodeSeq = 0;
function previewNodeId(prefix: string) {
	previewNodeSeq += 1;
	return `${prefix}-pv-${previewNodeSeq}`;
}

function pageHasAuthoredNodes(page: Page): boolean {
	const root = page.nodes[page.rootNodeId];
	return Boolean(root && root.children.length > 0);
}

/** Page nodes to render on the map or in prototype for the chosen device breakpoint. */
export function resolveMapPreviewPage(
	page: Page,
	device: DesignDevice,
	designs: Map<string, DesignSpec>,
	productDescription: string,
	outgoingActions: string[],
): Page {
	const key = screenKeyForPage(page);
	const spec = designs.get(`${key}:${device}`);
	if (spec?.states?.default) {
		return designToNodes({ ...page, nodes: { ...page.nodes } }, spec.states.default, previewNodeId);
	}
	if (pageHasAuthoredNodes(page)) {
		return page;
	}
	const fallback = buildTemplateFallbackPage(page, device, productDescription, outgoingActions);
	if (fallback) return fallback;
	return page;
}

/** A screen counts as designed once it has its own content or a design for this device, not a template preview. */
export function hasScreenDesign(page: Page, device: DesignDevice, designs: Map<string, DesignSpec>): boolean {
	return pageHasAuthoredNodes(page) || Boolean(designs.get(`${screenKeyForPage(page)}:${device}`)?.states?.default);
}
