#!/usr/bin/env node
import { mkdirSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const examplesRoot = path.join(root, 'prototype/src/docs/examples');

/** @type {Record<string, { importName: string; samples: { file: string; title: string; description: string; body: string }[] }>} */
const SPECS = {
	badge: {
		importName: 'Badge',
		samples: [
			{ file: 'status', title: 'Status label', description: 'Show deployment state beside a title.', body: `export default function Example() {\n  return <Badge variant="success">Live</Badge>;\n}` },
			{ file: 'count', title: 'Count', description: 'Compact numeric badge.', body: `export default function Example() {\n  return <Badge size="sm">12</Badge>;\n}` },
			{ file: 'outline', title: 'Outline', description: 'Subtle badge on dense UI.', body: `export default function Example() {\n  return <Badge variant="outline">Beta</Badge>;\n}` },
		],
	},
	button: {
		importName: 'Button',
		samples: [
			{ file: 'primary-action', title: 'Primary action', description: 'Main call to action on a form.', body: `export default function Example() {\n  return <Button variant="primary">Save changes</Button>;\n}` },
			{ file: 'destructive', title: 'Destructive', description: 'Irreversible actions.', body: `export default function Example() {\n  return <Button variant="destructive">Delete project</Button>;\n}` },
			{ file: 'loading', title: 'Loading', description: 'Prevent double submit while saving.', body: `export default function Example() {\n  return <Button loading>Saving…</Button>;\n}` },
		],
	},
};

const DEFAULT_IMPORTS = {
	card: 'Card',
	checkbox: 'Checkbox',
	switch: 'Switch',
	field: 'Field',
	input: 'Input',
	textarea: 'Textarea',
	select: 'Select',
	slider: 'Slider',
	'radio-group': 'RadioGroup',
	multiselect: 'MultiSelect',
	combobox: 'Combobox',
	modal: 'Modal',
	drawer: 'Drawer',
	tooltip: 'Tooltip',
	popover: 'Popover',
	'dropdown-menu': 'DropdownMenu',
	tabs: 'Tabs',
	breadcrumbs: 'Breadcrumbs',
	pagination: 'Pagination',
	accordion: 'Accordion',
	toast: 'Toast',
	progress: 'Progress',
	spinner: 'Spinner',
	skeleton: 'Skeleton',
	avatar: 'Avatar',
	table: 'Table',
	'empty-state': 'EmptyState',
	'stat-card': 'StatCard',
	calendar: 'Calendar',
	datepicker: 'DatePicker',
};

for (const [slug, importName] of Object.entries(DEFAULT_IMPORTS)) {
	if (SPECS[slug]) continue;
	const titleName = importName;
	SPECS[slug] = {
		importName,
		samples: [
			{
				file: 'basic',
				title: 'Basic usage',
				description: `Default ${titleName} with theme tokens.`,
				body: `import { ${importName} } from '@bareframe/react';\n\nexport default function Example() {\n  return <${importName} />;\n}`,
			},
			{
				file: 'in-form',
				title: 'In context',
				description: `Typical placement in an app surface.`,
				body: `import { ${importName} } from '@bareframe/react';\n\nexport default function Example() {\n  return (\n    <div style={{ maxWidth: '20rem' }}>\n      <${importName} />\n    </div>\n  );\n}`,
			},
			{
				file: 'themed',
				title: 'Themed surface',
				description: 'Scoped inside a theme wrapper.',
				body: `import { ${importName} } from '@bareframe/react';\n\nexport default function Example() {\n  return (\n    <div data-bf-theme="dark">\n      <${importName} />\n    </div>\n  );\n}`,
			},
		],
	};
}

// Richer samples for key components
Object.assign(SPECS, {
	card: {
		importName: 'Card',
		samples: [
			{ file: 'summary', title: 'Summary card', description: 'Grouped metrics with footer.', body: `import { Card } from '@bareframe/react';\n\nexport default function Example() {\n  return (\n    <Card title="Revenue" footer="Updated 5m ago">\n      $12,480 this week\n    </Card>\n  );\n}` },
			{ file: 'elevated', title: 'Elevated', description: 'Use elevation sparingly for focus.', body: `import { Card } from '@bareframe/react';\n\nexport default function Example() {\n  return <Card variant="elevated" title="Highlight">Featured content</Card>;\n}` },
			{ file: 'ghost', title: 'Ghost', description: 'Low chrome grouping.', body: `import { Card } from '@bareframe/react';\n\nexport default function Example() {\n  return <Card variant="ghost">Supporting details</Card>;\n}` },
		],
	},
	modal: {
		importName: 'Modal',
		samples: [
			{ file: 'confirm', title: 'Confirm dialog', description: 'Critical confirmation with actions.', body: `import { Button, Modal } from '@bareframe/react';\n\nexport default function Example() {\n  return (\n    <Modal\n      isOpen\n      title="Delete file?"\n      footer={\n        <>\n          <Button variant="ghost">Cancel</Button>\n          <Button variant="destructive">Delete</Button>\n        </>\n      }\n    >\n      This cannot be undone.\n    </Modal>\n  );\n}` },
			{ file: 'controlled', title: 'Controlled open', description: 'Drive visibility from React state.', body: `import { useState } from 'react';\nimport { Button, Modal } from '@bareframe/react';\n\nexport default function Example() {\n  const [open, setOpen] = useState(true);\n  return (\n    <>\n      <Button onPress={() => setOpen(true)}>Open</Button>\n      <Modal isOpen={open} onOpenChange={setOpen} title="Settings">\n        Modal content\n      </Modal>\n    </>\n  );\n}` },
			{ file: 'form', title: 'Form in modal', description: 'Short forms fit well in modals.', body: `import { Field, Modal } from '@bareframe/react';\n\nexport default function Example() {\n  return (\n    <Modal isOpen title="Invite teammate">\n      <Field label="Email" />\n    </Modal>\n  );\n}` },
		],
	},
	select: {
		importName: 'Select',
		samples: [
			{ file: 'basic', title: 'Pick one option', description: 'Keyboard navigable listbox.', body: `import { Select } from '@bareframe/react';\n\nconst options = [\n  { value: 'a', label: 'Design' },\n  { value: 'b', label: 'Engineering' },\n];\n\nexport default function Example() {\n  return <Select aria-label="Team" options={options} defaultSelectedKey="a" />;\n}` },
			{ file: 'controlled', title: 'Controlled value', description: 'Sync selection with app state.', body: `import { useState } from 'react';\nimport { Select } from '@bareframe/react';\n\nconst options = [{ value: 'light', label: 'Light' }, { value: 'dark', label: 'Dark' }];\n\nexport default function Example() {\n  const [theme, setTheme] = useState('light');\n  return (\n    <Select\n      aria-label="Theme"\n      options={options}\n      selectedKey={theme}\n      onSelectionChange={(k) => setTheme(String(k))}\n    />\n  );\n}` },
			{ file: 'disabled-option', title: 'Disabled option', description: 'Mark unavailable entries.', body: `import { Select } from '@bareframe/react';\n\nexport default function Example() {\n  return (\n    <Select\n      aria-label="Plan"\n      options={[\n        { value: 'free', label: 'Free' },\n        { value: 'pro', label: 'Pro', disabled: true },\n      ]}\n    />\n  );\n}` },
		],
	},
	field: {
		importName: 'Field',
		samples: [
			{ file: 'basic', title: 'Labeled input', description: 'Visible label with hint text.', body: `import { Field } from '@bareframe/react';\n\nexport default function Example() {\n  return <Field label="Project name" hint="Shown on invoices." />;\n}` },
			{ file: 'in-form', title: 'Validation error', description: 'Surface an error message from the server.', body: `import { Field } from '@bareframe/react';\n\nexport default function Example() {\n  return (\n    <Field label="Email" errorMessage="That address is already registered." />\n  );\n}` },
			{ file: 'themed', title: 'Dark theme', description: 'Field inherits scoped theme tokens.', body: `import { Field } from '@bareframe/react';\n\nexport default function Example() {\n  return (\n    <div data-bf-theme="dark">\n      <Field label="API key" />\n    </div>\n  );\n}` },
		],
	},
	combobox: {
		importName: 'Combobox',
		samples: [
			{ file: 'basic', title: 'Searchable list', description: 'Filter options with a visible label.', body: `import { Combobox } from '@bareframe/react';\n\nconst options = [\n  { value: 'figma', label: 'Figma' },\n  { value: 'sketch', label: 'Sketch' },\n];\n\nexport default function Example() {\n  return <Combobox label="Design tool" options={options} defaultValue="figma" />;\n}` },
			{ file: 'in-form', title: 'Controlled', description: 'Keep selection in React state.', body: `import { useState } from 'react';\nimport { Combobox } from '@bareframe/react';\n\nconst options = [{ value: 'us', label: 'United States' }, { value: 'ca', label: 'Canada' }];\n\nexport default function Example() {\n  const [country, setCountry] = useState('us');\n  return (\n    <Combobox\n      label="Country"\n      options={options}\n      value={country}\n      onChange={setCountry}\n    />\n  );\n}` },
			{ file: 'themed', title: 'Aria label only', description: 'Use aria-label when a visible label is not possible.', body: `import { Combobox } from '@bareframe/react';\n\nexport default function Example() {\n  return (\n    <Combobox\n      aria-label="Search repositories"\n      options={[{ value: 'bareframe', label: 'bareframe' }]}\n    />\n  );\n}` },
		],
	},
	multiselect: {
		importName: 'MultiSelect',
		samples: [
			{ file: 'basic', title: 'Tag picker', description: 'Add values with a labeled control.', body: `import { MultiSelect } from '@bareframe/react';\n\nconst options = [\n  { value: 'react', label: 'React' },\n  { value: 'vue', label: 'Vue' },\n];\n\nexport default function Example() {\n  return <MultiSelect label="Skills" options={options} defaultValue={['react']} />;\n}` },
			{ file: 'in-form', title: 'Controlled', description: 'Sync chip list with form state.', body: `import { useState } from 'react';\nimport { MultiSelect } from '@bareframe/react';\n\nconst options = [{ value: 'a', label: 'Alpha' }, { value: 'b', label: 'Beta' }];\n\nexport default function Example() {\n  const [tags, setTags] = useState<string[]>(['a']);\n  return <MultiSelect label="Tags" options={options} value={tags} onChange={setTags} />;\n}` },
			{ file: 'themed', title: 'Compact row', description: 'MultiSelect in a narrow column.', body: `import { MultiSelect } from '@bareframe/react';\n\nexport default function Example() {\n  return (\n    <div style={{ maxWidth: '16rem' }}>\n      <MultiSelect aria-label="Labels" options={[{ value: 'bug', label: 'Bug' }]} />\n    </div>\n  );\n}` },
		],
	},
	tooltip: {
		importName: 'Tooltip',
		samples: [
			{ file: 'basic', title: 'Icon hint', description: 'Clarify an icon-only control.', body: `import { Tooltip } from '@bareframe/react';\n\nexport default function Example() {\n  return <Tooltip content="Copy link to clipboard">Share</Tooltip>;\n}` },
			{ file: 'in-form', title: 'Field help', description: 'Short guidance beside a label.', body: `import { Tooltip } from '@bareframe/react';\n\nexport default function Example() {\n  return (\n    <Tooltip content="Must match your billing country.">\n      Country\n    </Tooltip>\n  );\n}` },
			{ file: 'themed', title: 'Dark surface', description: 'Tooltip on a dark panel.', body: `import { Tooltip } from '@bareframe/react';\n\nexport default function Example() {\n  return (\n    <div data-bf-theme="dark">\n      <Tooltip content="Experimental feature">Labs</Tooltip>\n    </div>\n  );\n}` },
		],
	},
	popover: {
		importName: 'Popover',
		samples: [
			{ file: 'basic', title: 'Extra actions', description: 'Popover anchored to a trigger.', body: `import { Popover } from '@bareframe/react';\n\nexport default function Example() {\n  return (\n    <Popover trigger="Filters">\n      <p>Refine results by status and owner.</p>\n    </Popover>\n  );\n}` },
			{ file: 'in-form', title: 'Inline help', description: 'Keep dense forms uncluttered.', body: `import { Popover } from '@bareframe/react';\n\nexport default function Example() {\n  return (\n    <Popover trigger="What is this?">\n      <p>We use this to calculate prorated billing.</p>\n    </Popover>\n  );\n}` },
			{ file: 'themed', title: 'On dark UI', description: 'Popover inherits theme tokens.', body: `import { Popover } from '@bareframe/react';\n\nexport default function Example() {\n  return (\n    <div data-bf-theme="noir">\n      <Popover trigger="Details">More information here.</Popover>\n    </div>\n  );\n}` },
		],
	},
});

// Real usage examples: each shows a job the component does in an app, not just its defaults.
const ex = (file, title, description, body) => ({ file, title, description, body });
Object.assign(SPECS, {
	checkbox: {
		importName: 'Checkbox',
		samples: [
			ex('consent', 'Consent', 'A required agreement before submitting.', `import { Checkbox } from '@bareframe/react';\n\nexport default function Example() {\n  return <Checkbox label="I agree to the terms of service" required />;\n}`),
			ex('controlled', 'Controlled', 'Read the value from React state.', `import { useState } from 'react';\nimport { Checkbox } from '@bareframe/react';\n\nexport default function Example() {\n  const [weekly, setWeekly] = useState(true);\n  return (\n    <div>\n      <Checkbox label="Send me a weekly summary" checked={weekly} onChange={(e) => setWeekly(e.target.checked)} />\n      <p>{weekly ? 'You will get a summary every Monday.' : 'No summary emails.'}</p>\n    </div>\n  );\n}`),
			ex('group', 'Group of options', 'Several independent choices under one heading.', `import { Checkbox } from '@bareframe/react';\n\nexport default function Example() {\n  return (\n    <fieldset>\n      <legend>Notify me about</legend>\n      <Checkbox label="Comments" defaultChecked />\n      <Checkbox label="Mentions" defaultChecked />\n      <Checkbox label="New releases" />\n      <Checkbox label="Billing (managed by your admin)" defaultChecked disabled />\n    </fieldset>\n  );\n}`),
		],
	},
	switch: {
		importName: 'Switch',
		samples: [
			ex('setting', 'Instant setting', 'A switch applies straight away, with no Save button.', `import { Switch } from '@bareframe/react';\n\nexport default function Example() {\n  return <Switch label="Show completed tasks" defaultChecked />;\n}`),
			ex('controlled', 'Controlled', 'Reflect the setting elsewhere on the page.', `import { useState } from 'react';\nimport { Switch } from '@bareframe/react';\n\nexport default function Example() {\n  const [alerts, setAlerts] = useState(false);\n  return (\n    <div>\n      <Switch label="Email alerts" checked={alerts} onChange={(e) => setAlerts(e.target.checked)} />\n      <p>Email alerts are {alerts ? 'on' : 'off'}.</p>\n    </div>\n  );\n}`),
			ex('disabled', 'Locked by policy', 'Show a setting people can see but not change.', `import { Switch } from '@bareframe/react';\n\nexport default function Example() {\n  return <Switch label="Two-factor sign-in (required)" defaultChecked disabled />;\n}`),
		],
	},
	input: {
		importName: 'Input',
		samples: [
			ex('search', 'Search box', 'A standalone input still needs a name, so give it aria-label.', `import { Input } from '@bareframe/react';\n\nexport default function Example() {\n  return <Input type="search" aria-label="Search projects" placeholder="Search projects" />;\n}`),
			ex('invalid', 'Invalid value', 'Mark the input when its value is wrong; explain why with Field.', `import { Input } from '@bareframe/react';\n\nexport default function Example() {\n  return <Input type="email" aria-label="Email" defaultValue="sam@" error />;\n}`),
			ex('controlled', 'Controlled', 'Keep the value in React state.', `import { useState } from 'react';\nimport { Input } from '@bareframe/react';\n\nexport default function Example() {\n  const [name, setName] = useState('Checkout flow');\n  return (\n    <div>\n      <Input aria-label="Project name" value={name} onChange={setName} />\n      <p>{name.length}/40 characters</p>\n    </div>\n  );\n}`),
		],
	},
	textarea: {
		importName: 'Textarea',
		samples: [
			ex('feedback', 'Feedback box', 'Multi-line text with a visible label.', `import { Textarea } from '@bareframe/react';\n\nexport default function Example() {\n  return (\n    <label>\n      What could be better?\n      <Textarea rows={4} placeholder="Tell us what got in your way" />\n    </label>\n  );\n}`),
			ex('character-count', 'Character limit', 'Show how much room is left.', `import { useState } from 'react';\nimport { Textarea } from '@bareframe/react';\n\nexport default function Example() {\n  const [bio, setBio] = useState('');\n  return (\n    <div>\n      <Textarea aria-label="Short bio" maxLength={160} value={bio} onChange={(e) => setBio(e.target.value)} />\n      <p>{160 - bio.length} characters left</p>\n    </div>\n  );\n}`),
			ex('read-only', 'Read only', 'Show text people can select and copy but not edit.', `import { Textarea } from '@bareframe/react';\n\nexport default function Example() {\n  return <Textarea aria-label="Webhook payload" rows={3} readOnly defaultValue='{"event":"project.updated","id":"prj_123"}' />;\n}`),
		],
	},
	slider: {
		importName: 'Slider',
		samples: [
			ex('controlled', 'Controlled value', 'Show the value as people drag.', `import { useState } from 'react';\nimport { Slider } from '@bareframe/react';\n\nexport default function Example() {\n  const [volume, setVolume] = useState(60);\n  return <Slider label="Volume" min={0} max={100} value={volume} onChange={(e) => setVolume(Number(e.target.value))} />;\n}`),
			ex('steps', 'Steps', 'Snap to set values, here in 5% steps.', `import { useState } from 'react';\nimport { Slider } from '@bareframe/react';\n\nexport default function Example() {\n  const [discount, setDiscount] = useState(15);\n  return <Slider label="Discount (%)" min={0} max={50} step={5} value={discount} onChange={(e) => setDiscount(Number(e.target.value))} />;\n}`),
			ex('disabled', 'Disabled', 'Show a limit that cannot be changed on this plan.', `import { Slider } from '@bareframe/react';\n\nexport default function Example() {\n  return <Slider label="Seats" min={1} max={10} value={3} disabled readOnly />;\n}`),
		],
	},
	'radio-group': {
		importName: 'RadioGroup',
		samples: [
			ex('plans', 'Choose a plan', 'One choice from a short list, with your own options.', `import { RadioGroup } from '@bareframe/react';\n\nconst plans = [\n  { value: 'free', label: 'Free' },\n  { value: 'pro', label: 'Pro, £12 a month' },\n  { value: 'team', label: 'Team, £30 a month' },\n];\n\nexport default function Example() {\n  return <RadioGroup aria-label="Plan" options={plans} defaultValue="pro" />;\n}`),
			ex('controlled', 'Controlled', 'React to the choice straight away.', `import { useState } from 'react';\nimport { RadioGroup } from '@bareframe/react';\n\nexport default function Example() {\n  const [channel, setChannel] = useState('email');\n  return (\n    <div>\n      <RadioGroup aria-label="Send codes by" value={channel} onChange={setChannel} />\n      <p>We will send your code by {channel}.</p>\n    </div>\n  );\n}`),
			ex('named', 'Inside a form', 'Give it a name so the choice is submitted with the form.', `import { RadioGroup } from '@bareframe/react';\n\nexport default function Example() {\n  return (\n    <form>\n      <RadioGroup name="size" aria-label="Size" options={[{ value: 's', label: 'Small' }, { value: 'm', label: 'Medium' }, { value: 'l', label: 'Large' }]} defaultValue="m" />\n    </form>\n  );\n}`),
		],
	},
	drawer: {
		importName: 'Drawer',
		samples: [
			ex('filters', 'Filters panel', 'Open from a button; secondary work slides in over the page.', `import { useState } from 'react';\nimport { Button, Drawer } from '@bareframe/react';\n\nexport default function Example() {\n  const [open, setOpen] = useState(false);\n  return (\n    <>\n      <Button variant="secondary" onPress={() => setOpen(true)}>Filters</Button>\n      <Drawer isOpen={open} onOpenChange={setOpen} isDismissable title="Filters">\n        Filter by status, owner, or date.\n      </Drawer>\n    </>\n  );\n}`),
			ex('left', 'From the left', 'Navigation menus usually come from the left.', `import { useState } from 'react';\nimport { Button, Drawer } from '@bareframe/react';\n\nexport default function Example() {\n  const [open, setOpen] = useState(false);\n  return (\n    <>\n      <Button variant="ghost" onPress={() => setOpen(true)}>Menu</Button>\n      <Drawer side="left" isOpen={open} onOpenChange={setOpen} isDismissable title="Menu">\n        <nav aria-label="Main">Projects · Examples · Settings</nav>\n      </Drawer>\n    </>\n  );\n}`),
			ex('details', 'Record details', 'Show more about a row without leaving the list.', `import { useState } from 'react';\nimport { Button, Drawer } from '@bareframe/react';\n\nexport default function Example() {\n  const [open, setOpen] = useState(false);\n  return (\n    <>\n      <Button variant="secondary" onPress={() => setOpen(true)}>View order #1042</Button>\n      <Drawer isOpen={open} onOpenChange={setOpen} isDismissable title="Order #1042">\n        <p>2 items · £48.00 · Paid</p>\n        <Button variant="secondary" onPress={() => setOpen(false)}>Close</Button>\n      </Drawer>\n    </>\n  );\n}`),
		],
	},
	modal: {
		importName: 'Modal',
		samples: [
			ex('confirm', 'Confirm a destructive action', 'Open from the action; the dialog repeats what will happen.', `import { useState } from 'react';\nimport { Button, Modal } from '@bareframe/react';\n\nexport default function Example() {\n  const [open, setOpen] = useState(false);\n  return (\n    <>\n      <Button variant="destructive" onPress={() => setOpen(true)}>Delete project</Button>\n      <Modal\n        isOpen={open}\n        onOpenChange={setOpen}\n        isDismissable\n        title="Delete project?"\n        footer={\n          <>\n            <Button variant="ghost" onPress={() => setOpen(false)}>Cancel</Button>\n            <Button variant="destructive" onPress={() => setOpen(false)}>Delete</Button>\n          </>\n        }\n      >\n        This deletes the project and its screens. It cannot be undone.\n      </Modal>\n    </>\n  );\n}`),
			ex('controlled', 'Controlled open', 'Drive visibility from React state.', `import { useState } from 'react';\nimport { Button, Modal } from '@bareframe/react';\n\nexport default function Example() {\n  const [open, setOpen] = useState(false);\n  return (\n    <>\n      <Button onPress={() => setOpen(true)}>Open settings</Button>\n      <Modal isOpen={open} onOpenChange={setOpen} isDismissable showCloseButton title="Settings">\n        Changes save as you go.\n      </Modal>\n    </>\n  );\n}`),
			ex('form', 'Form in a modal', 'Short forms fit well in modals.', `import { useState } from 'react';\nimport { Button, Field, Modal } from '@bareframe/react';\n\nexport default function Example() {\n  const [open, setOpen] = useState(false);\n  return (\n    <>\n      <Button variant="secondary" onPress={() => setOpen(true)}>Invite teammate</Button>\n      <Modal\n        isOpen={open}\n        onOpenChange={setOpen}\n        isDismissable\n        title="Invite teammate"\n        footer={<Button onPress={() => setOpen(false)}>Send invite</Button>}\n      >\n        <Field label="Email" type="email" />\n      </Modal>\n    </>\n  );\n}`),
		],
	},
	'dropdown-menu': {
		importName: 'DropdownMenu',
		samples: [
			ex('row-actions', 'Row actions', 'Handle the chosen action with onAction.', `import { useState } from 'react';\nimport { DropdownMenu } from '@bareframe/react';\n\nexport default function Example() {\n  const [last, setLast] = useState('');\n  return (\n    <div>\n      <DropdownMenu\n        label="Actions"\n        items={[\n          { id: 'rename', label: 'Rename' },\n          { id: 'duplicate', label: 'Duplicate' },\n          { id: 'delete', label: 'Delete' },\n        ]}\n        onAction={setLast}\n      />\n      <p>{last ? 'You chose: ' + last : 'Nothing chosen yet.'}</p>\n    </div>\n  );\n}`),
			ex('disabled-item', 'Unavailable action', 'Keep an action visible but disabled.', `import { DropdownMenu } from '@bareframe/react';\n\nexport default function Example() {\n  return (\n    <DropdownMenu\n      label="Export"\n      items={[\n        { id: 'png', label: 'PNG' },\n        { id: 'pdf', label: 'PDF' },\n        { id: 'figma', label: 'Figma (Pro plan)', disabled: true },\n      ]}\n    />\n  );\n}`),
			ex('account', 'Account menu', 'A short menu behind a name.', `import { DropdownMenu } from '@bareframe/react';\n\nexport default function Example() {\n  return (\n    <DropdownMenu\n      label="Sam Bines"\n      items={[\n        { id: 'settings', label: 'Settings' },\n        { id: 'billing', label: 'Billing' },\n        { id: 'sign-out', label: 'Sign out' },\n      ]}\n    />\n  );\n}`),
		],
	},
	tabs: {
		importName: 'Tabs',
		samples: [
			ex('settings', 'Settings sections', 'Your own tabs and panel content.', `import { Tabs } from '@bareframe/react';\n\nexport default function Example() {\n  return (\n    <Tabs\n      defaultValue="profile"\n      items={[\n        { id: 'profile', label: 'Profile', content: 'Name, photo and email.' },\n        { id: 'security', label: 'Security', content: 'Password and two-factor sign-in.' },\n        { id: 'billing', label: 'Billing', content: 'Plan, invoices and payment method.' },\n      ]}\n    />\n  );\n}`),
			ex('pills', 'Pills', 'A lighter style for filters within a page.', `import { Tabs } from '@bareframe/react';\n\nexport default function Example() {\n  return (\n    <Tabs\n      variant="pills"\n      defaultValue="all"\n      items={[\n        { id: 'all', label: 'All', content: '24 projects' },\n        { id: 'mine', label: 'Mine', content: '6 projects' },\n        { id: 'shared', label: 'Shared', content: '18 projects' },\n      ]}\n    />\n  );\n}`),
			ex('controlled', 'Controlled', 'Keep the open tab in state, for example to sync it with the URL.', `import { useState } from 'react';\nimport { Tabs } from '@bareframe/react';\n\nexport default function Example() {\n  const [tab, setTab] = useState('week');\n  return (\n    <div>\n      <Tabs\n        value={tab}\n        onChange={setTab}\n        items={[\n          { id: 'day', label: 'Day', content: 'Today' },\n          { id: 'week', label: 'Week', content: 'This week' },\n          { id: 'month', label: 'Month', content: 'This month' },\n        ]}\n      />\n      <p>Showing: {tab}</p>\n    </div>\n  );\n}`),
		],
	},
	breadcrumbs: {
		importName: 'Breadcrumbs',
		samples: [
			ex('page-trail', 'Page trail', 'Your own trail; the last item is the current page.', `import { Breadcrumbs } from '@bareframe/react';\n\nexport default function Example() {\n  return (\n    <Breadcrumbs\n      items={[\n        { href: '#', label: 'Projects' },\n        { href: '#', label: 'Checkout flow' },\n        { label: 'Payment screen' },\n      ]}\n    />\n  );\n}`),
			ex('short', 'Two levels', 'Short trails work too.', `import { Breadcrumbs } from '@bareframe/react';\n\nexport default function Example() {\n  return <Breadcrumbs aria-label="Settings trail" items={[{ href: '#', label: 'Settings' }, { label: 'Billing' }]} />;\n}`),
			ex('named', 'Named landmark', 'Give each trail its own aria-label when a page has more than one.', `import { Breadcrumbs } from '@bareframe/react';\n\nexport default function Example() {\n  return (\n    <Breadcrumbs\n      aria-label="Folder path"\n      items={[\n        { href: '#', label: 'Drive' },\n        { href: '#', label: 'Design' },\n        { label: 'Exports' },\n      ]}\n    />\n  );\n}`),
		],
	},
	pagination: {
		importName: 'Pagination',
		samples: [
			ex('controlled', 'Paged list', 'Pagination is controlled: keep the page in state.', `import { useState } from 'react';\nimport { Pagination } from '@bareframe/react';\n\nexport default function Example() {\n  const [page, setPage] = useState(1);\n  return (\n    <div>\n      <p>Showing results {(page - 1) * 10 + 1} to {page * 10} of 50</p>\n      <Pagination aria-label="Results pages" page={page} total={5} onPageChange={setPage} />\n    </div>\n  );\n}`),
			ex('first-last', 'At the ends', 'Previous and Next disable themselves on the first and last page.', `import { useState } from 'react';\nimport { Pagination } from '@bareframe/react';\n\nexport default function Example() {\n  const [page, setPage] = useState(3);\n  return <Pagination aria-label="Invoice pages" page={page} total={3} onPageChange={setPage} />;\n}`),
			ex('single', 'One page', 'With one page, both arrows are disabled.', `import { Pagination } from '@bareframe/react';\n\nexport default function Example() {\n  return <Pagination aria-label="Team pages" page={1} total={1} />;\n}`),
		],
	},
	accordion: {
		importName: 'Accordion',
		samples: [
			ex('faq', 'FAQ', 'Your own questions and answers.', `import { Accordion } from '@bareframe/react';\n\nexport default function Example() {\n  return (\n    <Accordion\n      items={[\n        { id: 'refunds', title: 'Can I get a refund?', content: 'Yes, within 30 days of purchase.' },\n        { id: 'seats', title: 'How do seats work?', content: 'Each person who signs in uses one seat.' },\n        { id: 'cancel', title: 'How do I cancel?', content: 'Go to Settings, then Billing, then Cancel plan.' },\n      ]}\n    />\n  );\n}`),
			ex('all-closed', 'Start closed', 'Pass an empty list to open nothing at first.', `import { Accordion } from '@bareframe/react';\n\nexport default function Example() {\n  return (\n    <Accordion\n      defaultExpandedKeys={[]}\n      items={[\n        { id: 'shipping', title: 'Shipping', content: 'Free over £50.' },\n        { id: 'returns', title: 'Returns', content: 'Free within 30 days.' },\n      ]}\n    />\n  );\n}`),
			ex('controlled', 'Controlled', 'Track which section is open.', `import { useState } from 'react';\nimport { Accordion } from '@bareframe/react';\n\nexport default function Example() {\n  const [open, setOpen] = useState<Set<string | number>>(new Set(['account']));\n  return (\n    <div>\n      <Accordion\n        expandedKeys={[...open].map(String)}\n        onExpandedChange={setOpen}\n        items={[\n          { id: 'account', title: 'Account', content: 'Email and password.' },\n          { id: 'privacy', title: 'Privacy', content: 'Who can see your projects.' },\n        ]}\n      />\n      <p>Open: {[...open].join(', ') || 'none'}</p>\n    </div>\n  );\n}`),
		],
	},
	toast: {
		importName: 'Toast',
		samples: [
			ex('saved', 'Saved', 'Confirm an action that worked.', `import { Toast } from '@bareframe/react';\n\nexport default function Example() {\n  return <Toast variant="success">Changes saved.</Toast>;\n}`),
			ex('error', 'Something failed', 'Say what failed and what to do next.', `import { Toast } from '@bareframe/react';\n\nexport default function Example() {\n  return <Toast variant="error">Couldn’t upload the file. Check your connection and try again.</Toast>;\n}`),
			ex('on-action', 'Shown after an action', 'Render a toast when something happens, then remove it.', `import { useState } from 'react';\nimport { Button, Toast } from '@bareframe/react';\n\nexport default function Example() {\n  const [shown, setShown] = useState(false);\n  return (\n    <div>\n      <Button\n        variant="secondary"\n        onPress={() => {\n          setShown(true);\n          setTimeout(() => setShown(false), 2500);\n        }}\n      >\n        Copy link\n      </Button>\n      {shown ? <Toast>Link copied.</Toast> : null}\n    </div>\n  );\n}`),
		],
	},
	progress: {
		importName: 'Progress',
		samples: [
			ex('upload', 'Upload', 'Name what is in progress; the bar is named by its label.', `import { Progress } from '@bareframe/react';\n\nexport default function Example() {\n  return <Progress label="Uploading 3 files" value={62} />;\n}`),
			ex('steps', 'Steps, not percent', 'Use max for counts of things.', `import { Progress } from '@bareframe/react';\n\nexport default function Example() {\n  return <Progress label="Onboarding, step 2 of 5" value={2} max={5} />;\n}`),
			ex('live', 'Live updates', 'Feed it a changing value.', `import { useEffect, useState } from 'react';\nimport { Progress } from '@bareframe/react';\n\nexport default function Example() {\n  const [value, setValue] = useState(0);\n  useEffect(() => {\n    const t = setInterval(() => setValue((v) => (v >= 100 ? 0 : v + 10)), 600);\n    return () => clearInterval(t);\n  }, []);\n  return <Progress label="Exporting screens" value={value} />;\n}`),
		],
	},
	spinner: {
		importName: 'Spinner',
		samples: [
			ex('loading-section', 'Loading a section', 'Say what is loading; the label is read out.', `import { Spinner } from '@bareframe/react';\n\nexport default function Example() {\n  return <Spinner label="Loading invoices" />;\n}`),
			ex('sizes', 'Sizes', 'Small inline, large for a whole area.', `import { Spinner } from '@bareframe/react';\n\nexport default function Example() {\n  return (\n    <div style={{ display: 'flex', gap: '1.5rem', alignItems: 'center' }}>\n      <Spinner size="sm" label="Saving" />\n      <Spinner size="md" label="Loading" />\n      <Spinner size="lg" label="Loading dashboard" />\n    </div>\n  );\n}`),
			ex('in-button', 'Inside a button', 'Buttons have their own loading state; use that rather than a Spinner.', `import { Button } from '@bareframe/react';\n\nexport default function Example() {\n  return <Button loading>Saving…</Button>;\n}`),
		],
	},
	skeleton: {
		importName: 'Skeleton',
		samples: [
			ex('text', 'Text placeholder', 'Hold the space while text loads.', `import { Skeleton } from '@bareframe/react';\n\nexport default function Example() {\n  return <Skeleton lines={3} />;\n}`),
			ex('card', 'Card placeholder', 'Combine with your own layout.', `import { Card, Skeleton } from '@bareframe/react';\n\nexport default function Example() {\n  return (\n    <Card title="Loading report">\n      <Skeleton lines={4} />\n    </Card>\n  );\n}`),
			ex('swap', 'Swap in the content', 'Show the skeleton until data arrives, and announce it.', `import { useEffect, useState } from 'react';\nimport { Skeleton } from '@bareframe/react';\n\nexport default function Example() {\n  const [ready, setReady] = useState(false);\n  useEffect(() => {\n    const t = setTimeout(() => setReady(true), 1500);\n    return () => clearTimeout(t);\n  }, []);\n  return <div aria-live="polite">{ready ? <p>3 new comments since yesterday.</p> : <Skeleton lines={2} />}</div>;\n}`),
		],
	},
	avatar: {
		importName: 'Avatar',
		samples: [
			ex('initials', 'Initials', 'With no photo, initials come from the name.', `import { Avatar } from '@bareframe/react';\n\nexport default function Example() {\n  return <Avatar name="Priya Patel" />;\n}`),
			ex('sizes', 'Sizes', 'Small in lists, large on profiles.', `import { Avatar } from '@bareframe/react';\n\nexport default function Example() {\n  return (\n    <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center' }}>\n      <Avatar name="Ava Chen" size="sm" />\n      <Avatar name="Ava Chen" size="md" />\n      <Avatar name="Ava Chen" size="lg" />\n    </div>\n  );\n}`),
			ex('with-name', 'Beside a name', 'Pair it with visible text in lists.', `import { Avatar } from '@bareframe/react';\n\nexport default function Example() {\n  return (\n    <div style={{ display: 'flex', gap: '0.6rem', alignItems: 'center' }}>\n      <Avatar name="Jordan Lee" size="sm" />\n      <span>Jordan Lee commented on Checkout</span>\n    </div>\n  );\n}`),
		],
	},
	table: {
		importName: 'Table',
		samples: [
			ex('data', 'Your data', 'Pass columns and rows; cells can be any React content.', `import { Badge, Table } from '@bareframe/react';\n\nexport default function Example() {\n  return (\n    <Table\n      caption="Invoices"\n      columns={[\n        { key: 'number', header: 'Invoice' },\n        { key: 'status', header: 'Status' },\n        { key: 'amount', header: 'Amount', align: 'end' },\n      ]}\n      rows={[\n        { number: '#1042', status: <Badge variant="success">Paid</Badge>, amount: '£48.00' },\n        { number: '#1043', status: <Badge variant="warning">Due</Badge>, amount: '£120.00' },\n      ]}\n    />\n  );\n}`),
			ex('striped', 'Striped', 'Stripes help scanning across wide rows.', `import { Table } from '@bareframe/react';\n\nexport default function Example() {\n  return (\n    <Table\n      striped\n      caption="Usage this week"\n      columns={[\n        { key: 'day', header: 'Day' },\n        { key: 'screens', header: 'Screens designed', align: 'end' },\n      ]}\n      rows={[\n        { day: 'Monday', screens: 12 },\n        { day: 'Tuesday', screens: 9 },\n        { day: 'Wednesday', screens: 15 },\n        { day: 'Thursday', screens: 7 },\n      ]}\n    />\n  );\n}`),
			ex('empty', 'No rows', 'Say why the table is empty.', `import { Table } from '@bareframe/react';\n\nexport default function Example() {\n  return (\n    <Table\n      caption="API keys"\n      columns={[\n        { key: 'name', header: 'Name' },\n        { key: 'created', header: 'Created' },\n      ]}\n      rows={[]}\n      emptyMessage="No API keys yet. Create one to connect your tools."\n    />\n  );\n}`),
		],
	},
	'empty-state': {
		importName: 'EmptyState',
		samples: [
			ex('first-run', 'First run', 'Explain what will appear here and how to start.', `import { EmptyState } from '@bareframe/react';\n\nexport default function Example() {\n  return <EmptyState title="No projects yet" description="Projects you create or are invited to appear here." actionLabel="New project" onAction={() => {}} />;\n}`),
			ex('no-results', 'No search results', 'Offer a way out of an empty search.', `import { EmptyState } from '@bareframe/react';\n\nexport default function Example() {\n  return <EmptyState title="No matches for “invoce”" description="Check the spelling or try a broader term." actionLabel="Clear search" onAction={() => {}} />;\n}`),
			ex('all-done', 'All done', 'Empty can be good news.', `import { EmptyState } from '@bareframe/react';\n\nexport default function Example() {\n  return <EmptyState title="You’re all caught up" description="New comments will show up here." actionLabel="View archive" onAction={() => {}} />;\n}`),
		],
	},
	'stat-card': {
		importName: 'StatCard',
		samples: [
			ex('growth', 'Growth', 'A metric that went up.', `import { StatCard } from '@bareframe/react';\n\nexport default function Example() {\n  return <StatCard label="Weekly active teams" value="128" delta="+12% vs last week" trend="up" />;\n}`),
			ex('drop', 'A drop', 'Use trend="down" so a fall is not shown in green.', `import { StatCard } from '@bareframe/react';\n\nexport default function Example() {\n  return <StatCard label="Checkout conversion" value="3.1%" delta="−0.4 pts vs last week" trend="down" />;\n}`),
			ex('row', 'A row of stats', 'Lay several out in a grid.', `import { StatCard } from '@bareframe/react';\n\nexport default function Example() {\n  return (\n    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(10rem, 1fr))', gap: '0.75rem' }}>\n      <StatCard label="Revenue" value="£12.4k" delta="+8%" trend="up" />\n      <StatCard label="Refunds" value="£310" delta="+2%" trend="down" />\n      <StatCard label="Open tickets" value="14" delta="No change" trend="neutral" />\n    </div>\n  );\n}`),
		],
	},
	calendar: {
		importName: 'Calendar',
		samples: [
			ex('pick', 'Pick a date', 'Read the chosen date from onChange.', `import { useState } from 'react';\nimport { Calendar } from '@bareframe/react';\n\nexport default function Example() {\n  const [picked, setPicked] = useState('');\n  return (\n    <div>\n      <Calendar aria-label="Delivery date" onChange={(d) => setPicked(d.toString())} />\n      <p>{picked ? 'Delivery on ' + picked : 'No date picked yet.'}</p>\n    </div>\n  );\n}`),
			ex('weekdays-only', 'Weekdays only', 'Block dates that cannot be booked.', `import { Calendar } from '@bareframe/react';\n\nexport default function Example() {\n  return <Calendar aria-label="Appointment" isDateUnavailable={(d) => { const day = new Date(d.toString()).getDay(); return day === 0 || day === 6; }} />;\n}`),
			ex('read-only', 'Read only', 'Show a calendar people can look at but not change.', `import { Calendar } from '@bareframe/react';\n\nexport default function Example() {\n  return <Calendar aria-label="Booked days" isReadOnly />;\n}`),
		],
	},
	datepicker: {
		importName: 'DatePicker',
		samples: [
			ex('field', 'Date field', 'Type a date or pick one from the calendar.', `import { DatePicker } from '@bareframe/react';\n\nexport default function Example() {\n  return <DatePicker label="Start date" />;\n}`),
			ex('required', 'Required', 'Mark the field as required in a form.', `import { DatePicker } from '@bareframe/react';\n\nexport default function Example() {\n  return (\n    <form>\n      <DatePicker label="Date of birth" isRequired />\n    </form>\n  );\n}`),
			ex('controlled', 'Controlled', 'Read the chosen date from onChange.', `import { useState } from 'react';\nimport { DatePicker } from '@bareframe/react';\n\nexport default function Example() {\n  const [due, setDue] = useState('');\n  return (\n    <div>\n      <DatePicker label="Due date" onChange={(d) => setDue(d ? d.toString() : '')} />\n      <p>{due ? 'Due ' + due : 'No due date.'}</p>\n    </div>\n  );\n}`),
		],
	},
});

let written = 0;
for (const [slug, spec] of Object.entries(SPECS)) {
	const dir = path.join(examplesRoot, slug);
	mkdirSync(dir, { recursive: true });
	for (const sample of spec.samples) {
		const filePath = path.join(dir, `${sample.file}.example.tsx`);
		if (existsSync(filePath) && slug === 'alert') continue;
		const content = sample.body.includes('import ')
			? `${sample.body}\n`
			: `import { ${spec.importName} } from '@bareframe/react';\n\n${sample.body}\n`;
		writeFileSync(filePath, content);
		written++;
	}
}

writeFileSync(
	path.join(root, 'prototype/src/components/library/doc-example-spec.json'),
	JSON.stringify(SPECS, null, 2),
);
console.log(`Wrote ${written} example files and doc-example-spec.json`);
