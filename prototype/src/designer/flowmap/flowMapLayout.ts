import {
	FLOW_CARD_GAP_X,
	FLOW_CARD_GAP_Y,
	FLOW_CARD_HEIGHT,
	FLOW_CARD_WIDTH,
	FLOW_LABEL_HEIGHT,
	FLOW_ORIGIN_X,
	FLOW_ORIGIN_Y,
	FLOW_THUMB_HEIGHT,
	layeredFlowLayout as layeredLayout,
	linkText,
	type DesignDevice,
} from '@bareframe/designer-core';
import type { DesignerProject, LinkRule } from '../types';

/** Card sizes and the layered layout are shared with the API, which lays out generated flows. */
export {
	FLOW_CARD_GAP_X,
	FLOW_CARD_GAP_Y,
	FLOW_CARD_HEIGHT,
	FLOW_CARD_WIDTH,
	FLOW_LABEL_HEIGHT,
	FLOW_THUMB_HEIGHT,
	layeredLayout,
};

export type FlowCardSize = { w: number; thumbH: number; h: number };

const cardSize = (w: number, thumbH: number): FlowCardSize => ({ w, thumbH, h: thumbH + FLOW_LABEL_HEIGHT });

/**
 * Card shape for the chosen preview device: phones are tall, desktops wide. Positions are stored
 * for phone cards; the map spreads them out (or in) so bigger cards keep the same gaps.
 */
export const FLOW_CARD_SIZES: Record<DesignDevice, FlowCardSize> = {
	phone: cardSize(FLOW_CARD_WIDTH, FLOW_THUMB_HEIGHT),
	tablet: cardSize(360, 456),
	desktop: cardSize(520, 324),
};

const PHONE_CARD = FLOW_CARD_SIZES.phone;

function spread(size: FlowCardSize) {
	return {
		x: (size.w + FLOW_CARD_GAP_X) / (PHONE_CARD.w + FLOW_CARD_GAP_X),
		y: (size.h + FLOW_CARD_GAP_Y) / (PHONE_CARD.h + FLOW_CARD_GAP_Y),
	};
}

/** Where a stored (phone-sized) position sits on a map showing cards of `size`. */
export function toDisplayPosition(p: { x: number; y: number }, size: FlowCardSize): { x: number; y: number } {
	const k = spread(size);
	return { x: FLOW_ORIGIN_X + (p.x - FLOW_ORIGIN_X) * k.x, y: FLOW_ORIGIN_Y + (p.y - FLOW_ORIGIN_Y) * k.y };
}

/** The stored position for a point on a map showing cards of `size` (e.g. after a drag). */
export function fromDisplayPosition(p: { x: number; y: number }, size: FlowCardSize): { x: number; y: number } {
	const k = spread(size);
	return { x: FLOW_ORIGIN_X + (p.x - FLOW_ORIGIN_X) / k.x, y: FLOW_ORIGIN_Y + (p.y - FLOW_ORIGIN_Y) / k.y };
}

export function displayFrames<T extends { x: number; y: number }>(frames: T[], size: FlowCardSize): T[] {
	if (size === PHONE_CARD) return frames;
	return frames.map((f) => ({ ...f, ...toDisplayPosition(f, size) }));
}

/** The nearest clear spot at or to the right of `p`, so a dropped card never covers another. */
export function clearSpot(
	p: { x: number; y: number },
	others: { x: number; y: number }[],
	size: FlowCardSize,
): { x: number; y: number } {
	let x = p.x;
	for (const o of [...others].sort((a, b) => a.x - b.x)) {
		const overlaps = x < o.x + size.w && o.x < x + size.w && p.y < o.y + size.h && o.y < p.y + size.h;
		if (overlaps) x = o.x + size.w + FLOW_CARD_GAP_X;
	}
	return { x, y: p.y };
}

/** Port spacing when several connectors leave or enter the same side of a card. */
const PORT_SPACING = 34;
/** Vertical distance between parallel long-edge channels. */
const CHANNEL_SPACING = 22;
const LABEL_H = 30;

export function cardPosition(frame: { x: number; y: number }) {
	return { left: frame.x, top: frame.y };
}

export function layoutFlowMapRow(
	frames: { x: number; y: number }[],
	startX = 96,
	startY = 88,
): void {
	let x = startX;
	for (const f of frames) {
		f.x = x;
		f.y = startY;
		x += FLOW_CARD_WIDTH + FLOW_CARD_GAP_X;
	}
}

export function autoLayoutFlowMap(project: DesignerProject): { frameId: string; x: number; y: number }[] {
	const frames = project.frames.filter((f) => !f.ghost);
	const ordered = [...frames].sort((a, b) => a.x - b.x || a.y - b.y);
	const positions = layeredLayout(
		ordered.map((f) => f.id),
		project.connectors,
	);
	return ordered.map((f) => ({ frameId: f.id, ...positions.get(f.id)! }));
}

export function boundsForFlowMapFrames(
	frames: { x: number; y: number }[],
	size: FlowCardSize = PHONE_CARD,
): { x: number; y: number; w: number; h: number } | null {
	if (frames.length === 0) return null;
	const xs = frames.map((f) => f.x);
	const ys = frames.map((f) => f.y);
	const minX = Math.min(...xs);
	const minY = Math.min(...ys);
	const maxX = Math.max(...xs.map((x) => x + size.w));
	const maxY = Math.max(...ys.map((y) => y + size.h));
	return { x: minX - 64, y: minY - 64, w: maxX - minX + 128, h: maxY - minY + 128 };
}

export function connectorPath(
	from: { x: number; y: number },
	to: { x: number; y: number },
): string {
	const x1 = from.x + FLOW_CARD_WIDTH;
	const y1 = from.y + FLOW_THUMB_HEIGHT / 2;
	const x2 = to.x;
	const y2 = to.y + FLOW_THUMB_HEIGHT / 2;
	const dx = Math.max(48, (x2 - x1) * 0.45);
	const c1x = x1 + dx;
	const c2x = x2 - dx;
	return `M ${x1} ${y1} C ${c1x} ${y1}, ${c2x} ${y2}, ${x2} ${y2}`;
}

export function connectorMidpoint(
	from: { x: number; y: number },
	to: { x: number; y: number },
): { x: number; y: number } {
	const x1 = from.x + FLOW_CARD_WIDTH;
	const y1 = from.y + FLOW_THUMB_HEIGHT / 2;
	const x2 = to.x;
	const y2 = to.y + FLOW_THUMB_HEIGHT / 2;
	return { x: (x1 + x2) / 2, y: (y1 + y2) / 2 - 6 };
}

export type RoutedConnector = {
	id: string;
	d: string;
	label: { x: number; y: number; w: number; text: string };
	kind: 'forward' | 'long' | 'back' | 'down';
};

type Box = { x: number; y: number; w: number; h: number };

const overlaps = (a: Box, b: Box, pad = 6) =>
	a.x < b.x + b.w + pad && a.x + a.w + pad > b.x && a.y < b.y + b.h + pad && a.y + a.h + pad > b.y;

export function labelWidth(text: string) {
	return Math.min(220, Math.max(84, text.length * 7.4 + 30));
}

function fitLabel(full: string, maxW: number): { w: number; text: string } {
	let text = truncateLabel(full);
	if (labelWidth(text) <= maxW) return { w: labelWidth(text), text };
	const chars = Math.max(4, Math.floor((maxW - 30) / 7.4) - 1);
	text = `${full.slice(0, chars).trimEnd()}…`;
	return { w: Math.min(labelWidth(text), Math.max(84, maxW)), text };
}

export function truncateLabel(text: string) {
	return text.length > 28 ? `${text.slice(0, 26)}…` : text;
}

/**
 * Route every connector so lines and labels don't sit on top of each other:
 * - ports are spread along a card's side when several connectors share it;
 * - connectors that would pass behind other cards run in a channel above the map;
 * - back edges loop underneath;
 * - labels are nudged until they clear other labels and cards.
 */
export function routeConnectors(
	frames: { id: string; x: number; y: number }[],
	connectors: { id: string; fromFrameId: string; toFrameId: string; label?: string; trigger?: string; when?: LinkRule }[],
	size: FlowCardSize = PHONE_CARD,
): RoutedConnector[] {
	const byId = new Map(frames.map((f) => [f.id, f]));
	const valid = connectors.filter(
		(c) => byId.has(c.fromFrameId) && byId.has(c.toFrameId) && c.fromFrameId !== c.toFrameId,
	);
	const cards: Box[] = frames.map((f) => ({ x: f.x, y: f.y, w: size.w, h: size.h }));
	const minY = Math.min(...frames.map((f) => f.y));
	const maxY = Math.max(...frames.map((f) => f.y + size.h));

	const blocked = (x1: number, x2: number, yA: number, yB: number, skip: Set<string>) =>
		frames.some((f) => {
			if (skip.has(f.id)) return false;
			const lo = Math.min(yA, yB) - 20;
			const hi = Math.max(yA, yB) + 20;
			return f.x + size.w > x1 && f.x < x2 && f.y < hi && f.y + size.thumbH > lo;
		});

	const kinds = new Map<string, RoutedConnector['kind']>();
	for (const c of valid) {
		const a = byId.get(c.fromFrameId)!;
		const b = byId.get(c.toFrameId)!;
		if (Math.abs(b.x - a.x) < size.w / 2 && b.y > a.y + size.h) kinds.set(c.id, 'down');
		else if (b.x <= a.x + size.w / 2) kinds.set(c.id, 'back');
		else {
			const y1 = a.y + size.thumbH / 2;
			const y2 = b.y + size.thumbH / 2;
			const skip = new Set([a.id, b.id]);
			kinds.set(c.id, blocked(a.x + size.w, b.x, y1, y2, skip) ? 'long' : 'forward');
		}
	}

	// Spread ports: outgoing on the right side, incoming on the left, sorted by the other end's y.
	const portY = new Map<string, { out: number; in: number }>();
	const spread = (frameId: string, list: typeof valid, side: 'out' | 'in') => {
		const f = byId.get(frameId)!;
		const sorted = [...list].sort((p, q) => {
			const op = byId.get(side === 'out' ? p.toFrameId : p.fromFrameId)!;
			const oq = byId.get(side === 'out' ? q.toFrameId : q.fromFrameId)!;
			return op.y - oq.y || op.x - oq.x;
		});
		const mid = f.y + size.thumbH / 2;
		sorted.forEach((c, i) => {
			const y = mid + (i - (sorted.length - 1) / 2) * PORT_SPACING;
			const cur = portY.get(c.id) ?? { out: mid, in: mid };
			cur[side] = y;
			portY.set(c.id, cur);
		});
	};
	for (const f of frames) {
		const sideways = (c: (typeof valid)[number]) => kinds.get(c.id) === 'forward' || kinds.get(c.id) === 'long';
		spread(f.id, valid.filter((c) => c.fromFrameId === f.id && sideways(c)), 'out');
		spread(f.id, valid.filter((c) => c.toFrameId === f.id && sideways(c)), 'in');
	}

	let longIndex = 0;
	let backIndex = 0;
	const routed: RoutedConnector[] = valid.map((c) => {
		const a = byId.get(c.fromFrameId)!;
		const b = byId.get(c.toFrameId)!;
		const kind = kinds.get(c.id)!;
		const text = truncateLabel(linkText(c));
		const w = labelWidth(text);
		if (kind === 'down') {
			// Same column, straight down: bottom edge to top edge, label in the gap.
			const sx = a.x + size.w / 2;
			const tx = b.x + size.w / 2;
			const sy = a.y + size.h;
			const ty = b.y;
			const midY = (sy + ty) / 2;
			const d = `M ${sx} ${sy} C ${sx} ${midY}, ${tx} ${midY}, ${tx} ${ty - 4}`;
			return { id: c.id, d, kind, label: { x: (sx + tx) / 2, y: midY, w, text } };
		}
		if (kind === 'back') {
			const sx = a.x + size.w / 2;
			const tx = b.x + size.w / 2;
			const sy = a.y + size.h;
			const ty = b.y + size.h;
			const lane = maxY + 56 + backIndex++ * CHANNEL_SPACING * 2;
			const d = `M ${sx} ${sy} C ${sx} ${lane}, ${tx} ${lane}, ${tx} ${ty + 4}`;
			return { id: c.id, d, kind, label: { x: (sx + tx) / 2, y: lane - 8, w, text } };
		}
		const p = portY.get(c.id)!;
		const x1 = a.x + size.w;
		const x2 = b.x;
		if (kind === 'long') {
			const ch = minY - 56 - longIndex++ * CHANNEL_SPACING;
			const r = Math.min(80, (x2 - x1) / 4);
			const d = `M ${x1} ${p.out} C ${x1 + r} ${p.out}, ${x1 + r} ${ch}, ${x1 + r * 2} ${ch} L ${x2 - r * 2} ${ch} C ${x2 - r} ${ch}, ${x2 - r} ${p.in}, ${x2} ${p.in}`;
			return { id: c.id, d, kind, label: { x: (x1 + x2) / 2, y: ch, w, text } };
		}
		const dx = Math.max(48, (x2 - x1) * 0.5);
		const d = `M ${x1} ${p.out} C ${x1 + dx} ${p.out}, ${x2 - dx} ${p.in}, ${x2} ${p.in}`;
		// Keep the label inside the gap between the two cards so it stays on its line.
		const fit = fitLabel(linkText(c), x2 - x1 - 16);
		return { id: c.id, d, kind, label: { x: (x1 + x2) / 2, y: (p.out + p.in) / 2, ...fit } };
	});

	// Nudge labels apart (and off cards), alternate down/up until clear.
	const placed: Box[] = [];
	for (const r of [...routed].sort((p, q) => p.label.y - q.label.y)) {
		const base = r.label.y;
		for (let i = 0; i < 24; i++) {
			const step = Math.ceil(i / 2) * (LABEL_H + 4) * (i % 2 === 1 ? 1 : -1);
			const box = { x: r.label.x - r.label.w / 2, y: base + step - LABEL_H / 2, w: r.label.w, h: LABEL_H };
			if (!placed.some((p) => overlaps(p, box)) && !cards.some((cBox) => overlaps(cBox, box, 2))) {
				r.label.y = base + step;
				break;
			}
		}
		placed.push({ x: r.label.x - r.label.w / 2, y: r.label.y - LABEL_H / 2, w: r.label.w, h: LABEL_H });
	}
	return routed;
}

export const FLOW_LABEL_BOX_HEIGHT = LABEL_H;
