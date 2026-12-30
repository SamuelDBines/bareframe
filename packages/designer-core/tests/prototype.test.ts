import { describe, expect, it } from 'vitest';
import {
	answered,
	applyJourney,
	chooseLink,
	createEmptyProjectDocument,
	DEFAULT_SAMPLE,
	defaultNewId,
	exampleText,
	fillableNodes,
	linkText,
	listQuestions,
	readJourney,
	sampleOf,
	type Connector,
	type DesignNode,
} from '../src/index.js';

const link = (id: string, when?: Connector['when']): Connector => ({ id, fromFrameId: 'a', toFrameId: id, when });
const yes = link('yes', { question: 'Signed in?', answer: 'Yes' });
const no = link('no', { question: 'signed in', answer: 'No' });

describe('rules on links', () => {
	it('asks first, then follows the link that fits the answer', () => {
		expect(chooseLink([yes, no], {})).toEqual({ ask: 'Signed in?' });
		expect(chooseLink([yes, no], answered({}, yes.when))).toEqual({ link: yes });
		expect(chooseLink([yes, no], answered({}, no.when))).toEqual({ link: no });
	});

	it('uses the link without a rule for every other answer', () => {
		const other = link('other');
		expect(chooseLink([other, yes], { 'signed in': 'No' })).toEqual({ link: other });
		expect(chooseLink([other, yes], { 'signed in': 'yes' })).toEqual({ link: yes });
		expect(chooseLink([other], {})).toEqual({ link: other });
		expect(chooseLink([], {})).toBeNull();
	});

	it('asks again when no link fits what was said before', () => {
		expect(chooseLink([yes], { 'signed in': 'No' })).toEqual({ ask: 'Signed in?' });
	});

	it('tries each question in turn', () => {
		const card = link('card', { question: 'Card works?', answer: 'No' });
		const done = link('done');
		expect(chooseLink([no, card, done], { 'signed in': 'Yes' })).toEqual({ ask: 'Card works?' });
		expect(chooseLink([no, card, done], { 'signed in': 'Yes', 'card works': 'Yes' })).toEqual({ link: done });
	});

	it('lists each question once, with both sides of it', () => {
		expect(listQuestions([yes, no, link('x')])).toEqual([{ question: 'Signed in?', answers: ['Yes', 'No'] }]);
		expect(listQuestions([no])).toEqual([{ question: 'signed in', answers: ['No', 'Yes'] }]);
		expect(listQuestions([link('x', { question: 'Plan', answer: 'Free' })])[0]!.answers).toEqual(['Free', 'Not Free']);
		expect(listQuestions([link('x', { question: ' ', answer: 'Yes' })])).toEqual([]);
	});

	it('shows the rule as the words on a link', () => {
		expect(linkText({ label: 'Continue', when: yes.when })).toBe('Signed in? Yes');
		expect(linkText({ when: { question: 'Plan', answer: 'Free' } })).toBe('Plan: Free');
		expect(linkText({ label: 'Continue' })).toBe('Continue');
	});
});

const block = (definitionId: string, props: Record<string, unknown>, example?: string) =>
	({ id: 'n', type: 'instance', children: [], instance: { definitionId, variantKey: 'default', props, example } }) as unknown as DesignNode;

describe('what fields fill in with', () => {
	it.each([
		['Work email', DEFAULT_SAMPLE.email],
		['Full name', DEFAULT_SAMPLE.name],
		['First name', 'Alex'],
		['Mobile number', DEFAULT_SAMPLE.phone],
		['Card number', DEFAULT_SAMPLE.card],
		['Postcode', DEFAULT_SAMPLE.postcode],
		['Insurance number', 'AB 12 34 56'],
		['From', '10:00'],
		['Day', 'Tomorrow'],
		['Hours', '2'],
	])('%s', (label, text) => expect(exampleText(block('field', { label }), DEFAULT_SAMPLE)).toBe(text));

	it('uses the project’s details, and a field’s own example before anything else', () => {
		const sample = sampleOf({ sample: { email: 'sam@example.org', name: ' ' } });
		expect(sample.name).toBe(DEFAULT_SAMPLE.name);
		expect(exampleText(block('field', { label: 'You', type: 'email' }), sample)).toBe('sam@example.org');
		expect(exampleText(block('field', { label: 'Email' }, 'me@example.com'), sample)).toBe('me@example.com');
	});
});

describe('in a journey', () => {
	const empty = () => createEmptyProjectDocument('p', 'Shop', 'light', { newId: defaultNewId });
	const button = { kind: 'component', slug: 'button', props: { children: 'Buy' } } as const;
	const field = { kind: 'component', slug: 'field', props: { label: 'Colour' }, example: 'Green' } as const;
	const journey = {
		pages: [{ name: 'Item', blocks: [field, button] }, { name: 'Sign in', blocks: [] }, { name: 'Pay', blocks: [] }],
		links: [
			{ from: 'Item', to: 'Pay', button: 'Buy', when: { question: 'Signed in?', answer: 'Yes' } },
			{ from: 'Item', to: 'Sign in', button: 'Buy', when: { question: 'Signed in?', answer: 'No' } },
		],
		sample: { email: 'shopper@example.com' },
	};

	it('keeps rules, examples and details when read back, and when written again', () => {
		const once = applyJourney(empty(), journey, defaultNewId);
		expect(once.notes).toEqual([]);
		const read = readJourney(once.document);
		expect(read.links).toEqual(journey.links);
		expect(read.sample).toEqual(journey.sample);
		expect(read.pages[0]!.blocks[0]).toMatchObject({ example: 'Green' });

		const { onJourney: _, ...item } = read.pages[0]!;
		const twice = applyJourney(once.document, { pages: [item], links: read.links, sample: { name: 'Kim' } }, defaultNewId);
		expect(readJourney(twice.document).links).toEqual(journey.links);
		expect(readJourney(twice.document).sample).toEqual({ email: 'shopper@example.com', name: 'Kim' });
		expect(new Set(twice.document.project.connectors.map((c) => c.fromNodeId)).size).toBe(1);
	});

	it('adds, changes and removes the rule on a link that is already there', () => {
		const plain = applyJourney(empty(), { ...journey, links: [{ from: 'Item', to: 'Pay', button: 'Buy' }] }, defaultNewId).document;
		const ruled = applyJourney(plain, { links: [journey.links[0]!] }, defaultNewId).document;
		expect(readJourney(ruled).links).toEqual([journey.links[0]]);
		const again = applyJourney(ruled, { links: [{ from: 'Item', to: 'Pay', button: 'Buy' }] }, defaultNewId).document;
		expect(readJourney(again).links).toEqual([{ from: 'Item', to: 'Pay', button: 'Buy' }]);
	});

	it('finds the fields on a page in order', () => {
		const { project } = applyJourney(empty(), journey, defaultNewId).document;
		const page = project.pages.find((p) => p.name === 'Item')!;
		expect(fillableNodes(page).map((id) => page.nodes[id]!.instance!.props!.label)).toEqual(['Colour']);
	});
});
