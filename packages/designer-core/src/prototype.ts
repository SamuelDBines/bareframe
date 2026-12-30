import type { Connector, DesignerProject, DesignNode, LinkRule, Page, SampleDetails } from './types.js';

/** What makes a prototype behave: which link a click follows, and what its fields fill in with. */

/* ---------- Rules ---------- */

const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/** "Signed in", "signed in?" and "Signed in? " are the same question. */
export const questionKey = (question: string) => question.trim().replace(/[?\s]+$/, '').toLowerCase();

export type Question = { question: string; answers: string[] };
/** What the person clicking through has said so far, by `questionKey`. */
export type Answers = Record<string, string>;

/** The other side of an answer nobody wrote down. */
function opposite(answer: string): string {
	if (same(answer, 'yes')) return 'No';
	if (same(answer, 'no')) return 'Yes';
	return `Not ${answer.trim()}`;
}

/** Every question the links ask, with the answers to choose from. */
export function listQuestions(connectors: Pick<Connector, 'when'>[]): Question[] {
	const found = new Map<string, Question>();
	for (const { when: rule } of connectors) {
		if (!rule?.question.trim() || !rule.answer.trim()) continue;
		const key = questionKey(rule.question);
		const entry = found.get(key) ?? { question: rule.question.trim(), answers: [] };
		if (!entry.answers.some((a) => same(a, rule.answer))) entry.answers.push(rule.answer.trim());
		found.set(key, entry);
	}
	for (const entry of found.values()) if (entry.answers.length === 1) entry.answers.push(opposite(entry.answers[0]!));
	return [...found.values()];
}

export function ruleText({ question, answer }: LinkRule): string {
	const asked = question.trim();
	return `${asked}${/[?:]$/.test(asked) ? '' : ':'} ${answer.trim()}`.trim();
}

/** The words shown for a link: its rule when it has one. */
export function linkText(c: Pick<Connector, 'label' | 'trigger' | 'when'>): string {
	return c.when ? ruleText(c.when) : (c.label ?? c.trigger ?? 'Next');
}

export function answered(answers: Answers, rule: LinkRule | undefined): Answers {
	return rule ? { ...answers, [questionKey(rule.question)]: rule.answer.trim() } : answers;
}

const holds = (answers: Answers, rule: LinkRule) => same(answers[questionKey(rule.question)] ?? '', rule.answer);

/**
 * Where a click goes when several links leave the same button. Rules are tried in order; the link
 * without one is for everything else. A question nobody has answered yet has to be asked first.
 */
export function chooseLink<T extends Connector>(links: T[], answers: Answers): { link: T } | { ask: string } | null {
	const fallback = links.find((c) => !c.when);
	for (const c of links) {
		if (!c.when) continue;
		if (answers[questionKey(c.when.question)] === undefined) return { ask: c.when.question };
		if (holds(answers, c.when)) return { link: c };
	}
	if (fallback) return { link: fallback };
	// Nothing fits what was said before, so ask again rather than doing nothing.
	const rule = links.find((c) => c.when)?.when;
	return rule ? { ask: rule.question } : null;
}

/* ---------- Filling in fields ---------- */

export const SAMPLE_FIELDS = {
	name: 'Full name',
	email: 'Email',
	phone: 'Phone',
	address: 'Address',
	town: 'Town',
	postcode: 'Postcode',
	company: 'Company',
	card: 'Card number',
} as const satisfies Record<keyof SampleDetails, string>;

/** Made up: example.com, Ofcom's drama number and a card number payment companies publish for testing. */
export const DEFAULT_SAMPLE: Required<SampleDetails> = {
	name: 'Alex Morgan',
	email: 'alex@example.com',
	phone: '07700 900123',
	address: '12 Mill Lane',
	town: 'Leeds',
	postcode: 'LS1 4DT',
	company: 'Example Ltd',
	card: '4242 4242 4242 4242',
};

export function sampleOf(project: Pick<DesignerProject, 'sample'>): Required<SampleDetails> {
	const given = Object.fromEntries(Object.entries(project.sample ?? {}).filter(([, v]) => v?.trim()));
	return { ...DEFAULT_SAMPLE, ...given };
}

/** Blocks a person fills in. */
export const FILLABLE = ['field', 'input', 'textarea', 'select', 'combobox', 'multiselect', 'radio-group', 'checkbox', 'datepicker', 'calendar'] as const;
export const isFillable = (node: DesignNode | undefined): node is DesignNode =>
	node?.type === 'instance' && (FILLABLE as readonly string[]).includes(node.instance?.definitionId ?? '');

const PATTERNS: [RegExp, (s: Required<SampleDetails>) => string][] = [
	[/e-?mails?\b/, (s) => s.email],
	[/password|passcode/, () => 'correct-horse'],
	[/first name|given name/, (s) => s.name.split(' ')[0]!],
	[/last name|surname|family name/, (s) => s.name.split(' ').slice(1).join(' ') || s.name],
	[/company|organi[sz]ation|business|employer/, (s) => s.company],
	[/phone|mobile|\btel\b/, (s) => s.phone],
	[/security code|\bcvc\b|\bcvv\b/, () => '123'],
	[/expir/, () => '12 / 30'],
	[/card/, (s) => s.card],
	[/post ?code|\bzip\b/, (s) => s.postcode],
	[/starting from|town|city|where\b|location|near/, (s) => s.town],
	[/address|street/, (s) => s.address],
	[/web ?site|\burl\b|link/, () => 'https://example.com'],
	[/insurance|reference|\bnumber\b|\bid\b/, () => 'AB 12 34 56'],
	[/\bcode\b/, () => '482 913'],
	[/date of birth|birthday/, () => '14 / 03 / 1990'],
	[/hours|how many|quantity|guests|people|nights/, () => '2'],
	[/distance|\bkm\b|miles/, () => '10'],
	[/\bage\b/, () => '34'],
	[/price|cost|amount|budget/, () => '120'],
	[/\btime\b|^from$|^to$/, () => '10:00'],
	[/\bday\b|\bdate\b|\bwhen\b/, () => 'Tomorrow'],
	[/search|find/, () => 'Lorem ipsum'],
	[/name|\bwho\b/, (s) => s.name],
];

/** What a text box fills in with: its own example, or a guess from its words and type. */
export function exampleText(node: DesignNode, sample: Required<SampleDetails>): string {
	const own = node.instance?.example?.trim();
	if (own) return own;
	const props = node.instance?.props ?? {};
	if (props.type === 'email') return sample.email;
	if (props.type === 'password') return 'correct-horse';
	if (props.type === 'tel') return sample.phone;
	const words = String(props.label ?? props.placeholder ?? props.children ?? '').toLowerCase();
	const match = PATTERNS.find(([pattern]) => pattern.test(words));
	if (match) return match[1](sample);
	return node.instance?.definitionId === 'textarea' ? 'Lorem ipsum dolor sit amet, consectetur adipiscing elit.' : 'Lorem ipsum';
}

/** The blocks to fill in on a page, in reading order. */
export function fillableNodes(page: Page): string[] {
	const out: string[] = [];
	const seen = new Set<string>();
	const walk = (id: string) => {
		const node = page.nodes[id];
		if (!node || seen.has(id)) return;
		seen.add(id);
		if (isFillable(node)) out.push(id);
		node.children.forEach(walk);
	};
	walk(page.rootNodeId);
	return out;
}
