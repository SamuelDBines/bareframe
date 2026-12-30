import { breakpointsUpTo } from './breakpoints';
import type { BreakpointId, DesignNode, LayoutModel } from './types';

export function resolveLayout(node: DesignNode, frameBreakpoint: BreakpointId): LayoutModel {
	let layout = { ...node.layout };
	for (const bp of breakpointsUpTo(frameBreakpoint)) {
		const o = node.overrides?.[bp]?.layout;
		if (o) layout = { ...layout, ...o };
	}
	return layout;
}

/** Set at one size, it holds for wider ones until they say otherwise, like every other override. */
export function isVisible(node: DesignNode, frameBreakpoint: BreakpointId): boolean {
	let visible = true;
	for (const bp of breakpointsUpTo(frameBreakpoint)) visible = node.visibility?.[bp] ?? visible;
	return visible;
}

export function resolveVariant(
	node: DesignNode,
	trialSwaps: { nodeId: string; variantKey: string }[],
): string {
	const swap = trialSwaps.find((s) => s.nodeId === node.id);
	return swap?.variantKey ?? node.instance?.variantKey ?? 'primary';
}
