import { z } from 'zod';
import { listPageButtons } from './connectorLinks.js';
import { deviceDimensions, getDevicePreset } from './devicePresets.js';
import { FLOW_CARD_GAP_Y, layeredFlowLayout } from './flowLayout.js';
import { blockSchema, buildPage, DEFAULT_GRID, MAX_COLUMNS, PAGE_THEMES, pageToBlocks, type BlockTree } from './pageBlocks.js';
import { questionKey, SAMPLE_FIELDS } from './prototype.js';
import type { GridSettings, LinkRule, Page, ProjectDocument, SampleDetails } from './types.js';

/** Several pages and the links between them, written in one go. */

const linkEnds = { from: z.string(), to: z.string() };

const ruleSchema = z.object({ question: z.string().trim().min(1).max(80), answer: z.string().trim().min(1).max(40) }).strict();
const sampleKeys = Object.keys(SAMPLE_FIELDS) as (keyof SampleDetails)[];
const sampleSchema = z.object(Object.fromEntries(sampleKeys.map((k) => [k, z.string().max(120).optional()])) as Record<keyof SampleDetails, z.ZodOptional<z.ZodString>>).strict();

export const journeySchema = z
	.object({
		pages: z
			.array(z.object({ id: z.string().optional(), name: z.string().trim().min(1).max(80), blocks: z.array(blockSchema).max(60) }).strict())
			.max(40)
			.default([]),
		links: z.array(z.object({ ...linkEnds, button: z.string().optional(), label: z.string().max(80).optional(), when: ruleSchema.optional() }).strict()).max(200).default([]),
		removeLinks: z.array(z.object(linkEnds).strict()).max(200).default([]),
		start: z.string().optional(),
		theme: z.enum(PAGE_THEMES).optional(),
		sample: sampleSchema.optional(),
		grid: z.object({ columns: z.number().int().min(1).max(MAX_COLUMNS), gap: z.number().min(0).max(80).default(DEFAULT_GRID.gap) }).strict().optional(),
	})
	.strict();

export type JourneyInput = z.input<typeof journeySchema>;

export type JourneyOutput = {
	pages: { id: string; name: string; blocks: BlockTree[]; onJourney: boolean }[];
	links: { from: string; to: string; button?: string; label?: string; when?: LinkRule }[];
	start?: string;
	theme: string;
	grid: GridSettings;
	sample?: SampleDetails;
};

export class JourneyError extends Error {}

const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/** A page by its id, or by its name in any case. */
export function findPage(pages: Page[], ref: string): Page | undefined {
	return pages.find((p) => p.id === ref) ?? pages.find((p) => same(p.name, ref));
}

const sameRule = (a?: LinkRule, b?: LinkRule) => (a && b ? questionKey(a.question) === questionKey(b.question) && same(a.answer, b.answer) : !a && !b);

const isBlank = (page: Page) => (page.nodes[page.rootNodeId]?.children.length ?? 0) === 0;

/**
 * Pages named here are created, or have their content replaced; every other page is left alone.
 * New links are added to the ones already there.
 */
export function applyJourney(
	document: ProjectDocument,
	input: JourneyInput,
	newId: (prefix: string) => string,
): { document: ProjectDocument; notes: string[] } {
	const spec = journeySchema.parse(input);
	const doc = structuredClone(document);
	const { project } = doc;
	const notes: string[] = [];
	if (spec.grid) project.grid = spec.grid;
	if (spec.sample) project.sample = { ...project.sample, ...spec.sample };

	// A new project's empty first page makes way for the real ones.
	const placeholder = project.pages.length === 1 && project.frames.length === 0 && isBlank(project.pages[0]!) ? project.pages[0]!.id : null;

	const touched = new Set<string>();
	for (const p of spec.pages) {
		if (p.id && !project.pages.some((x) => x.id === p.id)) throw new JourneyError(`There is no page with id "${p.id}". Leave id out to add a new page.`);
		const existing = findPage(project.pages, p.id ?? p.name);
		if (existing && touched.has(existing.id)) throw new JourneyError(`Two pages are called "${p.name}". Give each page its own name.`);
		const { rootId, nodes } = buildPage(p.blocks, () => newId('node'), undefined, project.grid);
		const id = existing?.id ?? newId('page');
		const page: Page = { ...existing, id, name: p.name, routePath: existing?.routePath ?? `/${id.slice(-6)}`, rootNodeId: rootId, nodes, handEdited: true };
		if (existing) project.pages[project.pages.indexOf(existing)] = page;
		else project.pages.push(page);
		for (const f of project.frames) if (f.pageId === id) f.name = p.name;
		touched.add(id);
	}
	if (placeholder && touched.size && !touched.has(placeholder)) project.pages = project.pages.filter((p) => p.id !== placeholder);

	const need = (ref: string) => {
		const page = findPage(project.pages, ref);
		if (!page) throw new JourneyError(`There is no page called "${ref}". Pages: ${project.pages.map((p) => p.name).join(', ')}`);
		return page;
	};

	// Put every page mentioned on the journey.
	const firstLayout = !project.frames.some((f) => !f.ghost);
	const dim = deviceDimensions(getDevicePreset('mobile')!);
	const added: string[] = [];
	const frameOf = (page: Page) => {
		const found = project.frames.find((f) => f.pageId === page.id && !f.ghost);
		if (found) return found;
		const frame = { id: newId('frame'), name: page.name, pageId: page.id, x: 0, y: 0, ...dim, devicePresetId: 'mobile', heightMode: 'fixed' as const };
		project.frames.push(frame);
		added.push(frame.id);
		return frame;
	};
	const bottom = Math.max(...project.frames.map((f) => f.y));
	for (const id of touched) frameOf(project.pages.find((p) => p.id === id)!);

	for (const l of spec.removeLinks) {
		const from = frameOf(need(l.from)).id;
		const to = frameOf(need(l.to)).id;
		project.connectors = project.connectors.filter((c) => c.fromFrameId !== from || c.toFrameId !== to);
	}
	const written = new Set<string>();
	for (const l of spec.links) {
		const from = need(l.from);
		const to = need(l.to);
		if (from.id === to.id) throw new JourneyError(`"${from.name}" can't link to itself.`);
		const ends = { fromFrameId: frameOf(from).id, toFrameId: frameOf(to).id };
		const label = l.label ?? l.button;
		const button = l.button ? listPageButtons(from).find((b) => same(b.label, l.button!)) : undefined;
		if (l.button && !button) notes.push(`"${from.name}" has no button called "${l.button}", so the link to "${to.name}" isn't tied to one.`);
		// The same link written again is updated; two that differ only by their rule are both kept.
		const alike = project.connectors.filter((c) => c.fromFrameId === ends.fromFrameId && c.toFrameId === ends.toFrameId && (c.label ?? '') === (label ?? ''));
		const link = alike.find((c) => sameRule(c.when, l.when)) ?? alike.find((c) => !written.has(c.id)) ?? { id: newId('conn'), ...ends, label, trigger: 'click' };
		if (!alike.includes(link)) project.connectors.push(link);
		link.fromNodeId = button?.nodeId;
		if (l.when) link.when = l.when;
		else delete link.when;
		written.add(link.id);
	}

	// Replaced pages have new blocks: tie their older links back to the button with the same words.
	const frameById = new Map(project.frames.map((f) => [f.id, f]));
	for (const c of project.connectors) {
		const page = project.pages.find((p) => p.id === frameById.get(c.fromFrameId)?.pageId);
		if (!page || !touched.has(page.id) || (c.fromNodeId && page.nodes[c.fromNodeId])) continue;
		c.fromNodeId = c.label ? listPageButtons(page).find((b) => same(b.label, c.label!))?.nodeId : undefined;
	}

	const startY = firstLayout ? undefined : bottom + dim.height + FLOW_CARD_GAP_Y;
	for (const [id, at] of layeredFlowLayout(added, project.connectors, undefined, startY)) Object.assign(frameById.get(id)!, at);

	if (spec.theme) project.defaultThemeId = spec.theme;
	if (spec.start) project.prototypeEntryFrameId = frameOf(need(spec.start)).id;
	return { document: doc, notes };
}

export function readJourney({ project }: ProjectDocument): JourneyOutput {
	const pageOf = new Map(project.frames.filter((f) => !f.ghost).map((f) => [f.id, project.pages.find((p) => p.id === f.pageId)]));
	const onJourney = new Set([...pageOf.values()].map((p) => p?.id));
	// Two pages can share a name; their ids tell them apart in links.
	const ref = (page: Page) => (project.pages.filter((p) => same(p.name, page.name)).length > 1 ? page.id : page.name);
	const start = project.prototypeEntryFrameId ? pageOf.get(project.prototypeEntryFrameId) : undefined;
	return {
		pages: project.pages.map((p) => ({ id: p.id, name: p.name, blocks: pageToBlocks(p), onJourney: onJourney.has(p.id) })),
		links: project.connectors.flatMap((c) => {
			const from = pageOf.get(c.fromFrameId);
			const to = pageOf.get(c.toFrameId);
			if (!from || !to) return [];
			const button = c.fromNodeId ? from.nodes[c.fromNodeId]?.instance?.props?.children : undefined;
			return [{ from: ref(from), to: ref(to), ...(button ? { button: String(button) } : {}), ...(c.label && c.label !== button ? { label: c.label } : {}), ...(c.when ? { when: c.when } : {}) }];
		}),
		...(start ? { start: ref(start) } : {}),
		theme: project.defaultThemeId,
		grid: project.grid ?? DEFAULT_GRID,
		...(project.sample ? { sample: project.sample } : {}),
	};
}
