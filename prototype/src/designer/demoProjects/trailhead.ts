import { applyJourney, createEmptyProjectDocument, defaultNewId, findPage, type BlockTree } from '@bareframe/designer-core';
import type { ReviewIssue } from '../../app/reviewApi';

/** One small journey, used on the homepage and as the first example. */

const text = (tag: 'h2' | 'h3' | 'p', words: string): BlockTree => ({ kind: 'text', tag, text: words });
const button = (children: string, variant = 'primary'): BlockTree => ({ kind: 'component', slug: 'button', props: { variant, children } });
const field = (label: string, hint = '', type = 'text'): BlockTree => ({ kind: 'component', slug: 'field', props: { label, hint, type } });
const card = (title: string, children: string): BlockTree => ({ kind: 'component', slug: 'card', props: { variant: 'outlined', title, children } });
const row = (name: string, children: BlockTree[], align: 'stretch' | 'end' = 'stretch'): BlockTree => ({ kind: 'row', name, layout: { align }, children });

const header: BlockTree = {
	kind: 'row',
	name: 'Header',
	layout: { justify: 'space-between' },
	children: [text('h3', 'Trailhead'), button('Sign in', 'secondary')],
};

const WALKS = [
	['Ridge loop', '9 km, steep in places, café at the end.'],
	['River path', '6 km, flat, fine with a pushchair.'],
	['Old railway', '12 km, there and back, good for bikes.'],
] as const;

const PAGES: { name: string; blocks: BlockTree[] }[] = [
	{
		name: 'Find a walk',
		blocks: [
			header,
			text('h2', 'Find a walk near you'),
			text('p', 'Pick a distance and we’ll suggest a route for this weekend.'),
			row('Search', [field('Starting from', 'Town or postcode'), field('Distance', 'In kilometres')], 'end'),
			button('Show walks'),
			row('Walks', WALKS.map(([title, body]) => card(title, body))),
		],
	},
	{
		name: 'Pick a walk',
		blocks: [
			header,
			text('h2', 'Three walks near you'),
			row(
				'Results',
				WALKS.map(([title, body]) => ({ kind: 'stack', name: title, children: [card(title, body), button('View walk', 'secondary')] })),
			),
		],
	},
	{
		name: 'Ridge loop',
		blocks: [
			header,
			text('h2', 'Ridge loop'),
			text('p', 'A steady climb to the ridge, then an easy way down through the woods.'),
			row('Facts', [
				{ kind: 'component', slug: 'stat-card', props: { label: 'Distance', value: '9 km' } },
				{ kind: 'component', slug: 'stat-card', props: { label: 'Time', value: '3 hours' } },
			]),
			button('Book a guide'),
		],
	},
	{
		name: 'Sign up',
		blocks: [
			header,
			text('h2', 'Create an account to book'),
			field('Email', '', 'email'),
			field('Password', '', 'password'),
			field('Phone number'),
			field('Date of birth'),
			button('Create account'),
		],
	},
	{
		name: 'Booked',
		blocks: [
			header,
			text('h2', 'You’re booked'),
			{ kind: 'component', slug: 'alert', props: { variant: 'success', title: 'Saturday, 9:30', children: 'Meet your guide at the car park by the bridge.' } },
			card('What to bring', 'Boots, water and a waterproof.'),
			button('Add to calendar', 'secondary'),
		],
	},
	{
		name: 'No walks found',
		blocks: [
			header,
			{ kind: 'component', slug: 'empty-state', props: { title: 'No walks found', description: 'There’s nothing that short near you.' } },
		],
	},
];

const LINKS = [
	{ from: 'Find a walk', to: 'Pick a walk', button: 'Show walks' },
	{ from: 'Pick a walk', to: 'Ridge loop', button: 'View walk' },
	{ from: 'Ridge loop', to: 'Sign up', button: 'Book a guide' },
	{ from: 'Sign up', to: 'Booked', button: 'Create account' },
	{ from: 'Find a walk', to: 'No walks found', label: 'Nothing nearby' },
];

const FINDINGS = [
	{
		page: 'Sign up',
		leave: true,
		title: 'An account comes before the price',
		explanation: 'People have to give a password, phone number and date of birth before they know what a guide costs.',
		fix: 'Show the price on the walk’s page, and let people book with just an email.',
	},
	{
		page: 'No walks found',
		leave: true,
		title: 'There’s no way on from here',
		explanation: 'If nothing matches, the page just stops. The only button is Sign in.',
		fix: 'Add a button to change the distance and search again.',
	},
	{
		page: 'Pick a walk',
		leave: false,
		title: 'Three buttons say View walk',
		explanation: 'Read on their own, the buttons don’t say which walk they open.',
		fix: 'Put the walk’s name on each button.',
	},
];

function build() {
	const empty = createEmptyProjectDocument('demo-trailhead', 'Trailhead', 'light', { newId: defaultNewId });
	const { document } = applyJourney(empty, { pages: PAGES, links: LINKS, start: 'Find a walk' }, defaultNewId);
	const { pages, frames } = document.project;
	const findings = FINDINGS.map(({ page: name, leave, ...f }, i): ReviewIssue => {
		const pageId = findPage(pages, name)!.id;
		return {
			...f,
			id: `trailhead-${i + 1}`,
			category: leave ? 'drop_off_estimate' : 'ux_problem',
			severity: leave ? 'major' : 'minor',
			status: 'open',
			pageId,
			frameId: frames.find((frame) => frame.pageId === pageId)?.id,
		};
	});
	return { document, pages, findings, links: LINKS };
}

export const TRAILHEAD = build();
