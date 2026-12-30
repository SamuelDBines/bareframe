import { applyJourney, createEmptyProjectDocument, defaultNewId, findPage, FLOW_CARD_GAP_X, FLOW_CARD_GAP_Y, FLOW_CARD_HEIGHT, FLOW_CARD_WIDTH, type BlockTree, type LinkRule, type PageTheme } from '@bareframe/designer-core';
import type { ReviewIssue } from '../../app/reviewApi';

export type ExampleSpec = {
	slug: string;
	project: string;
	theme: PageTheme;
	/** The first page is where the prototype starts. */
	pages: { name: string; blocks: BlockTree[] }[];
	links: { from: string; to: string; button?: string; label?: string; when?: LinkRule }[];
	/** Where pages sit: the main path along the top, and what goes wrong right under where it happens. */
	map: (string | null)[][];
	findings: { page: string; leave: boolean; title: string; explanation: string; fix: string }[];
};

/** A finished project with its check, made the same way as one designed by hand or by an AI. */
export function buildExample(spec: ExampleSpec) {
	const empty = createEmptyProjectDocument(`demo-${spec.slug}`, spec.project, spec.theme, { newId: defaultNewId });
	const { document, notes } = applyJourney(empty, { pages: spec.pages, links: spec.links, start: spec.pages[0]!.name }, defaultNewId);
	const { pages, frames } = document.project;
	const x0 = Math.min(...frames.map((f) => f.x));
	spec.map.forEach((names, y) =>
		names.forEach((name, x) => {
			const frame = frames.find((f) => f.name === name);
			if (frame) Object.assign(frame, { x: x0 + x * (FLOW_CARD_WIDTH + FLOW_CARD_GAP_X), y: y * (FLOW_CARD_HEIGHT + FLOW_CARD_GAP_Y) });
		}),
	);
	const findings = spec.findings.map(({ page: name, leave, ...f }, i): ReviewIssue => {
		const pageId = findPage(pages, name)!.id;
		return {
			...f,
			id: `${spec.slug}-${i + 1}`,
			category: leave ? 'drop_off_estimate' : 'ux_problem',
			severity: leave ? 'major' : 'minor',
			status: 'open',
			pageId,
			frameId: frames.find((frame) => frame.pageId === pageId)?.id,
		};
	});
	return { document, pages, findings, links: spec.links, map: spec.map, notes };
}

export type Example = ReturnType<typeof buildExample>;
