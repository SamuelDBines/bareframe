import { describe, expect, it } from 'vitest';
import { findPage } from '@bareframe/designer-core';
import { routeConnectors } from '../flowmap/flowMapLayout';
import type { Frame } from '../types';
import { EXAMPLES } from './examples';

describe('example journeys', () => {
	it.each(EXAMPLES)('$slug: every page can be reached and every link has its button', ({ load }) => {
		const { document, notes, findings, links, pages, map } = load();
		const { frames, connectors, prototypeEntryFrameId } = document.project;
		// A note means a page, link or button in the example didn't match.
		expect(notes).toEqual([]);
		expect(frames).toHaveLength(pages.length);
		expect(connectors).toHaveLength(links.length);
		expect(map.flat().filter(Boolean).sort()).toEqual(pages.map((page) => page.name).sort());
		for (const [i, link] of links.entries()) {
			if (link.button) expect(connectors[i]!.fromNodeId, `${link.from}: ${link.button}`).toBeTruthy();
			else expect(connectors[i]!.label).toBeTruthy();
		}

		expect(new Set(frames.map((f) => `${f.x},${f.y}`)).size).toBe(frames.length);

		const reached = new Set([prototypeEntryFrameId!]);
		for (const id of reached) for (const c of connectors) if (c.fromFrameId === id) reached.add(c.toFrameId);
		expect(reached.size).toBe(frames.length);

		expect(findings.length).toBeGreaterThanOrEqual(2);
		expect(findings.every((f) => f.frameId)).toBe(true);
		expect(findPage(pages, pages[0]!.name)).toBe(pages[0]);
	});

	it('shows a range of themes, and journeys that branch', () => {
		expect(new Set(EXAMPLES.map((e) => e.load().document.project.defaultThemeId)).size).toBe(EXAMPLES.length);
		const branching = EXAMPLES.filter((e) => {
			const from = e.load().links.map((l) => l.from);
			return new Set(from).size < from.length;
		});
		expect(branching.length).toBeGreaterThanOrEqual(5);
		const { frames, connectors } = EXAMPLES.find((e) => e.slug === 'commerce-booking')!.load().document.project;
		expect(routeConnectors(frames as Frame[], connectors).some((r) => r.kind === 'back')).toBe(true);
	});
});
