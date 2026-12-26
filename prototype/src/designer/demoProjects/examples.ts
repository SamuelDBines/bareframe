import type { BlockTree } from '@bareframe/designer-core';
import { avatar, badge, box, button, c, card, field, h, p, row, siteHeader, stack, stat, table, topBar, withSideMenu } from '../pages/readyMade';
import { buildExample, type Example, type ExampleSpec } from './buildExample';
import { TRAILHEAD } from './trailhead';

/** The example journeys. All people, companies and numbers are made up. */

const title = (text: string, ...actions: BlockTree[]) =>
	row([h('h2', text), ...actions], { name: 'Title', stackOnPhone: false, layout: { justify: 'space-between' } });
const cards = (children: BlockTree[], name = 'Cards') => row(children, { name, layout: { align: 'stretch' } });
const form = (name: string, children: BlockTree[]) => box(children, { name, layout: { padding: [24, 24, 24, 24], maxWidth: 440 } });
const notice = (variant: string, heading: string, children: string) => c('alert', { variant, title: heading, children });
/** Asks for a day, and a time as well when `time` is set. */
const datePicker = (label: string, time = false) => c('datepicker', time ? { label, time } : { label });
/** Two ways on from one button. */
const either = (question: string, from: string, button: string, yes: string, no: string): ExampleSpec['links'] => [
	{ from, to: yes, button, when: { question, answer: 'Yes' } },
	{ from, to: no, button, when: { question, answer: 'No' } },
];
/** A field, and what the prototype types into it. */
const filled = (block: BlockTree, example: string) => ({ ...block, example }) as BlockTree;
const simpleHeader = (name: string) => topBar([h('h3', name)]);

/* ---------- Hookoh: a queue for social posts ---------- */

const hookoh = (current: string, content: BlockTree[]) => withSideMenu(content, { product: 'Hookoh', labels: ['Queue', 'Drafts', 'Results'], current, person: 'Mina Okafor' });

const SOCIAL_QUEUE: ExampleSpec = {
	slug: 'journey-review',
	project: 'Hookoh',
	theme: 'noir',
	pages: [
		{
			name: 'Welcome',
			blocks: [
				siteHeader('Hookoh', ['How it works', 'Examples']),
				stack([h('h1', 'A week of posts in ten minutes'), p('Write once, pick your times, and Hookoh posts it everywhere.'), button('Start with your email')], {
					name: 'Hero',
					layout: { padding: [40, 0, 40, 0] },
				}),
				cards([card('Write', 'One box for every network.'), card('Queue', 'Drag posts into the week.'), card('Learn', 'See what people liked.')]),
			],
		},
		{
			name: 'Your email',
			blocks: [simpleHeader('Hookoh'), form('Email form', [h('h2', 'What’s your email?'), p('We’ll send a code, so there’s no password to remember.'), field('Email', 'email'), button('Email me a code')])],
		},
		{
			name: 'Enter the code',
			blocks: [simpleHeader('Hookoh'), form('Code form', [h('h2', 'Check your email'), p('We sent a 6-digit code to mina@example.com.'), field('Code'), button('Continue')])],
		},
		{ name: 'Queue', blocks: hookoh('Queue', [title('This week', button('Write a post')), p('Your posts will show up here.')]) },
		{
			name: 'Write a post',
			blocks: hookoh('Drafts', [
				h('h2', 'Write a post'),
				filled(c('textarea', { placeholder: 'What do you want to say?', rows: 5 }), 'Three things we learned this month'),
				row([c('checkbox', { label: 'Instagram', checked: true }), c('checkbox', { label: 'LinkedIn', checked: true })], { name: 'Where', stackOnPhone: false }),
				datePicker('When should it go out?', true),
				button('Add to queue'),
			]),
		},
		{
			name: 'Queue with a post',
			blocks: hookoh('Queue', [
				title('This week', button('Write another', 'secondary')),
				notice('success', 'It’s in the queue', 'Going out tomorrow at 10:00.'),
				table('Next up', ['When', 'Post', 'Where'], [['Tomorrow 10:00', 'Three things we learned this month', 'Instagram, LinkedIn']]),
			]),
		},
	],
	links: [
		{ from: 'Welcome', to: 'Your email', button: 'Start with your email' },
		{ from: 'Your email', to: 'Enter the code', button: 'Email me a code' },
		...either('First time here?', 'Enter the code', 'Continue', 'Queue', 'Queue with a post'),
		{ from: 'Queue', to: 'Write a post', button: 'Write a post' },
		{ from: 'Write a post', to: 'Queue with a post', button: 'Add to queue' },
	],
	map: [
		['Welcome', 'Your email', 'Enter the code', 'Queue', 'Write a post', 'Queue with a post'],
	],
	findings: [
		{
			page: 'Enter the code',
			leave: true,
			title: 'No way to get a new code',
			explanation: 'If the email is slow or goes to spam, people are stuck on this page.',
			fix: 'Add a “Send a new code” button and a way to change the email.',
		},
		{
			page: 'Queue',
			leave: true,
			title: 'Queue has no empty state',
			explanation: 'The first thing people see after signing in is one grey line, with nothing to show what a full queue looks like.',
			fix: 'Show an example post in the week and a clear “Write your first post”.',
		},
		{
			page: 'Write a post',
			leave: false,
			title: 'The day and time start empty',
			explanation: 'Everyone has to think of a time for their first post.',
			fix: 'Suggest the next good time and let people change it.',
		},
	],
};

/* ---------- LatticeDesk: asking to buy something at work ---------- */

const lattice = (current: string, content: BlockTree[], person = 'Ravi Shah') =>
	withSideMenu(content, { product: 'LatticeDesk', labels: ['Requests', 'Approvals', 'Team', 'Budgets'], current, person });
const laptop = box([h('h3', 'Laptop for a new starter'), p('Asked for by Ravi Shah'), p('£1,240 from the Design budget')], { name: 'Request', layout: { gap: 8, padding: [24, 24, 24, 24] } });

const APPROVALS: ExampleSpec = {
	slug: 'b2b-workspace',
	project: 'LatticeDesk',
	theme: 'simple',
	pages: [
		{
			name: 'My requests',
			blocks: lattice('Requests', [
				title('My requests', button('New request')),
				table('My requests', ['Request', 'Amount', 'Status'], [['Standing desk', '£310', 'Approved'], ['Design course', '£450', 'Waiting'], ['Second monitor', '£180', 'Delivered']]),
			]),
		},
		{
			name: 'New request',
			blocks: lattice('Requests', [
				h('h2', 'What do you need?'),
				box(
					[filled(field('Item'), 'Laptop for a new starter'), row([filled(field('Cost'), '£1,240'), c('select', { options: ['Design budget', 'Team budget', 'Training budget'] })], { name: 'Cost and budget', layout: { align: 'end' } }), filled(c('textarea', { placeholder: 'Why do you need it?', rows: 3 }), 'Priya starts on Monday and needs one.'), button('Send for approval')],
					{ name: 'Request form', layout: { padding: [24, 24, 24, 24] } },
				),
			]),
		},
		{
			name: 'Request sent',
			blocks: lattice('Requests', [
				h('h2', 'Sent to Dana Brooks'),
				c('progress', { value: 50, label: 'Waiting for approval' }),
				laptop,
				button('Open the approval'),
			]),
		},
		{
			name: 'Approve or say no',
			blocks: lattice(
				'Approvals',
				[
					title('Approval', badge('Waiting', 'warning')),
					laptop,
					cards([stat('Budget left', '£3,900'), stat('Asked for this month', '£2,140')], 'Budget'),
					row([button('Approve'), button('Say no', 'secondary')], { name: 'Decision' }),
				],
				'Dana Brooks',
			),
		},
		{
			name: 'Approved',
			blocks: lattice('Requests', [h('h2', 'Approved'), notice('success', 'Dana said yes', 'IT will order it today.'), laptop, button('Track the order')]),
		},
		{
			name: 'Not approved',
			blocks: lattice('Requests', [h('h2', 'Not approved'), notice('warning', 'Dana said no', 'We have two spare laptops in the store room.'), laptop]),
		},
		{
			name: 'Ready to collect',
			blocks: lattice('Requests', [
				h('h2', 'Ready to collect'),
				c('progress', { value: 100, label: 'Done' }),
				card('Pick it up from the IT desk', 'Second floor, 9:00 to 17:00. Bring your badge.'),
			]),
		},
	],
	links: [
		{ from: 'My requests', to: 'New request', button: 'New request' },
		{ from: 'New request', to: 'Request sent', button: 'Send for approval' },
		{ from: 'Request sent', to: 'Approve or say no', button: 'Open the approval' },
		{ from: 'Approve or say no', to: 'Approved', button: 'Approve' },
		{ from: 'Approve or say no', to: 'Not approved', button: 'Say no' },
		{ from: 'Approved', to: 'Ready to collect', button: 'Track the order' },
	],
	map: [
		['My requests', 'New request', 'Request sent', 'Approve or say no', 'Approved', 'Ready to collect'],
		[null, null, null, 'Not approved'],
	],
	findings: [
		{
			page: 'Not approved',
			leave: true,
			title: 'A no is a dead end',
			explanation: 'People can see why, but can’t reply, change the request or take up the offer of a spare.',
			fix: 'Add “Change and send again” and “Ask Dana”.',
		},
		{
			page: 'Request sent',
			leave: false,
			title: 'Nobody knows how long this takes',
			explanation: 'The bar says it’s waiting, but not for how long.',
			fix: 'Say when Dana usually answers, and that an email will follow.',
		},
		{
			page: 'Approve or say no',
			leave: false,
			title: 'Saying no doesn’t ask for a reason',
			explanation: 'The next page shows a reason, but there’s nowhere here to write it.',
			fix: 'Ask for a short reason after “Say no”.',
		},
	],
};

/* ---------- Arbor Market: from buying to sending back ---------- */

const arbor = (basket = 'Basket (1)') => topBar([h('h3', 'Arbor Market'), row([button('Orders', 'ghost'), button(basket, 'secondary')], { name: 'Links', layout: { widthMode: 'hug', gap: 8 } })]);
const oakStool = box([h('h3', 'Your order'), p('1 × Oak stool, £64.00'), p('Delivery, £6.00'), h('h3', 'Total £70.00')], { name: 'Order summary', layout: { gap: 8, padding: [24, 24, 24, 24] } });

const MARKET: ExampleSpec = {
	slug: 'marketplace-fulfilment',
	project: 'Arbor Market',
	theme: 'nature',
	pages: [
		{
			name: 'Oak stool',
			blocks: [
				arbor('Basket (0)'),
				h('h1', 'Oak stool'),
				p('Made by Fern & Finch in Leeds. Solid oak, 45 cm tall.'),
				cards([stat('Price', '£64.00'), stat('Arrives', 'Thu 14 May'), stat('Reviews', '4.8 of 5')], 'Facts'),
				button('Buy it'),
			],
		},
		{
			name: 'Checkout',
			blocks: [
				arbor(),
				h('h2', 'Checkout'),
				row(
					[
						box([h('h3', 'Where to?'), field('Full name'), field('Address'), field('Postcode'), h('h3', 'Payment'), field('Card number'), button('Pay £70.00')], { name: 'Checkout form', layout: { padding: [24, 24, 24, 24] } }),
						oakStool,
					],
					{ name: 'Checkout', layout: { align: 'start', gap: 24 } },
				),
			],
		},
		{ name: 'Card declined', blocks: [arbor(), notice('error', 'Your card was declined', 'You haven’t been charged, and your basket is saved.'), field('Card number'), button('Try again')] },
		{
			name: 'Order placed',
			blocks: [arbor('Basket (0)'), notice('success', 'Thanks, Fern & Finch are packing it', 'We’ve emailed your receipt.'), oakStool, button('Track my order')],
		},
		{
			name: 'On its way',
			blocks: [arbor('Basket (0)'), h('h2', 'Arriving Thursday'), c('progress', { value: 75, label: 'Out for delivery' }), card('Left with a neighbour?', 'We’ll tell you which door to knock on.'), button('Something’s wrong', 'secondary')],
		},
		{
			name: 'Send it back',
			blocks: [
				arbor('Basket (0)'),
				h('h2', 'What’s wrong with it?'),
				c('select', { options: ['It’s damaged', 'It’s not what I ordered', 'I changed my mind'] }),
				filled(c('textarea', { placeholder: 'Tell Fern & Finch what happened', rows: 3 }), 'One leg arrived with a crack in it.'),
				button('Get a return label'),
			],
		},
		{ name: 'Refund on its way', blocks: [arbor('Basket (0)'), h('h2', 'Print this and drop it off'), card('Return label', 'Any post office, before 28 May.'), notice('info', '£70.00 back to your card', 'Within 3 days of it arriving.')] },
	],
	links: [
		{ from: 'Oak stool', to: 'Checkout', button: 'Buy it' },
		...either('Card accepted?', 'Checkout', 'Pay £70.00', 'Order placed', 'Card declined'),
		{ from: 'Card declined', to: 'Order placed', button: 'Try again' },
		{ from: 'Order placed', to: 'On its way', button: 'Track my order' },
		{ from: 'On its way', to: 'Send it back', button: 'Something’s wrong' },
		{ from: 'Send it back', to: 'Refund on its way', button: 'Get a return label' },
	],
	map: [
		['Oak stool', 'Checkout', 'Order placed', 'On its way', 'Send it back', 'Refund on its way'],
		[null, 'Card declined'],
	],
	findings: [
		{
			page: 'Checkout',
			leave: true,
			title: 'Delivery cost is a surprise',
			explanation: 'The product page says £64.00. The extra £6.00 first shows up here.',
			fix: 'Show the delivery cost next to the price on the product page.',
		},
		{
			page: 'Card declined',
			leave: true,
			title: 'Only one way to pay',
			explanation: 'Someone whose card is declined has to find another card or give up.',
			fix: 'Offer PayPal or a bank payment here.',
		},
		{
			page: 'Send it back',
			leave: false,
			title: 'Damaged items need a photo',
			explanation: 'The seller will ask for one, which adds a day of emails.',
			fix: 'Let people add a photo when they pick “It’s damaged”.',
		},
	],
};

/* ---------- MedSchedule: seeing a doctor ---------- */

const med = topBar([h('h3', 'MedSchedule'), avatar('Lena Ortiz')]);
const visit = box([h('h3', 'Dr Amir Haddad'), p('Tuesday 12 May, 10:20'), p('Riverside Clinic, room 4')], { name: 'Visit', layout: { gap: 8, padding: [24, 24, 24, 24] } });

const CLINIC: ExampleSpec = {
	slug: 'med-schedule',
	project: 'MedSchedule',
	theme: 'aurora',
	pages: [
		{
			name: 'Why are you coming in?',
			blocks: [
				med,
				h('h2', 'Why are you coming in?'),
				c('radio-group', { label: 'Reason', options: ['Something new', 'A check-up', 'Test results'].map((label, i) => ({ value: String(i + 1), label })) }),
				notice('warning', 'Is it an emergency?', 'Call 999 or go to your nearest A&E.'),
				button('Find a time'),
			],
		},
		{
			name: 'Pick a time',
			blocks: [
				med,
				h('h2', 'Pick a time'),
				c('select', { options: ['In person', 'By video'] }),
				cards(
					[
						['Dr Amir Haddad', 'Tue 12 May, 10:20', 'Book 10:20'],
						['Dr Grace Lin', 'Tue 12 May, 14:00', 'Book 14:00'],
						['Nurse Tom Reid', 'Wed 13 May, 09:10', 'Book 09:10'],
					].map(([who, when, action]) => stack([card(who!, when!), button(action!, 'secondary')], { name: who, layout: { gap: 8 } })),
					'Times',
				),
			],
		},
		{ name: 'That time has gone', blocks: [med, notice('warning', 'Someone just took 10:20', 'Dr Haddad is also free at 11:40 the same day.'), button('Take 11:40'), button('See all times', 'secondary')] },
		{ name: 'Your details', blocks: [med, h('h2', 'Check your details'), visit, field('Mobile number', 'tel', 'For a reminder the day before'), field('Insurance number'), button('Book this visit')] },
		{
			name: 'We can’t find your insurance',
			blocks: [med, notice('error', 'We can’t find that number', 'Check it against your card, or let us sort it out at the clinic.'), field('Insurance number'), button('Check again'), button('Sort it out at the clinic', 'secondary')],
		},
		{ name: 'You’re booked', blocks: [med, notice('success', 'You’re booked', 'We’ll text you the day before.'), visit, row([button('Check in'), button('Change or cancel', 'secondary')], { name: 'Actions' })] },
		{ name: 'Change or cancel', blocks: [med, h('h2', 'Change or cancel'), visit, p('It’s free until 10:20 on Monday.'), button('Pick another time'), button('Cancel the visit', 'destructive')] },
		{ name: 'You’re checked in', blocks: [med, h('h2', 'You’re checked in'), cards([stat('People ahead of you', '2'), stat('About', '15 minutes')], 'Wait'), p('Take a seat by room 4. We’ll call your name.')] },
	],
	links: [
		{ from: 'Why are you coming in?', to: 'Pick a time', button: 'Find a time' },
		...either('Still free?', 'Pick a time', 'Book 10:20', 'Your details', 'That time has gone'),
		{ from: 'That time has gone', to: 'Your details', button: 'Take 11:40' },
		...either('Insurance found?', 'Your details', 'Book this visit', 'You’re booked', 'We can’t find your insurance'),
		{ from: 'We can’t find your insurance', to: 'You’re booked', button: 'Sort it out at the clinic' },
		{ from: 'You’re booked', to: 'You’re checked in', button: 'Check in' },
		{ from: 'You’re booked', to: 'Change or cancel', button: 'Change or cancel' },
	],
	map: [
		['Why are you coming in?', 'Pick a time', 'Your details', 'You’re booked', 'You’re checked in'],
		[null, 'That time has gone', 'We can’t find your insurance', 'Change or cancel'],
	],
	findings: [
		{
			page: 'Your details',
			leave: true,
			title: 'People don’t know their insurance number',
			explanation: 'It’s on a card that’s probably at home, and there’s no way past the box.',
			fix: 'Let people skip it and bring the card with them.',
		},
		{
			page: 'Pick a time',
			leave: false,
			title: 'Only three times to pick from',
			explanation: 'Someone who works in the day can’t look for evenings or next week.',
			fix: 'Add “Show more times” and a way to pick the day.',
		},
		{
			page: 'You’re booked',
			leave: false,
			title: 'Check in shows days too early',
			explanation: 'Checking in only makes sense at the clinic, but it’s the main button.',
			fix: 'Lead with “Add to calendar” until the day of the visit.',
		},
	],
};

/* ---------- Northstar: the first five minutes ---------- */

const north = (current: string, content: BlockTree[]) => withSideMenu(content, { product: 'Northstar', labels: ['Overview', 'Goals', 'Team'], current, person: 'Sofia Marin' });

const ONBOARDING: ExampleSpec = {
	slug: 'saas-onboarding',
	project: 'Northstar',
	theme: 'nebula',
	pages: [
		{
			name: 'Homepage',
			blocks: [
				siteHeader('Northstar', ['Product', 'Prices']),
				stack([h('h1', 'Goals your team will look at'), p('Set three goals, see how they’re going every Monday.'), button('Start free')], { name: 'Hero', layout: { padding: [40, 0, 40, 0] } }),
				cards([stat('Teams', '4,200'), stat('Goals reached', '61%'), stat('Set up in', '5 min')], 'Proof'),
			],
		},
		{ name: 'Create account', blocks: [simpleHeader('Northstar'), form('Register form', [h('h2', 'Create your account'), field('Work email', 'email'), field('Password', 'password', 'At least 8 characters'), button('Create account')])] },
		{ name: 'Email already used', blocks: [simpleHeader('Northstar'), form('Email taken', [notice('warning', 'You already have an account', 'sofia@example.com is signed up.'), button('Sign in instead'), button('Forgot password?', 'ghost')])] },
		{
			name: 'Your first goal',
			blocks: [simpleHeader('Northstar'), c('progress', { value: 50, label: 'Step 1 of 2' }), form('Goal form', [h('h2', 'What do you want to reach?'), filled(field('Goal', 'text', 'For example: 100 paying customers'), '100 paying customers'), datePicker('By when'), button('Next')])],
		},
		{ name: 'Invite your team', blocks: [simpleHeader('Northstar'), c('progress', { value: 90, label: 'Step 2 of 2' }), form('Invite form', [h('h2', 'Who’s helping?'), filled(c('textarea', { placeholder: 'Emails, one per line', rows: 3 }), 'leo@example.com'), button('Send invites')])] },
		{
			name: 'Overview',
			blocks: north('Overview', [
				title('Good morning, Sofia', button('Add a goal')),
				cards([stat('Paying customers', '12', '+3 this week'), stat('Goal', '100'), stat('Days left', '84')], 'Stats'),
				box([h('h3', 'This week'), row([avatar('Leo Park'), p('Leo joined the team')], { name: 'Update', stackOnPhone: false })], { name: 'This week' }),
			]),
		},
	],
	links: [
		{ from: 'Homepage', to: 'Create account', button: 'Start free' },
		...either('Already has an account?', 'Create account', 'Create account', 'Email already used', 'Your first goal'),
		{ from: 'Email already used', to: 'Overview', button: 'Sign in instead' },
		{ from: 'Your first goal', to: 'Invite your team', button: 'Next' },
		{ from: 'Invite your team', to: 'Overview', button: 'Send invites' },
	],
	map: [
		['Homepage', 'Create account', 'Your first goal', 'Invite your team', 'Overview'],
		[null, 'Email already used'],
	],
	findings: [
		{
			page: 'Invite your team',
			leave: true,
			title: 'You can’t skip inviting people',
			explanation: 'Most people want to look around by themselves before they bring colleagues in.',
			fix: 'Add “Skip for now”, and ask again once there’s a goal to show.',
		},
		{
			page: 'Your first goal',
			leave: false,
			title: 'A blank box is a hard start',
			explanation: 'People have to invent a goal before they’ve seen what one looks like here.',
			fix: 'Offer three common goals to pick from.',
		},
	],
};

/* ---------- ReserveKit: booking a studio ---------- */

const studio = topBar([h('h3', 'ReserveKit'), button('My bookings', 'secondary')]);
const slot = box([h('h3', 'Studio B'), p('Tomorrow, 10:00 to 12:00'), h('h3', '£48.00')], { name: 'Booking', layout: { gap: 8, padding: [24, 24, 24, 24] } });

const BOOKING: ExampleSpec = {
	slug: 'commerce-booking',
	project: 'ReserveKit',
	theme: 'retro',
	pages: [
		{
			name: 'Studios',
			blocks: [
				studio,
				h('h1', 'Find a room to make noise in'),
				cards(
					[
						['Studio A', 'Drums and two amps. £30 an hour.'],
						['Studio B', 'Piano and good light. £24 an hour.'],
						['Studio C', 'Small and quiet. £16 an hour.'],
					].map(([name, body]) => stack([card(name!, body!), button(`See ${name}`, 'secondary')], { name, layout: { gap: 8 } })),
					'Studios',
				),
			],
		},
		{ name: 'Studio B', blocks: [studio, h('h2', 'Studio B'), p('A piano, good light, and room for six people.'), row([datePicker('Day and start time', true), filled(c('combobox', { label: 'How long', placeholder: 'Pick one', options: ['1 hour', '2 hours', '3 hours'] }), '2 hours')], { name: 'When', layout: { align: 'end' } }), button('Hold this time')] },
		{ name: 'Time taken', blocks: [studio, notice('warning', 'Someone just took that time', 'Studio B is free from 16:00 that day, or try another room.'), button('Pick another time')] },
		{ name: 'Pay', blocks: [studio, notice('info', 'We’re holding it for 10 minutes', 'Pay before 14:32 to keep it.'), slot, field('Email', 'email', 'For your door code'), field('Card number'), button('Pay £48.00')] },
		{ name: 'Booked', blocks: [studio, notice('success', 'Studio B is yours', 'Your door code is in your email.'), slot, card('Good to know', 'The door is on Mill Lane, next to the bakery.')] },
	],
	links: [
		{ from: 'Studios', to: 'Studio B', button: 'See Studio B' },
		...either('Is it free?', 'Studio B', 'Hold this time', 'Pay', 'Time taken'),
		{ from: 'Time taken', to: 'Studio B', button: 'Pick another time' },
		{ from: 'Pay', to: 'Booked', button: 'Pay £48.00' },
	],
	map: [
		['Studios', 'Studio B', 'Pay', 'Booked'],
		[null, 'Time taken'],
	],
	findings: [
		{
			page: 'Studio B',
			leave: true,
			title: 'You have to guess when it’s free',
			explanation: 'People pick a time, then find out it’s taken, then try again.',
			fix: 'Show the free times for the day and let people tap one.',
		},
		{
			page: 'Booked',
			leave: false,
			title: 'No way to change it from here',
			explanation: 'Plans change, and this page doesn’t say how to move or cancel.',
			fix: 'Add “Change or cancel” and say until when it’s free.',
		},
	],
};

export type ExampleInfo = { slug: string; title: string; body: string; tag: string; load: () => Example };

const once = (spec: ExampleSpec) => {
	let built: Example | undefined;
	return () => (built ??= buildExample(spec));
};
const socialQueue = once(SOCIAL_QUEUE);

export const EXAMPLES: ExampleInfo[] = [
	{ slug: 'find-a-walk', title: 'Find a walk', body: 'The journey from the homepage, from searching to booking a guide.', tag: 'Start here', load: () => TRAILHEAD },
	{ slug: 'journey-review', title: 'Social queue', body: 'Sign in with an emailed code, write a post, and see it in the queue.', tag: 'Sign-in', load: socialQueue },
	{ slug: 'marketplace-fulfilment', title: 'Arbor Market', body: 'Buying a stool, a declined card, and sending it back.', tag: 'Shop', load: once(MARKET) },
	{ slug: 'med-schedule', title: 'MedSchedule', body: 'Booking a doctor, when the time’s gone or the insurance number is wrong.', tag: 'Appointments', load: once(CLINIC) },
	{ slug: 'b2b-workspace', title: 'LatticeDesk', body: 'Asking to buy something at work, and the manager who says yes or no.', tag: 'Work tool', load: once(APPROVALS) },
	{ slug: 'saas-onboarding', title: 'Northstar', body: 'The first five minutes: an account, a goal and a team.', tag: 'Getting started', load: once(ONBOARDING) },
	{ slug: 'commerce-booking', title: 'ReserveKit', body: 'Booking a studio by the hour, with a loop when the time is taken.', tag: 'Booking', load: once(BOOKING) },
];

/** What someone sees when they open a share link. */
export const loadSharedExample = socialQueue;
