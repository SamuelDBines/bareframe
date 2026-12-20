import type { ComponentType, ReactNode } from 'react';
import * as Bf from '@bareframe/react';
import { DOC_META } from './doc-meta';
import GENERATED_PROPS from './generated-props.json';
import type { ComponentRegistryEntry } from './types';
import {
	CheckboxDocPreview,
	DrawerDocPreview,
	ModalDocPreview,
	PaginationDocPreview,
	PopoverDocPreview,
	RadioGroupDocPreview,
	SliderDocPreview,
	SwitchDocPreview,
	ToastDocPreview,
	TooltipDocPreview,
} from '../../pages/components/docs/DocComponentPreview';

function render(Component: ComponentType<any>, props: Record<string, unknown>): ReactNode {
	return <Component {...props} />;
}

const commonInteraction: import('./types').PropControl = {
	prop: '__interaction',
	label: 'Preview state',
	kind: 'interaction',
	options: ['default', 'hover', 'focus', 'disabled', 'loading', 'dismiss'],
};

export const COMPONENT_REGISTRY: ComponentRegistryEntry[] = [
	{
		slug: 'alert',
		name: 'Alert',
		overview:
			'Alerts communicate important feedback inline, success, warnings, errors, or neutral info, without blocking the whole page.',
		description: 'Inline feedback for success, warning, and error states.',
		whenToUse: 'Use for page-level or section-level status after an action. Prefer Toast for transient global notices.',
		category: 'Feedback',
		status: 'stable',
		variants: ['info', 'success', 'warning', 'error'],
		props: [
			{ name: 'variant', type: "'info' | 'success' | 'warning' | 'error'", default: 'info', description: 'Visual tone' },
			{ name: 'title', type: 'string', description: 'Optional heading' },
			{ name: 'children', type: 'ReactNode', description: 'Alert body' },
			{ name: 'dismissible', type: 'boolean', default: 'false', description: 'Show dismiss control' },
			{ name: 'action', type: 'ReactNode', description: 'Optional inline action' },
		],
		defaultProps: {
			variant: 'info',
			title: 'Heads up',
			children: 'Your theme variables drive alert surfaces too.',
			dismissible: false,
		},
		controls: [
			{ prop: 'variant', label: 'Variant', kind: 'select', options: ['info', 'success', 'warning', 'error'] },
			{ prop: 'title', label: 'Title', kind: 'text' },
			{ prop: 'children', label: 'Message', kind: 'textarea' },
			{ prop: 'dismissible', label: 'Dismissible', kind: 'boolean' },
			commonInteraction,
		],
		render: (p) => render(Bf.Alert, p),
		examples: [
			{ title: 'Success', props: { variant: 'success', title: 'Saved', children: 'Your profile was updated.' } },
			{ title: 'Error', props: { variant: 'error', title: 'Failed', children: 'Could not reach the server.' } },
		],
		docExamples: [
			{ title: 'With action', file: 'with-action', description: 'Pair an alert with a secondary action.' },
			{ title: 'Dismissible', file: 'dismissible', description: 'Let people close non-critical messages.' },
			{ title: 'Form error', file: 'form-error', description: 'Summarize validation failures above a form.' },
			{ title: 'Stacked alerts', file: 'stack', description: 'Multiple alerts in a vertical stack.' },
		],
		dosDonts: [
			{ do: 'Keep messages short and actionable.', dont: 'Stack many alerts on one screen.' },
			{ do: 'Use error variant for blocking issues.', dont: 'Use alerts for marketing banners.' },
		],
		themeTokens: ['--bf-theme-alert-bg', '--bf-theme-alert-border-color', '--bf-theme-surface-1'],
		a11y: {
			summary: 'Uses role="alert" for important messages. Dismiss button has an accessible name.',
			keyboard: ['Tab moves focus to the dismiss button when visible.'],
			roles: ['alert'],
		},
	},
	{
		slug: 'badge',
		name: 'Badge',
		description: 'Compact labels for counts and status.',
		category: 'Display',
		status: 'stable',
		variants: ['default', 'success', 'warning', 'outline', 'error'],
		props: [
			{ name: 'variant', type: 'string', default: 'default', description: 'Color style' },
			{ name: 'size', type: "'sm' | 'md'", default: 'md', description: 'Size scale' },
			{ name: 'children', type: 'ReactNode', description: 'Badge text' },
		],
		defaultProps: { variant: 'default', size: 'md', children: 'Stable' },
		controls: [
			{ prop: 'variant', label: 'Variant', kind: 'select', options: ['default', 'success', 'warning', 'outline', 'error'] },
			{ prop: 'size', label: 'Size', kind: 'select', options: ['sm', 'md'] },
			{ prop: 'children', label: 'Label', kind: 'text' },
			commonInteraction,
		],
		render: (p) => render(Bf.Badge, p),
		examples: [{ title: 'Outline', props: { variant: 'outline', children: 'Beta' } }],
		a11y: { summary: 'Decorative when adjacent to descriptive text; use visible labels for status alone.' },
	},
	{
		slug: 'button',
		name: 'Button',
		description: 'Primary actions with multiple visual weights.',
		category: 'Actions',
		status: 'stable',
		variants: ['primary', 'secondary', 'ghost', 'destructive'],
		props: [
			{ name: 'variant', type: 'string', default: 'primary', description: 'Button style' },
			{ name: 'size', type: "'sm' | 'md' | 'lg'", default: 'md', description: 'Padding scale' },
			{ name: 'disabled', type: 'boolean', default: 'false', description: 'Disable interaction' },
			{ name: 'loading', type: 'boolean', default: 'false', description: 'Show loading spinner' },
			{ name: 'children', type: 'ReactNode', description: 'Button label' },
		],
		defaultProps: { variant: 'primary', size: 'md', children: 'Save changes', disabled: false, loading: false },
		controls: [
			{ prop: 'variant', label: 'Variant', kind: 'select', options: ['primary', 'secondary', 'ghost', 'destructive'] },
			{ prop: 'size', label: 'Size', kind: 'select', options: ['sm', 'md', 'lg'] },
			{ prop: 'children', label: 'Label', kind: 'text' },
			{ prop: 'disabled', label: 'Disabled', kind: 'boolean' },
			{ prop: 'loading', label: 'Loading', kind: 'boolean' },
			commonInteraction,
		],
		render: (p) => render(Bf.Button, p),
		examples: [
			{ title: 'Destructive', props: { variant: 'destructive', children: 'Delete' } },
			{ title: 'Loading', props: { loading: true, children: 'Saving…' } },
		],
		a11y: {
			summary: 'Native button with visible focus ring from theme tokens.',
			keyboard: ['Enter and Space activate', 'Tab moves focus'],
		},
	},
	{
		slug: 'card',
		name: 'Card',
		description: 'Grouped content with optional header and footer.',
		category: 'Layout',
		status: 'stable',
		variants: ['elevated', 'outlined', 'ghost'],
		props: [
			{ name: 'variant', type: 'string', default: 'outlined', description: 'Surface style' },
			{ name: 'title', type: 'string', description: 'Card title' },
			{ name: 'footer', type: 'string', description: 'Optional footer' },
			{ name: 'children', type: 'ReactNode', description: 'Card body' },
		],
		defaultProps: {
			variant: 'outlined',
			title: 'Weekly summary',
			children: 'Usage is up compared to last week.',
			footer: 'Updated 2m ago',
		},
		controls: [
			{ prop: 'variant', label: 'Variant', kind: 'select', options: ['elevated', 'outlined', 'ghost'] },
			{ prop: 'title', label: 'Title', kind: 'text' },
			{ prop: 'footer', label: 'Footer', kind: 'text' },
			{ prop: 'children', label: 'Body', kind: 'textarea' },
			commonInteraction,
		],
		render: (p) => render(Bf.Card, p),
		examples: [{ title: 'Elevated', props: { variant: 'elevated', footer: '' } }],
		a11y: { summary: 'Use semantic headings inside cards for screen reader structure.' },
	},
	{
		slug: 'checkbox',
		name: 'Checkbox',
		description: 'Binary choice with accessible labeling.',
		category: 'Forms',
		status: 'stable',
		variants: ['default'],
		props: [
			{ name: 'checked', type: 'boolean', description: 'Checked state' },
			{ name: 'label', type: 'string', description: 'Visible label' },
		],
		defaultProps: { label: 'Email me product updates', checked: true },
		controls: [
			{ prop: 'label', label: 'Label', kind: 'text' },
			{ prop: 'checked', label: 'Checked', kind: 'boolean' },
			commonInteraction,
		],
		render: (p) => <CheckboxDocPreview {...p} />,
		examples: [{ title: 'Unchecked', props: { checked: false } }],
		a11y: { summary: 'Label wraps control; Space toggles when focused.', keyboard: ['Space toggles'] },
	},
	{
		slug: 'switch',
		name: 'Switch',
		description: 'Toggle a single setting on or off.',
		category: 'Forms',
		status: 'stable',
		variants: ['default'],
		props: [
			{ name: 'checked', type: 'boolean', description: 'On state' },
			{ name: 'label', type: 'string', description: 'Visible label' },
		],
		defaultProps: { label: 'Dark mode', checked: true },
		controls: [
			{ prop: 'label', label: 'Label', kind: 'text' },
			{ prop: 'checked', label: 'On', kind: 'boolean' },
			commonInteraction,
		],
		render: (p) => <SwitchDocPreview {...p} />,
		examples: [],
		a11y: { summary: 'Uses role="switch" via input type checkbox pattern.', keyboard: ['Space toggles'] },
	},
	{
		slug: 'field',
		name: 'Field',
		description: 'Label, hint, and error wrapper for form controls.',
		category: 'Forms',
		status: 'stable',
		variants: ['default'],
		props: [
			{ name: 'label', type: 'string', description: 'Field label' },
			{ name: 'hint', type: 'string', description: 'Helper text' },
			{ name: 'error', type: 'string', description: 'Error message' },
		],
		defaultProps: { label: 'Work email', hint: 'We will never share your email.' },
		controls: [
			{ prop: 'label', label: 'Label', kind: 'text' },
			{ prop: 'hint', label: 'Hint', kind: 'text' },
			{ prop: 'error', label: 'Error', kind: 'text' },
			commonInteraction,
		],
		render: (p) => {
			const { error, ...rest } = p;
			return render(Bf.Field, { ...rest, errorMessage: error });
		},
		examples: [{ title: 'With error', props: { error: 'Enter a valid email address.', hint: '' } }],
		a11y: { summary: 'Associates label with input; errors use role="alert".' },
	},
	{
		slug: 'input',
		name: 'Input',
		description: 'Text input with sizes and validation states.',
		category: 'Forms',
		status: 'stable',
		variants: ['default', 'error'],
		props: [
			{ name: 'type', type: 'string', default: 'text', description: 'HTML input type' },
			{ name: 'placeholder', type: 'string', description: 'Placeholder text' },
			{ name: 'error', type: 'boolean', description: 'Error styling' },
		],
		defaultProps: { placeholder: 'Search components…', type: 'text', error: false },
		controls: [
			{ prop: 'placeholder', label: 'Placeholder', kind: 'text' },
			{ prop: 'type', label: 'Type', kind: 'select', options: ['text', 'email', 'password', 'search'] },
			{ prop: 'error', label: 'Error state', kind: 'boolean' },
			commonInteraction,
		],
		// Standalone inputs need a name; in a form, wrap them in Field instead.
		render: (p) => render(Bf.Input, { 'aria-label': String(p.placeholder || 'Search'), ...p }),
		examples: [],
		a11y: { summary: 'Use with Field for labels; focus ring from theme tokens.' },
	},
	{
		slug: 'textarea',
		name: 'Textarea',
		description: 'Multi-line text entry.',
		category: 'Forms',
		status: 'stable',
		variants: ['default'],
		props: [
			{ name: 'placeholder', type: 'string', description: 'Placeholder' },
			{ name: 'rows', type: 'number', default: '3', description: 'Visible rows' },
		],
		defaultProps: { placeholder: 'Describe your use case…', rows: 3 },
		controls: [
			{ prop: 'placeholder', label: 'Placeholder', kind: 'text' },
			{ prop: 'rows', label: 'Rows', kind: 'number', min: 2, max: 8 },
			commonInteraction,
		],
		render: (p) => render(Bf.Textarea, { 'aria-label': String(p.placeholder || 'Description'), ...p }),
		examples: [],
		a11y: { summary: 'Pair with Field for accessible labeling.' },
	},
	{
		slug: 'select',
		name: 'Select',
		description: 'Single choice dropdown with keyboard support.',
		category: 'Forms',
		status: 'stable',
		variants: ['default'],
		props: [
			{ name: 'value', type: 'string', description: 'Selected value' },
		],
		defaultProps: {
			value: 'a',
			options: [
				{ value: 'a', label: 'Option A' },
				{ value: 'b', label: 'Option B' },
				{ value: 'c', label: 'Option C' },
			],
		},
		controls: [
			{ prop: 'value', label: 'Value', kind: 'select', options: ['a', 'b', 'c'] },
			commonInteraction,
		],
		render: (p) => render(Bf.Select, p),
		examples: [],
		a11y: {
			summary: 'Listbox popup with keyboard navigation.',
			keyboard: ['Arrow keys navigate options', 'Enter selects', 'Escape closes'],
		},
	},
	{
		slug: 'slider',
		name: 'Slider',
		description: 'Pick a numeric value along a track.',
		category: 'Forms',
		status: 'stable',
		variants: ['default'],
		props: [
			{ name: 'value', type: 'number', default: '40', description: 'Current value' },
			{ name: 'label', type: 'string', description: 'Accessible label' },
		],
		defaultProps: { value: 40, label: 'Volume' },
		controls: [
			{ prop: 'label', label: 'Label', kind: 'text' },
			{ prop: 'value', label: 'Value', kind: 'number', min: 0, max: 100 },
			commonInteraction,
		],
		render: (p) => <SliderDocPreview {...p} />,
		examples: [],
		a11y: {
			summary: 'Range input with visible label and value.',
			keyboard: ['Arrow keys adjust value'],
		},
	},
	{
		slug: 'radio-group',
		name: 'RadioGroup',
		importName: 'RadioGroup',
		description: 'Choose one option from a short list.',
		category: 'Forms',
		status: 'stable',
		variants: ['default'],
		props: [{ name: 'value', type: 'string', description: 'Selected value' }],
		defaultProps: { value: 'email' },
		controls: [
			{ prop: 'value', label: 'Selected', kind: 'select', options: ['email', 'sms', 'push'] },
			commonInteraction,
		],
		render: (p) => <RadioGroupDocPreview {...p} />,
		examples: [],
		a11y: { summary: 'Wrapped in role="radiogroup".', keyboard: ['Arrow keys move selection'] },
	},
	{
		slug: 'multiselect',
		name: 'MultiSelect',
		description: 'Choose multiple options from a searchable list.',
		category: 'Forms',
		status: 'stable',
		variants: ['default'],
		props: [],
		defaultProps: { label: 'Tags', placeholder: 'Add…', preselected: true },
		controls: [
			{ prop: 'label', label: 'Label', kind: 'text' },
			{ prop: 'placeholder', label: 'Placeholder', kind: 'text' },
			{ prop: 'preselected', label: 'Start with a tag', kind: 'boolean' },
			commonInteraction,
		],
		render: ({ preselected, ...p }) => (
			<Bf.MultiSelect
				key={String(preselected)}
				defaultValue={preselected ? ['design'] : []}
				options={[
					{ value: 'design', label: 'Design' },
					{ value: 'eng', label: 'Engineering' },
					{ value: 'docs', label: 'Docs' },
				]}
				{...p}
			/>
		),
		examples: [],
		a11y: { summary: 'Chips represent selected values; trigger opens listbox.' },
	},
	{
		slug: 'combobox',
		name: 'Combobox',
		description: 'Searchable single-select with suggestions.',
		category: 'Forms',
		status: 'beta',
		variants: ['default'],
		props: [],
		defaultProps: { label: 'Framework', placeholder: 'Search…' },
		controls: [
			{ prop: 'label', label: 'Label', kind: 'text' },
			{ prop: 'placeholder', label: 'Placeholder', kind: 'text' },
			commonInteraction,
		],
		render: (p) =>
			render(Bf.Combobox, {
				contained: true,
				options: [
					{ value: 'react', label: 'React' },
					{ value: 'vue', label: 'Vue' },
					{ value: 'svelte', label: 'Svelte' },
				],
				...p,
			}),
		examples: [],
		a11y: { summary: 'Combines text input with listbox popup.', keyboard: ['Arrow keys navigate options'] },
	},
	{
		slug: 'modal',
		name: 'Modal',
		description: 'Focused dialog overlay for critical tasks.',
		category: 'Overlays',
		status: 'stable',
		variants: ['default'],
		props: [
			{ name: 'open', type: 'boolean', description: 'Visibility' },
			{ name: 'title', type: 'string', description: 'Dialog title' },
			{ name: 'children', type: 'ReactNode', description: 'Body content' },
		],
		defaultProps: { open: false, title: 'Delete project?', children: 'This action cannot be undone.' },
		controls: [
			{ prop: 'open', label: 'Open', kind: 'boolean' },
			{ prop: 'title', label: 'Title', kind: 'text' },
			{ prop: 'children', label: 'Body', kind: 'textarea' },
			commonInteraction,
		],
		render: (p) => <ModalDocPreview {...p} />,
		examples: [],
		a11y: {
			summary: 'role="dialog" with aria-modal; focus should be trapped in production builds.',
			keyboard: ['Escape dismisses', 'Tab cycles focusable elements'],
		},
	},
	{
		slug: 'drawer',
		name: 'Drawer',
		description: 'Slide-over panel for secondary workflows.',
		category: 'Overlays',
		status: 'stable',
		variants: ['left', 'right'],
		props: [
			{ name: 'open', type: 'boolean', description: 'Visibility' },
			{ name: 'side', type: "'left' | 'right'", default: 'right', description: 'Edge anchor' },
			{ name: 'title', type: 'string', description: 'Panel title' },
		],
		defaultProps: { open: false, side: 'right', title: 'Filters', children: 'Filter by status, owner, or date.' },
		controls: [
			{ prop: 'open', label: 'Open', kind: 'boolean' },
			{ prop: 'side', label: 'Side', kind: 'select', options: ['left', 'right'] },
			{ prop: 'title', label: 'Title', kind: 'text' },
			{ prop: 'children', label: 'Body', kind: 'textarea' },
			commonInteraction,
		],
		render: (p) => <DrawerDocPreview {...p} />,
		examples: [{ title: 'Left', props: { side: 'left' } }],
		a11y: {
			summary: 'Dialog panel sliding from screen edge.',
			keyboard: ['Escape closes drawer'],
		},
	},
	{
		slug: 'tooltip',
		name: 'Tooltip',
		description: 'Brief hint on hover or focus.',
		category: 'Overlays',
		status: 'stable',
		variants: ['default'],
		props: [
			{ name: 'content', type: 'string', description: 'Tooltip text' },
			{ name: 'open', type: 'boolean', description: 'Visible (playground / touch)' },
		],
		defaultProps: { content: 'Exports the current frame to TSX.', open: true },
		controls: [
			{ prop: 'content', label: 'Content', kind: 'text' },
			{ prop: 'open', label: 'Open', kind: 'boolean' },
			commonInteraction,
		],
		render: (p) => <TooltipDocPreview {...p} />,
		examples: [],
		a11y: { summary: 'role="tooltip" associated with trigger; not for essential info alone.' },
	},
	{
		slug: 'popover',
		name: 'Popover',
		description: 'Floating panel anchored to a trigger.',
		category: 'Overlays',
		status: 'stable',
		variants: ['default'],
		props: [
			{ name: 'trigger', type: 'ReactNode', description: 'Content of the button that opens it' },
			{ name: 'children', type: 'ReactNode', description: 'Panel content' },
			{ name: 'isOpen', type: 'boolean', description: 'Controlled visibility' },
			{ name: 'defaultOpen', type: 'boolean', description: 'Initial visibility' },
			{ name: 'onOpenChange', type: '(open: boolean) => void', description: 'Called when it opens or closes' },
		],
		defaultProps: { open: false, trigger: 'Open popover', title: 'Share link', children: 'Anyone with the link can view this project.' },
		controls: [
			{ prop: 'open', label: 'Open', kind: 'boolean' },
			{ prop: 'trigger', label: 'Trigger', kind: 'text' },
			{ prop: 'title', label: 'Title', kind: 'text' },
			{ prop: 'children', label: 'Body', kind: 'textarea' },
			commonInteraction,
		],
		render: (p) => <PopoverDocPreview {...p} />,
		examples: [{ title: 'With link', props: {} }],
		a11y: {
			summary: 'Non-modal floating surface for supplementary content.',
			keyboard: ['Escape closes popover'],
		},
	},
	{
		slug: 'dropdown-menu',
		name: 'DropdownMenu',
		importName: 'DropdownMenu',
		description: 'Menu of actions triggered by a button.',
		category: 'Overlays',
		status: 'stable',
		variants: ['default'],
		props: [],
		defaultProps: { label: 'Actions', disableLast: false },
		controls: [
			{ prop: 'label', label: 'Trigger label', kind: 'text' },
			{ prop: 'disableLast', label: 'Disable "Archive"', kind: 'boolean' },
			commonInteraction,
		],
		render: ({ disableLast, ...p }) =>
			render(Bf.DropdownMenu, {
				items: [
					{ id: 'edit', label: 'Edit' },
					{ id: 'duplicate', label: 'Duplicate' },
					{ id: 'archive', label: 'Archive', disabled: Boolean(disableLast) },
				],
				...p,
			}),
		examples: [],
		a11y: { summary: 'role="menu" with menuitem children.', keyboard: ['Arrow keys navigate items', 'Escape closes'] },
	},
	{
		slug: 'tabs',
		name: 'Tabs',
		description: 'Switch between related views in one surface.',
		category: 'Navigation',
		status: 'stable',
		variants: ['line', 'pills'],
		props: [
			{ name: 'variant', type: 'string', default: 'line', description: 'Tab style' },
			{ name: 'defaultValue', type: 'string', description: 'Initially active tab' },
		],
		defaultProps: { variant: 'line', defaultValue: 'overview' },
		controls: [
			{ prop: 'variant', label: 'Variant', kind: 'select', options: ['line', 'pills'] },
			{ prop: 'defaultValue', label: 'Default tab', kind: 'select', options: ['overview', 'analytics', 'settings'] },
			commonInteraction,
		],
		render: (p) => render(Bf.Tabs, p),
		examples: [{ title: 'Pills', props: { variant: 'pills' } }],
		a11y: {
			summary: 'tablist / tab / tabpanel roles.',
			keyboard: ['Arrow keys move between tabs', 'Home/End jump to ends'],
		},
	},
	{
		slug: 'breadcrumbs',
		name: 'Breadcrumbs',
		description: 'Hierarchical navigation trail.',
		category: 'Navigation',
		status: 'stable',
		variants: ['default'],
		props: [{ name: 'aria-label', type: 'string', default: 'Breadcrumb', description: 'Names the navigation landmark' }],
		defaultProps: { section: 'Projects', current: 'Checkout flow' },
		controls: [
			{ prop: 'section', label: 'Section', kind: 'text' },
			{ prop: 'current', label: 'Current page', kind: 'text' },
			commonInteraction,
		],
		render: ({ section, current, ...p }) =>
			render(Bf.Breadcrumbs, {
				'aria-label': 'Playground breadcrumb',
				items: [
					{ href: '#', label: 'Home' },
					...(section ? [{ href: '#', label: String(section) }] : []),
					{ label: String(current || 'Current page') },
				],
				...p,
			}),
		examples: [],
		a11y: { summary: 'nav with aria-label; current page uses aria-current.' },
	},
	{
		slug: 'pagination',
		name: 'Pagination',
		description: 'Move between pages of content.',
		category: 'Navigation',
		status: 'stable',
		variants: ['default'],
		props: [
			{ name: 'page', type: 'number', default: '2', description: 'Current page' },
			{ name: 'total', type: 'number', default: '5', description: 'Total pages' },
			{ name: 'aria-label', type: 'string', default: 'Pagination', description: 'Names the navigation landmark' },
		],
		defaultProps: { page: 2, total: 5 },
		controls: [
			{ prop: 'page', label: 'Page', kind: 'number', min: 1, max: 10 },
			{ prop: 'total', label: 'Total pages', kind: 'number', min: 1, max: 10 },
			commonInteraction,
		],
		render: (p) => <PaginationDocPreview {...p} />,
		examples: [],
		a11y: { summary: 'Current page exposed with aria-current="page".' },
	},
	{
		slug: 'accordion',
		name: 'Accordion',
		description: 'Expandable sections for dense content.',
		category: 'Navigation',
		status: 'stable',
		variants: ['default'],
		props: [],
		defaultProps: { firstOpen: true, firstTitle: 'What are design tokens?' },
		controls: [
			{ prop: 'firstTitle', label: 'First title', kind: 'text' },
			{ prop: 'firstOpen', label: 'First section open', kind: 'boolean' },
			commonInteraction,
		],
		render: ({ firstOpen, firstTitle, ...p }) => (
			// Keyed on the toggle so the default expansion applies again when it flips.
			<Bf.Accordion
				key={String(firstOpen)}
				defaultExpandedKeys={firstOpen ? ['tokens'] : []}
				items={[
					{ id: 'tokens', title: String(firstTitle || 'Section'), content: 'Named variables for color, spacing, and typography.' },
					{ id: 'themes', title: 'How do themes work?', content: 'Themes override CSS custom properties on [data-bf-theme].' },
					{ id: 'install', title: 'How do I install it?', content: 'npm install @bareframe/react, then import the theme CSS.' },
				]}
				{...p}
			/>
		),
		examples: [],
		a11y: {
			summary: 'Expandable regions with aria-expanded on triggers.',
			keyboard: ['Enter/Space toggles section', 'aria-expanded on trigger'],
		},
	},
	{
		slug: 'toast',
		name: 'Toast',
		description: 'Transient notifications stacked at the edge.',
		category: 'Feedback',
		status: 'stable',
		variants: ['default', 'success', 'error'],
		props: [
			{ name: 'variant', type: 'string', default: 'default', description: 'Tone' },
			{ name: 'message', type: 'string', description: 'Toast content' },
		],
		defaultProps: { variant: 'success', message: 'Theme published successfully.' },
		controls: [
			{ prop: 'variant', label: 'Variant', kind: 'select', options: ['default', 'success', 'error'] },
			{ prop: 'message', label: 'Message', kind: 'text' },
			commonInteraction,
		],
		render: (p) => {
			const { message, children, ...rest } = p;
			return (
				<ToastDocPreview {...rest} message={String(message ?? 'Theme published successfully.')} />
			);
		},
		examples: [],
		a11y: { summary: 'role="status" for non-critical updates.' },
	},
	{
		slug: 'progress',
		name: 'Progress',
		description: 'Show completion of a task.',
		category: 'Feedback',
		status: 'stable',
		variants: ['default'],
		props: [
			{ name: 'value', type: 'number', default: '45', description: 'Current value' },
			{ name: 'label', type: 'string', description: 'Accessible label' },
		],
		defaultProps: { value: 45, label: 'Uploading assets' },
		controls: [
			{ prop: 'label', label: 'Label', kind: 'text' },
			{ prop: 'value', label: 'Value', kind: 'number', min: 0, max: 100 },
			commonInteraction,
		],
		render: (p) => render(Bf.Progress, p),
		examples: [],
		a11y: { summary: 'role="progressbar" with value min/max.' },
	},
	{
		slug: 'spinner',
		name: 'Spinner',
		description: 'Indicate loading activity.',
		category: 'Feedback',
		status: 'stable',
		variants: ['sm', 'md', 'lg'],
		props: [
			{ name: 'size', type: "'sm' | 'md' | 'lg'", default: 'md', description: 'Diameter' },
			{ name: 'label', type: 'string', description: 'Accessible label' },
		],
		defaultProps: { size: 'md', label: 'Loading' },
		controls: [
			{ prop: 'size', label: 'Size', kind: 'select', options: ['sm', 'md', 'lg'] },
			{ prop: 'label', label: 'Label', kind: 'text' },
			commonInteraction,
		],
		render: (p) => render(Bf.Spinner, p),
		examples: [],
		a11y: { summary: 'role="status" with aria-label.' },
	},
	{
		slug: 'skeleton',
		name: 'Skeleton',
		description: 'Placeholder shimmer while content loads.',
		category: 'Feedback',
		status: 'stable',
		variants: ['default'],
		props: [{ name: 'lines', type: 'number', default: '3', description: 'Line count' }],
		defaultProps: { lines: 3 },
		controls: [
			{ prop: 'lines', label: 'Lines', kind: 'number', min: 1, max: 6 },
			commonInteraction,
		],
		render: (p) => render(Bf.Skeleton, p),
		examples: [],
		a11y: { summary: 'Marked aria-hidden; provide live region for loaded content.' },
	},
	{
		slug: 'avatar',
		name: 'Avatar',
		description: 'User or entity thumbnail with initials fallback.',
		category: 'Display',
		status: 'stable',
		variants: ['sm', 'md', 'lg'],
		props: [
			{ name: 'name', type: 'string', description: 'Display name / initials source' },
			{ name: 'size', type: "'sm' | 'md' | 'lg'", default: 'md', description: 'Size' },
		],
		defaultProps: { name: 'Samuel Bines', size: 'md' },
		controls: [
			{ prop: 'name', label: 'Name', kind: 'text' },
			{ prop: 'size', label: 'Size', kind: 'select', options: ['sm', 'md', 'lg'] },
			commonInteraction,
		],
		render: (p) => render(Bf.Avatar, p),
		examples: [],
		a11y: { summary: 'Initials avatars use aria-label with the person name.' },
	},
	{
		slug: 'table',
		name: 'Table',
		description: 'Tabular data with theme-aware borders.',
		category: 'Data display',
		status: 'stable',
		variants: ['default'],
		props: [],
		defaultProps: { caption: 'Team members', striped: false, empty: false },
		controls: [
			{ prop: 'caption', label: 'Caption', kind: 'text' },
			{ prop: 'striped', label: 'Striped rows', kind: 'boolean' },
			{ prop: 'empty', label: 'No rows', kind: 'boolean' },
			commonInteraction,
		],
		render: ({ empty, ...p }) =>
			render(Bf.Table, {
				columns: [
					{ key: 'name', header: 'Name' },
					{ key: 'role', header: 'Role' },
					{ key: 'seats', header: 'Seats', align: 'end' },
				],
				rows: empty
					? []
					: [
							{ name: 'Ava Chen', role: 'Designer', seats: 3 },
							{ name: 'Jordan Lee', role: 'Engineer', seats: 5 },
							{ name: 'Priya Patel', role: 'Product', seats: 2 },
						],
				emptyMessage: 'No team members yet.',
				...p,
			}),
		examples: [],
		a11y: { summary: 'Use th scope for column headers.' },
	},
	{
		slug: 'empty-state',
		name: 'EmptyState',
		importName: 'EmptyState',
		description: 'Friendly placeholder when a list has no items.',
		category: 'Data display',
		status: 'stable',
		variants: ['default'],
		props: [
			{ name: 'title', type: 'string', description: 'Heading' },
			{ name: 'description', type: 'string', description: 'Supporting text' },
		],
		defaultProps: { title: 'No components pinned', description: 'Pin components from the gallery to compare themes.' },
		controls: [
			{ prop: 'title', label: 'Title', kind: 'text' },
			{ prop: 'description', label: 'Description', kind: 'textarea' },
			commonInteraction,
		],
		render: (p) => render(Bf.EmptyState, p),
		examples: [],
		a11y: { summary: 'Provide a primary action button for next steps.' },
	},
	{
		slug: 'stat-card',
		name: 'StatCard',
		importName: 'StatCard',
		description: 'Highlight a metric with optional delta.',
		category: 'Data display',
		status: 'stable',
		variants: ['default'],
		props: [
			{ name: 'label', type: 'string', description: 'Metric label' },
			{ name: 'value', type: 'string', description: 'Primary value' },
			{ name: 'delta', type: 'string', description: 'Change indicator' },
		],
		defaultProps: { label: 'Weekly active teams', value: '128', delta: '+12% vs last week', trend: 'up' },
		controls: [
			{ prop: 'label', label: 'Label', kind: 'text' },
			{ prop: 'value', label: 'Value', kind: 'text' },
			{ prop: 'delta', label: 'Delta', kind: 'text' },
			{ prop: 'trend', label: 'Trend', kind: 'select', options: ['up', 'down', 'neutral'] },
			commonInteraction,
		],
		render: (p) => render(Bf.StatCard, p),
		examples: [],
		a11y: { summary: 'Structure with headings and supporting text.' },
	},
	{
		slug: 'calendar',
		name: 'Calendar',
		description: 'Date grid powered by React Aria primitives.',
		category: 'Date & time',
		status: 'beta',
		variants: ['single', 'range'],
		props: [
			{ name: 'value', type: 'DateValue', description: 'Selected date (controlled)' },
			{ name: 'defaultValue', type: 'DateValue', description: 'Initially selected date' },
			{ name: 'onChange', type: '(value: DateValue) => void', description: 'Called when a date is picked' },
			{ name: 'minValue', type: 'DateValue', description: 'Earliest selectable date' },
			{ name: 'maxValue', type: 'DateValue', description: 'Latest selectable date' },
			{ name: 'isDateUnavailable', type: '(date: DateValue) => boolean', description: 'Marks dates that cannot be picked' },
			{ name: 'isDisabled', type: 'boolean', default: 'false', description: 'Disables the whole calendar' },
			{ name: 'isReadOnly', type: 'boolean', default: 'false', description: 'Shows dates without allowing changes' },
		],
		defaultProps: { 'aria-label': 'Choose date', isDisabled: false, isReadOnly: false },
		controls: [
			{ prop: 'isDisabled', label: 'Disabled', kind: 'boolean' },
			{ prop: 'isReadOnly', label: 'Read only', kind: 'boolean' },
			commonInteraction,
		],
		render: (p) => render(Bf.Calendar, p),
		examples: [],
		a11y: { summary: 'Grid navigation with arrow keys once React Aria is wired.' },
	},
	{
		slug: 'datepicker',
		name: 'DatePicker',
		description: 'Input + popover calendar for date selection.',
		category: 'Date & time',
		status: 'beta',
		variants: ['default'],
		props: [
			{ name: 'label', type: 'string', default: 'Date', description: 'Field label' },
			{ name: 'value', type: 'DateValue', description: 'Selected date (controlled)' },
			{ name: 'defaultValue', type: 'DateValue', description: 'Initially selected date' },
			{ name: 'onChange', type: '(value: DateValue) => void', description: 'Called when the date changes' },
			{ name: 'minValue', type: 'DateValue', description: 'Earliest selectable date' },
			{ name: 'maxValue', type: 'DateValue', description: 'Latest selectable date' },
			{ name: 'isDisabled', type: 'boolean', default: 'false', description: 'Disables the field' },
			{ name: 'isRequired', type: 'boolean', default: 'false', description: 'Marks the field as required' },
		],
		defaultProps: { label: 'Start date', isDisabled: false },
		controls: [
			{ prop: 'label', label: 'Label', kind: 'text' },
			{ prop: 'isDisabled', label: 'Disabled', kind: 'boolean' },
			commonInteraction,
		],
		render: (p) => render(Bf.DatePicker, p),
		examples: [],
		a11y: { summary: 'Combines text field with dialog calendar popup.' },
	},
];

/** Descriptions for props the generator finds without one: shared names first, then per component. */
const COMMON_PROP_DOCS: Record<string, string> = {
	className: 'Extra class on the root element',
	style: 'Inline styles on the root element',
	inputClassName: 'Extra class on the input element',
	triggerClassName: 'Extra class on the trigger button',
	dialogClassName: 'Extra class on the dialog surface',
	options: 'Choices to show, as { value, label, disabled? }',
	value: 'Current value (controlled)',
	defaultValue: 'Initial value (uncontrolled)',
	onChange: 'Called with the new value when it changes',
	label: 'Visible label',
	placeholder: 'Hint shown while empty',
	items: 'Items to render',
	isOpen: 'Whether it is open (controlled)',
	onOpenChange: 'Called when it opens or closes',
	portalContainer: 'Element to render the overlay into',
	contained: 'Keep the overlay inside portalContainer and leave the page usable',
	defaultChecked: 'Initially checked (uncontrolled)',
	name: 'Form field name, so the value is submitted with the form',
	max: 'Value that counts as complete',
	src: 'Image URL; initials are shown without one',
};
const PROP_DOCS: Record<string, Record<string, string>> = {
	alert: {
		visible: 'Whether it is shown (controlled)',
		defaultVisible: 'Shown at first (uncontrolled)',
		onDismiss: 'Called when the dismiss button is pressed',
	},
	field: { errorMessage: 'Error shown under the input; also marks it invalid' },
	modal: { footer: 'Actions shown at the bottom', showCloseButton: 'Show a close button in the header' },
	'dropdown-menu': {
		label: 'Text of the button that opens the menu',
		items: 'Menu items, as { id, label, disabled? }',
		onAction: 'Called with the id of the chosen item',
	},
	tabs: { items: 'Tabs, as { id, label, content }', value: 'Open tab id (controlled)', onChange: 'Called with the id of the tab opened' },
	breadcrumbs: { items: 'Trail, as { href?, label }; the last item is the current page' },
	pagination: { onPageChange: 'Called with the page to show; keep it in state' },
	accordion: {
		items: 'Sections, as { id, title, content }',
		defaultExpandedKeys: 'Ids open at first (uncontrolled)',
		expandedKeys: 'Ids that are open (controlled)',
		onExpandedChange: 'Called with the set of open ids',
	},
	table: {
		columns: 'Columns, as { key, header, align? }',
		rows: 'Rows, as objects keyed by column key; cells can be any React content',
		striped: 'Shade every other row',
	},
	'empty-state': { actionLabel: 'Label of the action button', onAction: 'Called when the action button is pressed' },
	multiselect: { value: 'Chosen values (controlled)', defaultValue: 'Chosen at first (uncontrolled)', onChange: 'Called with the chosen values' },
};

function describeProp<T extends { name: string; description?: string }>(slug: string, prop: T, curated?: string): T {
	if (prop.description) return prop;
	const description = curated ?? PROP_DOCS[slug]?.[prop.name] ?? COMMON_PROP_DOCS[prop.name];
	return description ? { ...prop, description } : prop;
}

export function getRegistryEntry(slug: string): ComponentRegistryEntry | undefined {
	const base = COMPONENT_REGISTRY.find((c) => c.slug === slug);
	if (!base) return undefined;
	const meta = DOC_META[slug];
	const generated = GENERATED_PROPS[slug as keyof typeof GENERATED_PROPS];
	return {
		...base,
		overview: base.overview ?? meta?.overview,
		whenToUse: base.whenToUse ?? meta?.whenToUse,
		docExamples: base.docExamples ?? meta?.docExamples,
		dosDonts: base.dosDonts ?? meta?.dosDonts,
		themeTokens: base.themeTokens ?? meta?.themeTokens,
		// Generated props first (with curated descriptions where the source has none), plus curated ones
		// the generator can't see (React Aria, aria-*).
		props: generated?.length
			? [
					...generated.map((g) => describeProp(slug, g, base.props.find((p) => p.name === g.name)?.description)),
					...base.props.filter((p) => !generated.some((g) => g.name === p.name)),
				]
			: base.props,
	};
}

export function listComponentsForMcp() {
	return COMPONENT_REGISTRY.map((c) => ({
		slug: c.slug,
		name: c.name,
		category: c.category,
		status: c.status,
		variants: c.variants,
		props: c.props,
	}));
}
