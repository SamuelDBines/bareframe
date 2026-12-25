import { useId, useState } from 'react';
import { showOnOf, visibilityFor, type ShowOn } from '@bareframe/designer-core';
import type { PropControl } from '../../components/library/types';
import { useDesigner } from '../store';
import type { DesignNode, LayoutModel, Page } from '../types';
import { LIST_CONTROLS, controlsFor } from './blocks';
import { duplicateNode, nudgeNode, removeNode, updateNode } from './pageEditing';
import { isContainer, stacksOnPhone } from './pageLayout';

type Commit = (page: Page, opts?: { select?: string | null; mergeKey?: string }) => void;

type Props = { page: Page; node: DesignNode; commit: Commit };

function Row({ label, children }: { label: string; children: (id: string) => React.ReactNode }) {
	const id = useId();
	return (
		<div className="inspector__row">
			<label htmlFor={id}>{label}</label>
			{children(id)}
		</div>
	);
}

function Check({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
	return (
		<label className="inspector__check">
			<input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
			{label}
		</label>
	);
}

function PropField({ control, value, onChange }: { control: PropControl; value: unknown; onChange: (v: unknown) => void }) {
	if (control.kind === 'boolean') return <Check label={control.label} checked={Boolean(value)} onChange={onChange} />;
	return (
		<Row label={control.label}>
			{(id) =>
				control.kind === 'select' ? (
					<select id={id} value={String(value ?? '')} onChange={(e) => onChange(e.target.value)}>
						{(control.options ?? []).map((o) => (
							<option key={o} value={o}>
								{o}
							</option>
						))}
					</select>
				) : control.kind === 'textarea' ? (
					<textarea id={id} rows={3} value={String(value ?? '')} onChange={(e) => onChange(e.target.value)} />
				) : control.kind === 'number' ? (
					<input
						id={id}
						type="number"
						min={control.min}
						max={control.max}
						step={control.step}
						value={typeof value === 'number' ? value : ''}
						onChange={(e) => {
							const n = e.target.valueAsNumber;
							if (Number.isFinite(n)) onChange(Math.min(control.max ?? n, Math.max(control.min ?? n, n)));
						}}
					/>
				) : (
					<input id={id} value={String(value ?? '')} onChange={(e) => onChange(e.target.value)} />
				)
			}
		</Row>
	);
}

/** Keeps the text as typed (blank lines and all) while the block gets the tidy list. */
function ListField({ label, hint, lines, onChange }: { label: string; hint?: string; lines: string[]; onChange: (lines: string[]) => void }) {
	const [text, setText] = useState(lines.join('\n'));
	return (
		<Row label={label}>
			{(id) => (
				<>
					<textarea
						id={id}
						rows={4}
						value={text}
						aria-describedby={hint ? `${id}-hint` : undefined}
						onChange={(e) => {
							setText(e.target.value);
							onChange(
								e.target.value
									.split('\n')
									.map((l) => l.trim())
									.filter(Boolean),
							);
						}}
					/>
					{hint ? (
						<p className="inspector__hint" id={`${id}-hint`}>
							{hint}
						</p>
					) : null}
				</>
			)}
		</Row>
	);
}

const GAPS = [
	{ value: 0, label: 'None' },
	{ value: 8, label: 'Small' },
	{ value: 16, label: 'Medium' },
	{ value: 24, label: 'Large' },
	{ value: 40, label: 'Extra large' },
];

function nearestGap(gap: number) {
	return GAPS.reduce((a, g) => (Math.abs(g.value - gap) < Math.abs(a.value - gap) ? g : a)).value;
}

function GroupFields({ page, node, commit }: Props) {
	const { layout } = node;
	const setLayout = (patch: Partial<LayoutModel>) =>
		commit(updateNode(page, node.id, (n) => ({ ...n, layout: { ...n.layout, ...patch } })));
	const isRoot = node.id === page.rootNodeId;
	return (
		<>
			<Row label="Space between">
				{(id) => (
					<select id={id} value={nearestGap(layout.gap)} onChange={(e) => setLayout({ gap: Number(e.target.value) })}>
						{GAPS.map((g) => (
							<option key={g.value} value={g.value}>
								{g.label}
							</option>
						))}
					</select>
				)}
			</Row>
			{node.type === 'row' ? (
				<>
					<Row label="Line up">
						{(id) => (
							<select id={id} value={layout.justify} onChange={(e) => setLayout({ justify: e.target.value as LayoutModel['justify'] })}>
								<option value="start">Left</option>
								<option value="center">Centre</option>
								<option value="end">Right</option>
								<option value="space-between">Spread out</option>
							</select>
						)}
					</Row>
					<Check
						label="Stack on phones"
						checked={stacksOnPhone(node, page)}
						onChange={(stack) =>
							commit(
								updateNode(page, node.id, (n) => ({
									...n,
									overrides: {
										...n.overrides,
										base: { layout: stack ? { mode: 'column', align: 'stretch' } : { mode: 'row' } },
										md: { layout: { mode: 'row', align: n.layout.align } },
									},
								})),
							)
						}
					/>
				</>
			) : (
				<Row label="Align">
					{(id) => (
						<select id={id} value={layout.align} onChange={(e) => setLayout({ align: e.target.value as LayoutModel['align'] })}>
							<option value="stretch">Fill the width</option>
							<option value="start">Left</option>
							<option value="center">Centre</option>
							<option value="end">Right</option>
						</select>
					)}
				</Row>
			)}
			{isRoot ? null : (
				<Row label="Widest it can be">
					{(id) => (
						<select
							id={id}
							value={layout.maxWidth ?? ''}
							onChange={(e) => setLayout({ maxWidth: e.target.value ? Number(e.target.value) : undefined })}
						>
							<option value="">Full page</option>
							<option value="720">Reading width</option>
							<option value="420">Form width</option>
							{layout.maxWidth && ![720, 420].includes(layout.maxWidth) ? (
								<option value={layout.maxWidth}>{layout.maxWidth}px</option>
							) : null}
						</select>
					)}
				</Row>
			)}
		</>
	);
}

function LinkField({ page, node }: { page: Page; node: DesignNode }) {
	const { state, dispatch } = useDesigner();
	const { project } = state;
	const frames = new Map(project.frames.map((f) => [f.id, f]));
	const link = project.connectors.find((c) => c.fromNodeId === node.id && frames.get(c.fromFrameId)?.pageId === page.id);
	const others = project.pages.filter((p) => p.id !== page.id);
	const label = String(node.instance?.props?.children ?? node.instance?.props?.title ?? node.name) || 'Next';
	return (
		<Row label="Goes to">
			{(id) => (
				<>
					<select
						id={id}
						data-testid="block-link"
						value={link ? (frames.get(link.toFrameId)?.pageId ?? '') : ''}
						disabled={others.length === 0}
						onChange={(e) =>
							dispatch({
								type: 'linkBlockToPage',
								pageId: page.id,
								nodeId: node.id,
								label,
								toPageId: e.target.value || null,
							})
						}
					>
						<option value="">Nowhere yet</option>
						{others.map((p) => (
							<option key={p.id} value={p.id}>
								{p.name}
							</option>
						))}
					</select>
					<p className="inspector__hint">
						{others.length ? 'Links the two pages on the journey.' : 'Add another page to link to it.'}
					</p>
				</>
			)}
		</Row>
	);
}

/** Edit the selected block, using the same controls as the component docs. */
export function BlockInspector({ page, node, commit }: Props) {
	const isRoot = node.id === page.rootNodeId;
	const siblings = node.parentId ? (page.nodes[node.parentId]?.children ?? []) : [];
	const index = siblings.indexOf(node.id);
	const slug = node.instance?.definitionId;
	const list = slug ? LIST_CONTROLS[slug] : undefined;

	const setProps = (patch: Record<string, unknown>) =>
		commit(
			updateNode(page, node.id, (n) => ({
				...n,
				instance: {
					...n.instance!,
					variantKey: patch.variant === undefined ? n.instance!.variantKey : String(patch.variant),
					props: { ...n.instance!.props, ...patch },
				},
			})),
			{ mergeKey: `prop:${node.id}:${Object.keys(patch).join()}` },
		);

	return (
		<div className="inspector" data-testid="block-inspector">
			<div className="inspector__head">
				<h2>{isRoot ? 'Page layout' : node.name}</h2>
				{node.parentId && node.parentId !== page.rootNodeId ? (
					<button type="button" className="btn-link" onClick={() => commit(page, { select: node.parentId })}>
						Select {page.nodes[node.parentId]?.name.toLowerCase()}
					</button>
				) : null}
			</div>

			{node.type === 'text' ? (
				<>
					<Row label="Text">
						{(id) => (
							<textarea
								id={id}
								rows={3}
								value={node.content?.text ?? ''}
								onChange={(e) =>
									commit(
										updateNode(page, node.id, (n) => ({ ...n, content: { ...n.content, text: e.target.value } })),
										{ mergeKey: `text:${node.id}` },
									)
								}
							/>
						)}
					</Row>
					<Row label="Style">
						{(id) => (
							<select
								id={id}
								value={node.content?.textTag ?? 'p'}
								onChange={(e) =>
									commit(
										updateNode(page, node.id, (n) => ({
											...n,
											name: e.target.value === 'p' ? 'Text' : 'Heading',
											content: { ...n.content, textTag: e.target.value as 'h1' | 'h2' | 'h3' | 'p' },
										})),
									)
								}
							>
								<option value="h1">Large heading</option>
								<option value="h2">Heading</option>
								<option value="h3">Small heading</option>
								<option value="p">Paragraph</option>
							</select>
						)}
					</Row>
				</>
			) : null}

			{slug
				? controlsFor(slug).map((control) => (
						<PropField
							key={control.prop}
							control={control}
							value={
								node.instance?.props?.[control.prop] ?? (control.prop === 'variant' ? node.instance?.variantKey : undefined)
							}
							onChange={(v) => setProps({ [control.prop]: v })}
						/>
					))
				: null}
			{list ? (
				<ListField
					key={node.id}
					label={list.label}
					hint={list.hint}
					lines={list.read(node.instance?.props ?? {})}
					onChange={(lines) => lines.length && setProps(list.write(lines, node.instance?.props ?? {}))}
				/>
			) : null}
			{slug === 'button' || slug === 'card' ? <LinkField page={page} node={node} /> : null}
			{isContainer(node) ? <GroupFields page={page} node={node} commit={commit} /> : null}

			{isRoot ? null : (
				<Row label="Show on">
					{(id) => (
						<select
							id={id}
							value={showOnOf(node) ?? ''}
							onChange={(e) =>
								commit(updateNode(page, node.id, (n) => ({ ...n, visibility: visibilityFor((e.target.value || undefined) as ShowOn | undefined) })))
							}
						>
							<option value="">Every size</option>
							<option value="phone">Phones only</option>
							<option value="larger">Tablet and desktop only</option>
						</select>
					)}
				</Row>
			)}

			{isRoot ? null : (
				<div className="inspector__actions">
					<button type="button" className="btn btn-secondary btn-sm" disabled={index <= 0} onClick={() => commit(nudgeNode(page, node.id, -1))}>
						Move up
					</button>
					<button
						type="button"
						className="btn btn-secondary btn-sm"
						disabled={index >= siblings.length - 1}
						onClick={() => commit(nudgeNode(page, node.id, 1))}
					>
						Move down
					</button>
					<button
						type="button"
						className="btn btn-secondary btn-sm"
						onClick={() => {
							const copy = duplicateNode(page, node.id);
							commit(copy.page, { select: copy.newId });
						}}
					>
						Duplicate
					</button>
					<button
						type="button"
						className="btn btn-secondary btn-sm"
						data-testid="delete-block"
						onClick={() => commit(removeNode(page, node.id), { select: null })}
					>
						Delete
					</button>
				</div>
			)}
		</div>
	);
}
