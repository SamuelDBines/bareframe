import type { BlockTree, ImageShape, LayoutPatch, ShowOn } from '@bareframe/designer-core';

/**
 * Ready-made parts and whole pages, all built from the same blocks people can add by hand, so
 * everything in them can be edited, moved or deleted afterwards.
 */

export type ReadyPart = { id: string; name: string; group: string; hint: string; tree: BlockTree };
export type ReadyPage = { id: string; name: string; hint: string; blocks: BlockTree[] };

/** Stands in for words nobody has written yet. */
export const LATIN = {
	Short: 'Lorem ipsum dolor sit amet',
	Medium: 'Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor incididunt ut labore et dolore magna aliqua.',
	Long: 'Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor incididunt ut labore et dolore magna aliqua. Ut enim ad minim veniam, quis nostrud exercitation ullamco laboris nisi ut aliquip ex ea commodo consequat. Duis aute irure dolor in reprehenderit in voluptate velit esse cillum dolore eu fugiat nulla pariatur.',
};
const LATIN_LINE = 'Consectetur adipiscing elit, sed do eiusmod tempor.';

type Group = { name?: string; layout?: LayoutPatch; showOn?: ShowOn; stackOnPhone?: boolean };

export const h = (tag: 'h1' | 'h2' | 'h3', text: string): BlockTree => ({ kind: 'text', tag, text });
export const p = (text: string): BlockTree => ({ kind: 'text', tag: 'p', text });
export const c = (slug: string, props?: Record<string, unknown>, layout?: LayoutPatch): BlockTree => ({ kind: 'component', slug, props, layout });
export const row = (children: BlockTree[], group: Group = {}): BlockTree => ({ kind: 'row', children, ...group });
export const stack = (children: BlockTree[], group: Group = {}): BlockTree => ({ kind: 'stack', children, ...group });
/** Side by side on the grid, sharing the width evenly unless a block says how many columns it takes. */
export const grid = (children: BlockTree[], group: Group = {}): BlockTree => ({ kind: 'grid', children, ...group });
export const picture = (shape: ImageShape = 'wide', alt?: string): BlockTree => ({ kind: 'image', shape, ...(alt ? { alt } : {}) });
export const box = (children: BlockTree[], group: Group = {}): BlockTree => ({ kind: 'section', children, ...group });

export const button = (children: string, variant = 'primary') => c('button', { variant, children });
export const field = (label: string, type = 'text', hint = '') => c('field', { label, hint, type });
export const card = (title: string, children: string, footer = '') => c('card', { variant: 'outlined', title, children, ...(footer ? { footer } : {}) });
export const stat = (label: string, value: string, delta = '', trend = 'up') => c('stat-card', { label, value, ...(delta ? { delta, trend } : {}) });
export const avatar = (name: string, size = 'sm') => c('avatar', { name, size });
export const badge = (children: string, variant = 'default') => c('badge', { variant, size: 'md', children });
export const table = (caption: string, columns: string[], rows: string[][]) => c('table', { caption, columns, rows });
const items = (labels: string[]) => labels.map((label, i) => ({ id: String(i + 1), label }));
const options = (labels: string[]) => c('select', { options: labels });

const EVEN: LayoutPatch = { align: 'stretch' };
const TIGHT: LayoutPatch = { widthMode: 'hug', align: 'center', gap: 8 };
const FORM: LayoutPatch = { padding: [24, 24, 24, 24], maxWidth: 420 };
const CENTRED: LayoutPatch = { align: 'center' };

/* ---------- Navigation ---------- */

const PRODUCT = 'Your product';
const SITE_LINKS = ['Features', 'Pricing', 'About'];
const APP_LINKS = ['Home', 'Projects', 'People', 'Reports', 'Settings'];

/** Links across the top; on phones they fold into one menu button. */
const links = (labels: string[], current?: string) => [
	row(
		labels.map((label) => button(label, label === current ? 'secondary' : 'ghost')),
		{ name: 'Links', showOn: 'larger', layout: { widthMode: 'hug', gap: 4 } },
	),
	menu(labels),
];
const menu = (labels: string[]): BlockTree => ({ ...c('dropdown-menu', { label: 'Menu', items: items(labels) }), showOn: 'phone' });

export const topBar = (children: BlockTree[], name = 'Header'): BlockTree =>
	row(children, { name, stackOnPhone: false, layout: { justify: 'space-between', align: 'center' } });

export const siteHeader = (product = PRODUCT, labels = SITE_LINKS): BlockTree =>
	topBar([h('h3', product), ...links(labels), row([button('Sign in', 'secondary')], { name: 'Account', layout: TIGHT })]);

/** Menu down the left, content on the right. On phones the menu is a button at the top. */
export const withSideMenu = (content: BlockTree[], { product = PRODUCT, labels = APP_LINKS, current, person = 'Ava Chen' }: { product?: string; labels?: string[]; current?: string; person?: string } = {}): BlockTree[] => [
	{ ...topBar([h('h3', product), menu(labels)], 'Phone header'), showOn: 'phone' },
	row(
		[
			box(
				[h('h3', product), ...labels.map((label) => button(label, label === (current ?? labels[0]) ? 'secondary' : 'ghost')), row([avatar(person), p(person)], { name: 'Account', layout: TIGHT })],
				{ name: 'Side menu', showOn: 'larger', layout: { gap: 8, maxWidth: 210 } },
			),
			stack(content, { name: 'Content', layout: { gap: 24 } }),
		],
		{ name: 'Page with side menu', layout: { align: 'stretch', gap: 24 } },
	),
];

const NAVIGATION: Omit<ReadyPart, 'group'>[] = [
	{
		id: 'ready:header',
		name: 'Header',
		hint: 'Name and navigation',
		tree: topBar([h('h3', PRODUCT), row([button('Features', 'ghost'), button('Sign in', 'secondary')], { name: 'Navigation', layout: TIGHT })]),
	},
	{ id: 'ready:header-links', name: 'Header with links', hint: 'Links across the top, a menu button on phones', tree: siteHeader() },
	{
		id: 'ready:header-sign-up',
		name: 'Header with sign up',
		hint: 'Links, sign in and a main button',
		tree: topBar([
			h('h3', PRODUCT),
			...links(SITE_LINKS),
			row([{ ...button('Sign in', 'ghost'), showOn: 'larger' }, button('Start free')], { name: 'Account', layout: TIGHT }),
		]),
	},
	{
		id: 'ready:header-search',
		name: 'Header with search',
		hint: 'For shops and libraries',
		tree: topBar([
			h('h3', PRODUCT),
			{ ...c('input', { placeholder: 'Search…', type: 'search' }, { maxWidth: 420 }), showOn: 'larger' },
			row([button('Basket (2)', 'secondary')], { name: 'Basket', layout: TIGHT }),
		]),
	},
	{
		id: 'ready:header-app',
		name: 'Signed-in header',
		hint: 'App links and the person’s picture',
		tree: topBar([h('h3', PRODUCT), ...links(APP_LINKS.slice(0, 4), 'Home'), row([avatar('Ava Chen')], { name: 'Account', layout: TIGHT })]),
	},
	{
		id: 'ready:header-centred',
		name: 'Centred header',
		hint: 'Name above, links below',
		tree: stack([h('h2', PRODUCT), ...links(SITE_LINKS)], { name: 'Centred header', layout: { align: 'center', gap: 8 } }),
	},
	{
		id: 'ready:side-menu',
		name: 'Left side menu',
		hint: 'Menu on the left, room for content on the right',
		tree: stack(withSideMenu([]), { name: 'Side menu layout' }),
	},
	{
		id: 'ready:section-tabs',
		name: 'Section tabs',
		hint: 'Switch between parts of one page',
		tree: c('tabs', { variant: 'line', items: ['Overview', 'Activity', 'Settings'].map((label, i) => ({ id: String(i + 1), label, content: `${label} goes here` })) }),
	},
	{
		id: 'ready:page-title',
		name: 'Title and actions',
		hint: 'Where you are, and what you can do here',
		tree: stack(
			[
				c('breadcrumbs', { section: 'Projects', current: 'Website' }),
				row([h('h2', 'Website'), row([button('Share', 'secondary'), button('New task')], { name: 'Actions', layout: TIGHT })], { name: 'Title', stackOnPhone: false, layout: { justify: 'space-between' } }),
			],
			{ name: 'Title and actions', layout: { gap: 8 } },
		),
	},
	{
		id: 'ready:footer',
		name: 'Footer',
		hint: 'Three columns of links',
		tree: row(
			[
				['Product', ['Features', 'Pricing', 'What’s new']],
				['Company', ['About', 'Jobs', 'Contact']],
				['Help', ['Guides', 'Privacy', 'Terms']],
			].map(([title, labels]) =>
				stack([h('h3', title as string), ...(labels as string[]).map((label) => button(label, 'ghost'))], { name: title as string, layout: { gap: 4 } }),
			),
			{ name: 'Footer', layout: { align: 'start', padding: [24, 0, 0, 0] } },
		),
	},
	{
		id: 'ready:footer-simple',
		name: 'Simple footer',
		hint: 'One line',
		tree: row([p('© Your product'), row([button('Privacy', 'ghost'), button('Terms', 'ghost')], { name: 'Links', layout: TIGHT })], {
			name: 'Simple footer',
			stackOnPhone: false,
			layout: { justify: 'space-between', padding: [16, 0, 0, 0] },
		}),
	},
];

/* ---------- Sections ---------- */

const hero = stack(
	[
		h('h1', LATIN.Short),
		p(LATIN.Medium),
		row([button('Get started'), button('See how it works', 'secondary')], { name: 'Actions' }),
	],
	{ name: 'Hero', layout: { padding: [40, 0, 40, 0] } },
);
const heroWithPicture = grid(
	[
		{ ...stack([h('h1', LATIN.Short), p(LATIN.Medium), row([button('Get started'), button('See how it works', 'secondary')], { name: 'Actions' })], { name: 'Words' }), span: 6 },
		{ ...picture('wide'), span: 6 },
	],
	{ name: 'Hero with picture', layout: { padding: [40, 0, 40, 0], align: 'center', gap: 32 } },
);
const threeCards = grid(
	['Lorem ipsum', 'Dolor sit amet', 'Consectetur elit'].map((title) => card(title, LATIN_LINE)),
	{ name: 'Cards', layout: EVEN },
);
const questions = stack(
	[
		h('h2', 'Questions people ask'),
		c('accordion', {
			items: ['How does it work?', 'What does it cost?', 'Can I cancel?'].map((title, i) => ({ id: String(i + 1), title, content: LATIN.Medium })),
		}),
	],
	{ name: 'Questions' },
);
const callToAction = box([h('h2', 'Ready to try it?'), p(LATIN_LINE), button('Get started')], {
	name: 'Call to action',
	layout: { padding: [40, 24, 40, 24], ...CENTRED },
});
const plan = (name: string, price: string, points: string[], main = false) =>
	box([h('h3', name), h('h2', price), ...points.map(p), button(`Choose ${name}`, main ? 'primary' : 'secondary')], { name, layout: { gap: 12, padding: [24, 24, 24, 24] } });
const plans = grid(
	[
		plan('Starter', 'Free', ['1 project', 'Email help']),
		plan('Team', '£12 a month', ['10 projects', 'Shared libraries'], true),
		plan('Company', '£40 a month', ['Unlimited projects', 'Single sign-on']),
	],
	{ name: 'Plans', layout: EVEN },
);

const SECTIONS: Omit<ReadyPart, 'group'>[] = [
	{ id: 'ready:hero', name: 'Hero', hint: 'Headline and main action', tree: hero },
	{ id: 'ready:hero-picture', name: 'Hero with picture', hint: 'Words on the left, a picture on the right', tree: heroWithPicture },
	{
		id: 'ready:hero-centred',
		name: 'Centred hero',
		hint: 'Headline in the middle, one action',
		tree: stack([badge('New'), h('h1', LATIN.Short), p(LATIN.Medium), button('Get started')], {
			name: 'Centred hero',
			layout: { padding: [40, 0, 40, 0], ...CENTRED },
		}),
	},
	{
		id: 'ready:hero-form',
		name: 'Hero with email',
		hint: 'Headline and an email box',
		tree: stack(
			[
				h('h1', LATIN.Short),
				p(LATIN.Medium),
				row([field('Email', 'email'), button('Join the list')], { name: 'Join', layout: { align: 'end', maxWidth: 520 } }),
			],
			{ name: 'Hero with email', layout: { padding: [40, 0, 40, 0] } },
		),
	},
	{ id: 'ready:features', name: 'Three cards', hint: 'Side by side, stacked on phones', tree: threeCards },
	{
		id: 'ready:stats',
		name: 'Stats row',
		hint: 'Three numbers',
		tree: grid([stat('Active users', '1,280', '+12%'), stat('Orders', '342', '+4%'), stat('Refunds', '9', '-2%', 'down')], { name: 'Stats', layout: EVEN }),
	},
	{
		id: 'ready:steps',
		name: 'How it works',
		hint: 'Three numbered steps',
		tree: stack(
			[
				h('h2', 'How it works'),
				grid(
					['1. Tell us what you need', '2. Pick a time', '3. We take it from there'].map((title) => card(title, LATIN_LINE)),
					{ name: 'Steps', layout: EVEN },
				),
			],
			{ name: 'How it works' },
		),
	},
	{
		id: 'ready:quotes',
		name: 'What people say',
		hint: 'Two quotes with names',
		tree: stack(
			[
				h('h2', 'What people say'),
				grid(
					[
						['“Lorem ipsum dolor sit amet, consectetur adipiscing elit.”', 'Jordan Lee'],
						['“Sed do eiusmod tempor incididunt ut labore et dolore.”', 'Priya Patel'],
					].map(([quote, name]) => box([p(quote!), row([avatar(name!), p(name!)], { name: 'Person', layout: TIGHT })], { name: 'Quote' })),
					{ name: 'Quotes', layout: EVEN },
				),
			],
			{ name: 'What people say' },
		),
	},
	{ id: 'ready:plans', name: 'Prices', hint: 'Three plans side by side', tree: plans },
	{ id: 'ready:questions', name: 'Questions', hint: 'Answers that open and close', tree: questions },
	{ id: 'ready:cta', name: 'Call to action', hint: 'One last nudge', tree: callToAction },
	{
		id: 'ready:notice',
		name: 'Notice',
		hint: 'Something people should know',
		tree: c('alert', { variant: 'info', title: 'We’re closed on Monday', children: 'Orders placed today arrive on Wednesday.' }),
	},
];

/* ---------- Pictures ---------- */

const pictureCard = (title: string) => stack([picture('wide'), h('h3', title), p(LATIN_LINE)], { name: title, layout: { gap: 8 } });
const wordsBeside = stack([h('h2', LATIN.Short), p(LATIN.Medium), button('Read more', 'secondary')], { name: 'Words' });

const PICTURES: Omit<ReadyPart, 'group'>[] = [
	{ id: 'ready:picture-left', name: 'Picture and words', hint: 'Picture on the left', tree: grid([picture('wide'), wordsBeside], { name: 'Picture and words', layout: { align: 'center', gap: 24 } }) },
	{ id: 'ready:picture-right', name: 'Words and picture', hint: 'Picture on the right', tree: grid([wordsBeside, picture('wide')], { name: 'Words and picture', layout: { align: 'center', gap: 24 } }) },
	{ id: 'ready:picture-cards', name: 'Picture cards', hint: 'Three, each with a title', tree: grid(['Lorem ipsum', 'Dolor sit amet', 'Consectetur elit'].map(pictureCard), { name: 'Picture cards', layout: { gap: 24 } }) },
	{ id: 'ready:gallery', name: 'Gallery', hint: 'Eight squares, two across on phones', tree: grid(Array.from({ length: 8 }, () => picture('square')), { name: 'Gallery', stackOnPhone: false }) },
	{ id: 'ready:banner', name: 'Banner picture', hint: 'Wide and short', tree: picture('banner') },
	{ id: 'ready:video', name: 'Video', hint: 'A picture with a play button', tree: picture('video') },
	{
		id: 'ready:article',
		name: 'Picture and story',
		hint: 'A title, a picture and a few paragraphs',
		tree: stack([h('h1', LATIN.Short), row([avatar('Ava Chen'), p('Ava Chen')], { name: 'Writer', layout: TIGHT }), picture('wide'), p(LATIN.Long), h('h2', 'Dolor sit amet'), p(LATIN.Long)], {
			name: 'Article',
			layout: { maxWidth: 720 },
		}),
	},
];

/* ---------- Forms ---------- */

const signIn = (extra: BlockTree[] = []) =>
	box(
		[
			h('h2', 'Sign in'),
			field('Email', 'email'),
			field('Password', 'password'),
			c('checkbox', { label: 'Remember me', checked: false }),
			button('Sign in'),
			button('Forgot password?', 'ghost'),
			...extra,
		],
		{ name: 'Sign-in form', layout: FORM },
	);
const register = box(
	[
		h('h2', 'Create your account'),
		field('Name'),
		field('Email', 'email'),
		field('Password', 'password', 'At least 8 characters'),
		c('checkbox', { label: 'I agree to the terms', checked: false }),
		button('Create account'),
		button('I already have an account', 'ghost'),
	],
	{ name: 'Register form', layout: FORM },
);
const forgot = box(
	[h('h2', 'Forgot your password?'), p('Enter your email and we’ll send you a link to set a new one.'), field('Email', 'email'), button('Send the link'), button('Back to sign in', 'ghost')],
	{ name: 'Forgot password form', layout: FORM },
);
const newPassword = box(
	[h('h2', 'Set a new password'), field('New password', 'password', 'At least 8 characters'), field('Type it again', 'password'), button('Save password')],
	{ name: 'New password form', layout: FORM },
);
const code = box(
	[h('h2', 'Check your email'), p('We sent a 6-digit code to ava@example.com.'), field('Code'), button('Continue'), button('Send a new code', 'ghost')],
	{ name: 'Code form', layout: FORM },
);
const address = box(
	[
		h('h3', 'Delivery address'),
		field('Full name'),
		field('Address'),
		row([field('Town or city'), field('Postcode')], { name: 'Town and postcode', layout: { align: 'end' } }),
	],
	{ name: 'Address form', layout: { padding: [24, 24, 24, 24] } },
);
const payment = box(
	[h('h3', 'Payment'), field('Card number'), row([field('Expires', 'text', 'MM / YY'), field('Security code', 'text', 'On the back')], { name: 'Card details', layout: { align: 'start' } })],
	{ name: 'Payment form', layout: { padding: [24, 24, 24, 24] } },
);
const contact = box([h('h2', 'Get in touch'), field('Name'), field('Email', 'email'), c('textarea', { placeholder: 'How can we help?', rows: 4 }), button('Send message')], {
	name: 'Contact form',
	layout: { padding: [24, 24, 24, 24], maxWidth: 560 },
});
const profile = box(
	[
		h('h3', 'Your details'),
		row([avatar('Ava Chen', 'lg'), button('Change picture', 'secondary')], { name: 'Picture', layout: TIGHT }),
		row([field('Name'), field('Email', 'email')], { name: 'Name and email', layout: { align: 'end' } }),
		button('Save changes'),
	],
	{ name: 'Profile form', layout: { padding: [24, 24, 24, 24] } },
);
const filters = row([c('input', { placeholder: 'Search…', type: 'search' }), options(['Newest first', 'Oldest first', 'A to Z']), button('Search')], {
	name: 'Search and filter',
	layout: { align: 'center' },
});

const FORMS: Omit<ReadyPart, 'group'>[] = [
	{ id: 'ready:sign-in', name: 'Sign-in form', hint: 'Email, password, button', tree: signIn() },
	{ id: 'ready:sign-in-options', name: 'Sign in with Google', hint: 'Email or another account', tree: signIn([button('Continue with Google', 'secondary')]) },
	{ id: 'ready:register', name: 'Register', hint: 'Create an account', tree: register },
	{ id: 'ready:forgot-password', name: 'Forgot password', hint: 'Ask for a reset link', tree: forgot },
	{ id: 'ready:new-password', name: 'New password', hint: 'Set it twice', tree: newPassword },
	{ id: 'ready:code', name: 'Email code', hint: 'Six digits and a way to resend', tree: code },
	{ id: 'ready:address', name: 'Address', hint: 'Where to deliver', tree: address },
	{ id: 'ready:payment', name: 'Payment', hint: 'Card details', tree: payment },
	{ id: 'ready:contact', name: 'Contact', hint: 'Name, email, message', tree: contact },
	{ id: 'ready:profile', name: 'Profile', hint: 'Picture, name and email', tree: profile },
	{ id: 'ready:filters', name: 'Search and filter', hint: 'Above a list', tree: filters },
];

/* ---------- App parts ---------- */

const orders = table(
	'Latest orders',
	['Order', 'Customer', 'Status', 'Total'],
	[
		['#1042', 'Ava Chen', 'Paid', '£48.00'],
		['#1041', 'Jordan Lee', 'Sent', '£120.50'],
		['#1040', 'Priya Patel', 'Refunded', '£16.00'],
	],
);
const activity = box(
	[
		h('h3', 'What’s new'),
		...[
			['Ava Chen', 'Ava finished “Homepage copy”'],
			['Jordan Lee', 'Jordan asked a question'],
			['Priya Patel', 'Priya joined the team'],
		].map(([name, text]) => row([avatar(name!), p(text!)], { name: 'Update', stackOnPhone: false, layout: { gap: 12 } })),
	],
	{ name: 'What’s new' },
);
const summary = box([h('h3', 'Your order'), p('2 × Canvas tote, £36.00'), p('Delivery, £4.00'), h('h3', 'Total £40.00')], {
	name: 'Order summary',
	layout: { gap: 8, padding: [24, 24, 24, 24] },
});
const settingsSwitches = box(
	[
		h('h3', 'Emails'),
		c('switch', { label: 'When someone mentions me', checked: true }),
		c('switch', { label: 'A summary every Monday', checked: true }),
		c('switch', { label: 'News and offers', checked: false }),
	],
	{ name: 'Email settings', layout: { padding: [24, 24, 24, 24] } },
);
const nothingHere = c('empty-state', { title: 'Nothing here yet', description: 'Say what will appear here and how to add it.', actionLabel: 'Add the first one' });

const APP_PARTS: Omit<ReadyPart, 'group'>[] = [
	{ id: 'ready:orders', name: 'Table of orders', hint: 'Rows you can edit', tree: orders },
	{ id: 'ready:activity', name: 'Activity', hint: 'Who did what', tree: activity },
	{ id: 'ready:order-summary', name: 'Order summary', hint: 'Items and total', tree: summary },
	{ id: 'ready:email-settings', name: 'Email settings', hint: 'A few switches', tree: settingsSwitches },
	{ id: 'ready:empty', name: 'Nothing here yet', hint: 'An empty list with a way on', tree: nothingHere },
	{
		id: 'ready:danger',
		name: 'Delete account',
		hint: 'A warning and a red button',
		tree: box([h('h3', 'Delete your account'), p('This removes everything and can’t be undone.'), button('Delete account', 'destructive')], { name: 'Delete account' }),
	},
];

const inGroup = (group: string, parts: Omit<ReadyPart, 'group'>[]): ReadyPart[] => parts.map((part) => ({ ...part, group }));

export const READY_PARTS: ReadyPart[] = [
	...inGroup('Navigation bars', NAVIGATION),
	...inGroup('Page sections', SECTIONS),
	...inGroup('Pictures', PICTURES),
	...inGroup('Sign in and forms', FORMS),
	...inGroup('App parts', APP_PARTS),
];

/* ---------- Whole pages ---------- */

const plain = topBar([h('h3', PRODUCT)]);
const product = (name: string, price: string) => stack([picture('square', name), h('h3', name), p(price), button('Add to basket', 'secondary')], { name, layout: { gap: 8 } });

export const READY_PAGES: ReadyPage[] = [
	{ id: 'landing', name: 'Landing page', hint: 'What it is and why to try it', blocks: [siteHeader(), heroWithPicture, threeCards, questions, callToAction] },
	{ id: 'sign-in', name: 'Sign in', hint: 'Email and password', blocks: [plain, signIn([button('Create an account', 'secondary')])] },
	{ id: 'register', name: 'Register', hint: 'Create an account', blocks: [plain, register] },
	{ id: 'forgot-password', name: 'Forgot password', hint: 'Ask for a reset link', blocks: [plain, forgot] },
	{ id: 'check-email', name: 'Check your email', hint: 'Enter the code we sent', blocks: [plain, code] },
	{ id: 'new-password', name: 'New password', hint: 'Set it twice', blocks: [plain, newPassword] },
	{
		id: 'dashboard',
		name: 'Dashboard',
		hint: 'Side menu, numbers and a table',
		blocks: withSideMenu([
			row([h('h2', 'Good morning, Ava'), button('New project')], { name: 'Title', stackOnPhone: false, layout: { justify: 'space-between' } }),
			grid([stat('Sales', '£4,280', '+12%'), stat('Orders', '342', '+4%'), stat('Refunds', '9', '-2%', 'down')], { name: 'Stats', layout: EVEN }),
			orders,
			activity,
		]),
	},
	{
		id: 'list',
		name: 'List',
		hint: 'Search, a table and page numbers',
		blocks: withSideMenu(
			[
				row([h('h2', 'People'), button('Invite')], { name: 'Title', stackOnPhone: false, layout: { justify: 'space-between' } }),
				filters,
				table(
					'People',
					['Name', 'Role', 'Last seen'],
					[
						['Ava Chen', 'Owner', 'Today'],
						['Jordan Lee', 'Editor', 'Yesterday'],
						['Priya Patel', 'Viewer', 'Last week'],
					],
				),
				c('pagination', { page: 1, total: 5 }),
			],
			{ current: 'People' },
		),
	},
	{
		id: 'detail',
		name: 'Details',
		hint: 'One thing, with tabs',
		blocks: withSideMenu(
			[
				c('breadcrumbs', { section: 'Projects', current: 'Website' }),
				row([h('h2', 'Website'), badge('On track', 'success')], { name: 'Title', stackOnPhone: false }),
				c('progress', { value: 60, label: 'Done' }),
				c('tabs', { variant: 'line', items: ['Tasks', 'Files', 'People'].map((label, i) => ({ id: String(i + 1), label, content: `${label} go here` })) }),
			],
			{ current: 'Projects' },
		),
	},
	{ id: 'settings', name: 'Settings', hint: 'Details, emails and delete', blocks: withSideMenu([h('h2', 'Settings'), profile, settingsSwitches], { current: 'Settings' }) },
	{
		id: 'shop',
		name: 'Shop',
		hint: 'Search and products',
		blocks: [
			topBar([h('h3', PRODUCT), button('Basket (2)', 'secondary')]),
			h('h2', 'New in'),
			filters,
			grid([product('Canvas tote', '£18.00'), product('Enamel mug', '£12.00'), product('Wool socks', '£9.50'), product('Tea towel', '£8.00')], { name: 'Products', layout: EVEN }),
		],
	},
	{
		id: 'checkout',
		name: 'Checkout',
		hint: 'Address, payment and total',
		blocks: [
			plain,
			h('h2', 'Checkout'),
			grid([{ ...stack([address, payment], { name: 'Details' }), span: 8 }, { ...stack([summary, button('Pay £40.00')], { name: 'Summary' }), span: 4 }], {
				name: 'Checkout',
				layout: { align: 'start', gap: 24 },
			}),
		],
	},
	{
		id: 'thanks',
		name: 'Order confirmed',
		hint: 'What happens next',
		blocks: [
			plain,
			c('alert', { variant: 'success', title: 'Thanks, your order is in', children: 'We’ve emailed your receipt to ava@example.com.' }),
			summary,
			button('Track my order'),
			button('Keep shopping', 'ghost'),
		],
	},
	{ id: 'prices', name: 'Prices', hint: 'Three plans and questions', blocks: [siteHeader(), h('h1', 'Simple prices'), p('Change or cancel whenever you like.'), plans, questions] },
	{
		id: 'article',
		name: 'Article',
		hint: 'A post with a picture',
		blocks: [siteHeader(), PICTURES.find((part) => part.id === 'ready:article')!.tree, h('h2', 'Read next'), PICTURES.find((part) => part.id === 'ready:picture-cards')!.tree],
	},
	{ id: 'contact', name: 'Contact', hint: 'A message form', blocks: [siteHeader(), contact] },
	{
		id: 'empty',
		name: 'Nothing here yet',
		hint: 'The first time someone looks',
		blocks: withSideMenu([h('h2', 'Projects'), c('empty-state', { title: 'No projects yet', description: 'Projects keep your work together.', actionLabel: 'New project' })], { current: 'Projects' }),
	},
	{
		id: 'not-found',
		name: 'Page not found',
		hint: 'A way back',
		blocks: [plain, stack([h('h1', 'We can’t find that page'), p('It may have moved, or the link may be wrong.'), button('Go to the homepage')], { name: 'Message', layout: { padding: [40, 0, 40, 0], ...CENTRED } })],
	},
];

export function readyPage(id: string): ReadyPage | undefined {
	return READY_PAGES.find((page) => page.id === id);
}
