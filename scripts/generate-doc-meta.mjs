#!/usr/bin/env node
/**
 * Generates prototype/src/components/library/doc-meta.ts from doc-example-spec.json
 */
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const spec = JSON.parse(
	readFileSync(path.join(root, 'prototype/src/components/library/doc-example-spec.json'), 'utf8'),
);

const CATEGORY_TOKENS = {
	Display: ['--bf-theme-surface-1', '--bf-theme-text', '--bf-theme-border-color'],
	Actions: ['--bf-theme-primary', '--bf-theme-primary-fg', '--bf-theme-radius-md'],
	Forms: ['--bf-theme-border-color', '--bf-theme-surface-1', '--bf-theme-focus-ring'],
	Feedback: ['--bf-theme-alert-bg', '--bf-theme-alert-border-color', '--bf-theme-surface-1'],
	Overlays: ['--bf-theme-surface-2', '--bf-theme-shadow-lg', '--bf-theme-border-color'],
	Navigation: ['--bf-theme-text', '--bf-theme-surface-1', '--bf-theme-primary'],
	'Data display': ['--bf-theme-surface-1', '--bf-theme-text-muted', '--bf-theme-border-color'],
	'Date & time': ['--bf-theme-surface-1', '--bf-theme-primary', '--bf-theme-border-color'],
};

/** Slug -> category from registry (static map) */
const SLUG_CATEGORY = {
	alert: 'Feedback',
	badge: 'Display',
	button: 'Actions',
	card: 'Display',
	checkbox: 'Forms',
	switch: 'Forms',
	field: 'Forms',
	input: 'Forms',
	textarea: 'Forms',
	select: 'Forms',
	slider: 'Forms',
	'radio-group': 'Forms',
	multiselect: 'Forms',
	combobox: 'Forms',
	modal: 'Overlays',
	drawer: 'Overlays',
	tooltip: 'Overlays',
	popover: 'Overlays',
	'dropdown-menu': 'Overlays',
	tabs: 'Navigation',
	breadcrumbs: 'Navigation',
	pagination: 'Navigation',
	accordion: 'Navigation',
	toast: 'Feedback',
	progress: 'Feedback',
	spinner: 'Feedback',
	skeleton: 'Feedback',
	avatar: 'Data display',
	table: 'Data display',
	'empty-state': 'Data display',
	'stat-card': 'Data display',
	calendar: 'Date & time',
	datepicker: 'Date & time',
};

const OVERVIEW = {
	alert: 'Alerts communicate important feedback inline, success, warnings, errors, or neutral info, without blocking the whole page.',
	badge: 'Badges label status, counts, and metadata in compact chips.',
	button: 'Buttons trigger actions with clear hierarchy across primary, secondary, ghost, and destructive styles.',
	card: 'Cards group related content with optional titles, footers, and elevation.',
	tabs: 'Tabs organize peer views at the same level of hierarchy with keyboard support.',
	accordion: 'Accordions reveal progressive disclosure for FAQs and dense settings.',
	combobox: 'Comboboxes combine typeahead filtering with a single selection list.',
	multiselect: 'MultiSelect collects many values with removable chips and an add control.',
};

/** Hand-written guidance per component; falls back to the generic text above when missing. */
const GUIDE = {
	badge: {
		overview: 'Badges label status, counts and metadata in a compact chip.',
		whenToUse: 'Use beside a title or in a table cell to show state at a glance. For messages that need reading, use Alert.',
		dosDonts: [
			{ do: 'Keep the text to a word or two.', dont: 'Make badges look like buttons; they aren’t clickable.' },
			{ do: 'Use the same variant for the same status everywhere.', dont: 'Rely on colour alone; the text should carry the meaning.' },
		],
	},
	button: {
		overview: 'Buttons trigger actions, with primary, secondary, ghost and destructive styles to show their weight.',
		whenToUse: 'Use for actions. To go to another page, use a link.',
		dosDonts: [
			{ do: 'Use one primary button per area, labelled with a verb ("Save changes").', dont: 'Put several primary buttons side by side.' },
			{ do: 'Use loading while an action is in progress, so it can’t be pressed twice.', dont: 'Disable a button without explaining why nearby.' },
		],
	},
	card: {
		overview: 'Cards group related content with an optional title and footer.',
		whenToUse: 'Use to separate items in a list or dashboard. For page sections, plain headings are often enough.',
		dosDonts: [
			{ do: 'Keep one idea per card.', dont: 'Nest cards inside cards.' },
			{ do: 'Use elevated sparingly, for the thing that matters most.', dont: 'Make the whole card clickable and also put buttons inside it.' },
		],
	},
	field: {
		overview: 'Field is a labelled text input with a hint and an error message, wired together for screen readers.',
		whenToUse: 'Use for text inputs in forms. For a compact control with no visible label, like search, use Input.',
		dosDonts: [
			{ do: 'Use a hint for format or privacy notes.', dont: 'Put instructions in the placeholder.' },
			{ do: 'Say how to fix an error ("Enter a valid email address").', dont: 'Show errors before people have finished typing.' },
		],
	},
	select: {
		overview: 'Select picks one value from a list in a popover, with full keyboard support.',
		whenToUse: 'Use for longer lists of options. For two to six options people should compare, use RadioGroup.',
		dosDonts: [
			{ do: 'Order options logically (alphabetically, or most common first).', dont: 'Use a select for actions; that is DropdownMenu.' },
			{ do: 'Disable options that aren’t available and say why nearby.', dont: 'Use a select with only two options.' },
		],
	},
	combobox: {
		overview: 'Combobox lets people type to filter a list, then pick one value.',
		whenToUse: 'Use when the list is long enough that searching beats scrolling, like countries or repositories.',
		dosDonts: [
			{ do: 'Give it a visible label, or aria-label when it must be compact.', dont: 'Use it for a handful of options; use Select or RadioGroup.' },
			{ do: 'Keep the value in state when other fields depend on it.', dont: 'Let people type values that aren’t in the list unless you handle them.' },
		],
	},
	multiselect: {
		overview: 'MultiSelect collects several values as removable chips, with a control to add more.',
		whenToUse: 'Use for tags and other lists where people pick any number of items from a set.',
		dosDonts: [
			{ do: 'Let people remove chips with the × button.', dont: 'Use it when only one value is allowed.' },
			{ do: 'Label it, so the chips have context.', dont: 'Offer so many options that people can’t find them without search.' },
		],
	},
	tooltip: {
		overview: 'Tooltips show a short hint on hover or focus, such as the name of an icon-only button.',
		whenToUse: 'Use for brief labels and hints. Anything people need to read or interact with belongs in a Popover or on the page.',
		dosDonts: [
			{ do: 'Keep it to a short phrase.', dont: 'Put links or buttons inside a tooltip.' },
			{ do: 'Use it to name icon-only buttons.', dont: 'Hide information people need to complete a task.' },
		],
	},
	popover: {
		overview: 'Popover opens a small panel anchored to a button, for extra details or quick actions.',
		whenToUse: 'Use for supplementary content people choose to see. For a focused task, use Modal.',
		dosDonts: [
			{ do: 'Keep content short and related to the trigger.', dont: 'Put whole forms in a popover.' },
			{ do: 'Let Escape and clicking away close it.', dont: 'Open popovers on hover; use a tooltip for that.' },
		],
	},
	checkbox: {
		overview: 'Checkboxes turn independent options on or off. Each one stands alone, so several can be ticked at once.',
		whenToUse: 'Use for yes/no choices and lists where any number can be picked. Use RadioGroup when only one may be picked, and Switch for settings that apply instantly.',
		dosDonts: [
			{ do: 'Write labels as positive statements ("Email me updates").', dont: 'Use negative labels people have to untick ("Don’t email me").' },
			{ do: 'Group related checkboxes in a fieldset with a legend.', dont: 'Use a single checkbox to switch between two different things.' },
		],
	},
	switch: {
		overview: 'Switches turn a setting on or off and take effect immediately, like a light switch.',
		whenToUse: 'Use for settings that apply straight away. If the change only happens after a Save button, use a Checkbox instead.',
		dosDonts: [
			{ do: 'Label the setting, not the state ("Email alerts", not "On").', dont: 'Make people press Save after flipping a switch.' },
			{ do: 'Show the effect of the switch nearby when you can.', dont: 'Use a switch to pick between two unrelated options.' },
		],
	},
	input: {
		overview: 'Input is a single-line text field built on React Aria’s TextField, with an error state.',
		whenToUse: 'Use on its own for compact controls such as search. In forms, use Field, which adds the label, hint and error message.',
		dosDonts: [
			{ do: 'Give a standalone input an aria-label.', dont: 'Rely on placeholder text as the only label.' },
			{ do: 'Use the right type (email, search, password) for better keyboards.', dont: 'Mark an input invalid without saying what is wrong.' },
		],
	},
	textarea: {
		overview: 'Textarea collects longer, multi-line text such as comments, descriptions and feedback.',
		whenToUse: 'Use when the answer might run to more than a line. For a single line, use Input or Field.',
		dosDonts: [
			{ do: 'Size it with rows to match the expected length.', dont: 'Hide a character limit until people hit it.' },
			{ do: 'Use readOnly for text people should copy but not edit.', dont: 'Use a textarea for short values like names.' },
		],
	},
	slider: {
		overview: 'Slider picks a number from a range by dragging, with the value shown beside it.',
		whenToUse: 'Use when the exact number matters less than the rough amount, like volume or a discount. For exact numbers, use an Input with type="number".',
		dosDonts: [
			{ do: 'Show the current value, and use step for sensible increments.', dont: 'Use a slider for values people need to type exactly.' },
			{ do: 'Label what the number means, including units.', dont: 'Use huge ranges where one pixel jumps many values.' },
		],
	},
	'radio-group': {
		overview: 'RadioGroup lets people pick exactly one option from a short list.',
		whenToUse: 'Use for two to about six options that people should compare side by side. For longer lists, use Select.',
		dosDonts: [
			{ do: 'Pre-select the most common option when there is a safe default.', dont: 'Use radios for options that can be combined; use checkboxes.' },
			{ do: 'Give the group an aria-label or a visible heading.', dont: 'Put more than about six options in one group.' },
		],
	},
	modal: {
		overview: 'Modal opens a focused dialog over the page and keeps focus inside until it closes.',
		whenToUse: 'Use for short tasks and confirmations that need attention before people continue. For longer side tasks, use Drawer.',
		dosDonts: [
			{ do: 'Open it from the action it relates to, and name the action on its buttons.', dont: 'Open modals without people asking for them.' },
			{ do: 'Let Escape and a Cancel button close it.', dont: 'Put long forms or multi-step flows in a modal.' },
		],
	},
	drawer: {
		overview: 'Drawer slides a panel in from the edge of the screen for secondary work, keeping the page behind it in view.',
		whenToUse: 'Use for filters, details about a row, and navigation on small screens. For short confirmations, use Modal.',
		dosDonts: [
			{ do: 'Open it from a clearly labelled button.', dont: 'Stack drawers on top of drawers.' },
			{ do: 'Use side="left" for navigation and the right for details.', dont: 'Hide primary actions in a drawer.' },
		],
	},
	'dropdown-menu': {
		overview: 'DropdownMenu shows a list of actions behind a button, with full keyboard support.',
		whenToUse: 'Use to group secondary actions, such as row actions or an account menu. To choose a value, use Select instead.',
		dosDonts: [
			{ do: 'Use short verbs for items ("Rename", "Delete").', dont: 'Put the only way to do a primary action inside a menu.' },
			{ do: 'Disable unavailable items rather than hiding them, when that explains more.', dont: 'Use a menu to pick a value; that is Select.' },
		],
	},
	tabs: {
		overview: 'Tabs switch between related views at the same level, with arrow-key navigation between tabs.',
		whenToUse: 'Use when content splits into peer sections people move between. Don’t use tabs for steps in a sequence.',
		dosDonts: [
			{ do: 'Keep tab labels short and parallel.', dont: 'Use tabs for a step-by-step flow.' },
			{ do: 'Control the value when the open tab should live in the URL.', dont: 'Put more than about six tabs in one row.' },
		],
	},
	breadcrumbs: {
		overview: 'Breadcrumbs show where the current page sits in the hierarchy and link back up it.',
		whenToUse: 'Use on pages two or more levels deep. The last item is the current page and is not a link.',
		dosDonts: [
			{ do: 'Give each trail an aria-label when a page has more than one navigation.', dont: 'Use breadcrumbs instead of main navigation.' },
			{ do: 'Use the same names as the pages’ headings.', dont: 'Make the current page a link.' },
		],
	},
	pagination: {
		overview: 'Pagination moves between pages of results. It is controlled: you keep the current page in state.',
		whenToUse: 'Use for long, ordered lists where people need to jump between pages. For feeds, consider loading more instead.',
		dosDonts: [
			{ do: 'Show which results are on screen ("21 to 30 of 50").', dont: 'Forget onPageChange; the buttons do nothing without it.' },
			{ do: 'Name it with aria-label when a page has more than one.', dont: 'Paginate lists short enough to show in full.' },
		],
	},
	accordion: {
		overview: 'Accordions reveal content section by section, for FAQs and dense settings.',
		whenToUse: 'Use when people only need some of the content. If they need all of it, show it all.',
		dosDonts: [
			{ do: 'Write titles that answer "what’s in here?".', dont: 'Hide content people need to finish a task.' },
			{ do: 'Open the most useful section first, or none.', dont: 'Nest accordions inside accordions.' },
		],
	},
	toast: {
		overview: 'Toasts confirm that something happened, briefly and without interrupting.',
		whenToUse: 'Use for quick confirmations and failures after an action. For problems people must fix, use Alert near the problem.',
		dosDonts: [
			{ do: 'Say what happened, and for failures what to do next.', dont: 'Put the only copy of important information in a toast.' },
			{ do: 'Remove it after a few seconds.', dont: 'Show several toasts at once for one action.' },
		],
	},
	progress: {
		overview: 'Progress shows how far along a task is. The bar is named by its label for screen readers.',
		whenToUse: 'Use when you know how much is done. When you don’t, use Spinner.',
		dosDonts: [
			{ do: 'Name the task ("Uploading 3 files").', dont: 'Use a progress bar for an unknown duration.' },
			{ do: 'Use max for counts, like steps.', dont: 'Let the bar jump backwards.' },
		],
	},
	spinner: {
		overview: 'Spinner shows that something is loading when you don’t know how long it will take.',
		whenToUse: 'Use for short waits of unknown length. For known progress, use Progress; for whole layouts, use Skeleton.',
		dosDonts: [
			{ do: 'Label it with what is loading.', dont: 'Show a spinner for less than about half a second.' },
			{ do: 'Use Button’s loading state inside buttons.', dont: 'Cover a whole page with a spinner when a Skeleton would hold the layout.' },
		],
	},
	skeleton: {
		overview: 'Skeleton holds the shape of content while it loads, so the page doesn’t jump when it arrives.',
		whenToUse: 'Use for content with a known layout, like lists and cards. For short actions, use Spinner.',
		dosDonts: [
			{ do: 'Match the skeleton to the real layout.', dont: 'Leave skeletons up when loading has failed; show an error.' },
			{ do: 'Announce the loaded content with an aria-live region.', dont: 'Use skeletons for content that loads instantly.' },
		],
	},
	avatar: {
		overview: 'Avatar shows a person or team as a photo, or as initials when there is no photo.',
		whenToUse: 'Use beside names in lists, comments and account menus.',
		dosDonts: [
			{ do: 'Show the name in text nearby in lists.', dont: 'Use an avatar as the only way to identify someone.' },
			{ do: 'Use one size per list.', dont: 'Stretch photos; use the size prop.' },
		],
	},
	table: {
		overview: 'Table lays out data in columns and rows. Pass columns and rows; cells can hold any React content.',
		whenToUse: 'Use for data people compare across rows. For a few facts about one thing, use a list instead.',
		dosDonts: [
			{ do: 'Give the table a caption, and right-align numbers with align="end".', dont: 'Use tables for page layout.' },
			{ do: 'Explain empty tables with emptyMessage.', dont: 'Leave an empty table with only its headers.' },
		],
	},
	'empty-state': {
		overview: 'EmptyState fills the space where a list would be when there is nothing to show, and offers a next step.',
		whenToUse: 'Use on first run, after a search with no results, and when everything is done.',
		dosDonts: [
			{ do: 'Say why it is empty and offer one clear action.', dont: 'Show a bare "No data".' },
			{ do: 'Celebrate empty when it is good news.', dont: 'Offer several competing actions.' },
		],
	},
	'stat-card': {
		overview: 'StatCard highlights one number with its label and change, coloured by trend.',
		whenToUse: 'Use at the top of dashboards for the few numbers that matter most.',
		dosDonts: [
			{ do: 'Set trend so falls aren’t shown in green.', dont: 'Rely on colour alone; say the change in words too.' },
			{ do: 'Say what the change is compared to ("vs last week").', dont: 'Show so many stats that none stands out.' },
		],
	},
	calendar: {
		overview: 'Calendar is a date grid built on React Aria, with full keyboard navigation.',
		whenToUse: 'Use when people need to see days in context, like availability. For typing a known date, use DatePicker.',
		dosDonts: [
			{ do: 'Block unavailable dates with isDateUnavailable.', dont: 'Make people guess why a date can’t be picked.' },
			{ do: 'Give it an aria-label that says what the date is for.', dont: 'Use a calendar for dates far in the past, like a birthday.' },
		],
	},
	datepicker: {
		overview: 'DatePicker is a typed date field with a calendar popover, built on React Aria.',
		whenToUse: 'Use for picking a single date in forms. People can type it or pick it.',
		dosDonts: [
			{ do: 'Label the field with what the date is for.', dont: 'Force people through the calendar for dates they already know.' },
			{ do: 'Use isRequired and minValue/maxValue to validate.', dont: 'Ask for a date format in the label; the field handles it.' },
		],
	},
};

function titleCase(slug) {
	return slug
		.split('-')
		.map((w) => w.charAt(0).toUpperCase() + w.slice(1))
		.join(' ');
}

/** @type {Record<string, object>} */
const meta = {};

for (const slug of Object.keys(spec)) {
	const samples = spec[slug].samples;
	const category = SLUG_CATEGORY[slug] ?? 'Display';
	const name = slug === 'radio-group' ? 'Radio group' : slug === 'empty-state' ? 'Empty state' : slug === 'stat-card' ? 'Stat card' : slug === 'dropdown-menu' ? 'Dropdown menu' : titleCase(slug);
	meta[slug] = {
		overview:
			GUIDE[slug]?.overview ??
			OVERVIEW[slug] ??
			`${name} is part of Bareframe’s accessible React kit, styled with \`--bf-theme-*\` tokens and React Aria where appropriate.`,
		whenToUse:
			GUIDE[slug]?.whenToUse ??
			(slug === 'toast'
				? 'Use for transient global notices; prefer Alert for inline contextual feedback.'
				: `Use ${name.toLowerCase()} when the pattern matches your layout and accessibility needs.`),
		docExamples: samples.map((s) => ({
			title: s.title,
			file: s.file,
			description: s.description,
		})),
		dosDonts: GUIDE[slug]?.dosDonts ?? [
			{
				do: `Keep ${name.toLowerCase()} usage consistent with surrounding typography and spacing tokens.`,
				dont: 'Hard-code colors that bypass theme variables.',
			},
			{
				do: 'Provide visible labels and keyboard paths for interactive controls.',
				dont: 'Rely on placeholder text alone for critical context.',
			},
		],
		themeTokens: CATEGORY_TOKENS[category] ?? CATEGORY_TOKENS.Display,
	};
}

const out = `/** Auto-generated by scripts/generate-doc-meta.mjs, do not edit manually. */
import type { DocExample, DosDont } from './types';

export type DocMeta = {
	overview: string;
	whenToUse: string;
	docExamples: DocExample[];
	dosDonts: DosDont[];
	themeTokens: string[];
};

export const DOC_META: Record<string, DocMeta> = ${JSON.stringify(meta, null, '\t')} as Record<string, DocMeta>;
`;

writeFileSync(path.join(root, 'prototype/src/components/library/doc-meta.ts'), out);
console.log('Wrote doc-meta.ts for', Object.keys(meta).length, 'components');
