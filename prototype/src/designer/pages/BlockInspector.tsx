import { useId, useState } from 'react';
import { exampleText, IMAGE_SHAPES, MAX_COLUMNS, sampleOf, showOnOf, visibilityFor, type GridSettings, type ImageShape, type ShowOn } from '@bareframe/designer-core';
import type { PropControl } from '../../components/library/types';
import { useDesigner } from '../store';
import { nextRule, RuleFields } from '../flowmap/RuleFields';
import type { Connector, DesignNode, LayoutModel, Page } from '../types';
import { LIST_CONTROLS, controlsFor } from './blocks';
import { gridOf, isGrid, regridPage } from './grid';
import { duplicateNode, nudgeNode, removeNode, setWidth, startOnGrid, updateNode, widthOnGrid } from './pageEditing';
import { LATIN } from './readyMade';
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

/** A number that is only used once it makes sense, so it can be cleared and typed again. */
function NumberField({ label, value, min, max, onChange }: { label: string; value: number; min: number; max: number; onChange: (v: number) => void }) {
	const [text, setText] = useState<string | null>(null);
	return (
		<Row label={label}>
			{(id) => (
				<input
					id={id}
					type="number"
					min={min}
					max={max}
					value={text ?? value}
					onChange={(e) => {
						setText(e.target.value);
						const next = Number(e.target.value);
						if (e.target.value && Number.isInteger(next) && next >= min && next <= max) onChange(next);
					}}
					onBlur={() => setText(null)}
				/>
			)}
		</Row>
	);
}

function GapField({ label, gap, onChange }: { label: string; gap: number; onChange: (gap: number) => void }) {
	return (
		<Row label={label}>
			{(id) => (
				<select id={id} value={nearestGap(gap)} onChange={(e) => onChange(Number(e.target.value))}>
					{GAPS.map((g) => (
						<option key={g.value} value={g.value}>
							{g.label}
						</option>
					))}
				</select>
			)}
		</Row>
	);
}

/** The columns every page in the project lines up to. */
function PageGridFields({ showGrid, onShowGrid }: { showGrid: boolean; onShowGrid: (show: boolean) => void }) {
	const { state, dispatch } = useDesigner();
	const grid = gridOf(state.project);
	const set = (patch: Partial<GridSettings>) => dispatch({ type: 'setGrid', grid: { ...grid, ...patch } });
	return (
		<div className="inspector__section">
			<h3>Grid</h3>
			<NumberField label="Columns" value={grid.columns} min={1} max={MAX_COLUMNS} onChange={(columns) => set({ columns })} />
			<GapField label="Space between columns" gap={grid.gap} onChange={(gap) => set({ gap })} />
			<Check label="Always show the columns" checked={showGrid} onChange={onShowGrid} />
			<p className="inspector__hint">Used on every page. Drop a block beside another, or drag its right edge, and it lines up to these.</p>
		</div>
	);
}

/** The same as dragging the block's edge on the page. */
function WidthFields({ page, node, commit }: Props) {
	const { state } = useDesigner();
	const grid = gridOf(state.project);
	const width = widthOnGrid(page, node.id, grid);
	if (!width) return null;
	const { span, start, columns, onGrid } = width;
	const set = (next: { span: number; start?: number }) => commit(setWidth(page, node.id, next, grid), { mergeKey: `width:${node.id}` });
	return (
		<>
			<Row label="Width">
				{(id) => (
					<div className="inspector__range">
						<input
							id={id}
							type="range"
							min={1}
							max={columns}
							value={span}
							aria-valuetext={`${span} of ${columns} columns`}
							data-testid="block-width"
							onChange={(e) => set({ span: Number(e.target.value), start })}
						/>
						<output htmlFor={id}>
							{span} of {columns}
						</output>
					</div>
				)}
			</Row>
			{onGrid && span < columns ? (
				<Row label="Starts at">
					{(id) => (
						<select id={id} value={start ?? ''} onChange={(e) => set({ span, start: Number(e.target.value) || undefined })}>
							<option value="">Next free column (now {startOnGrid(page, node.id)})</option>
							{Array.from({ length: columns - span + 1 }, (_, i) => (
								<option key={i} value={i + 1}>
									Column {i + 1}
								</option>
							))}
						</select>
					)}
				</Row>
			) : null}
		</>
	);
}

const SHAPE_NAMES: Record<ImageShape, string> = { wide: 'Wide', square: 'Square', tall: 'Tall', banner: 'Banner', video: 'Video' };

function ImageFields({ page, node, commit }: Props) {
	const set = (patch: NonNullable<DesignNode['image']>) =>
		commit(updateNode(page, node.id, (n) => ({ ...n, image: { ...n.image, ...patch } })), { mergeKey: `image:${node.id}` });
	return (
		<>
			{node.image?.assetId ? null : (
				<Row label="Shape">
					{(id) => (
						<select id={id} value={node.image?.shape ?? 'wide'} onChange={(e) => set({ shape: e.target.value as ImageShape })}>
							{IMAGE_SHAPES.map((shape) => (
								<option key={shape} value={shape}>
									{SHAPE_NAMES[shape]}
								</option>
							))}
						</select>
					)}
				</Row>
			)}
			<Row label="What it shows">
				{(id) => <input id={id} value={node.image?.alt ?? ''} placeholder="A walker on a ridge" onChange={(e) => set({ alt: e.target.value })} />}
			</Row>
		</>
	);
}

function GroupFields({ page, node, commit }: Props) {
	const { layout } = node;
	const setLayout = (patch: Partial<LayoutModel>) =>
		commit(updateNode(page, node.id, (n) => ({ ...n, layout: { ...n.layout, ...patch } })));
	const isRoot = node.id === page.rootNodeId;
	const grid = isGrid(node);
	return (
		<>
			{grid ? (
				<NumberField
					label="Columns"
					value={layout.columns!}
					min={1}
					max={MAX_COLUMNS}
					onChange={(columns) => commit(regridPage(page, { columns: layout.columns!, gap: layout.gap }, { columns, gap: layout.gap }, node.id), { mergeKey: `columns:${node.id}` })}
				/>
			) : null}
			<GapField label="Space between" gap={layout.gap} onChange={(gap) => setLayout({ gap })} />
			{node.type === 'row' ? (
				<>
					{grid ? null : <Row label="Line up">
						{(id) => (
							<select id={id} value={layout.justify} onChange={(e) => setLayout({ justify: e.target.value as LayoutModel['justify'] })}>
								<option value="start">Left</option>
								<option value="center">Centre</option>
								<option value="end">Right</option>
								<option value="space-between">Spread out</option>
							</select>
						)}
					</Row>}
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
			{isRoot || layout.span ? null : (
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
	const links = project.connectors.filter((c) => c.fromNodeId === node.id && frames.get(c.fromFrameId)?.pageId === page.id);
	const main = links.find((c) => !c.when);
	const ruled = links.filter((c) => c.when);
	const others = project.pages.filter((p) => p.id !== page.id);
	const label = String(node.instance?.props?.children ?? node.instance?.props?.title ?? node.name) || 'Next';
	const pageIdOf = (c?: Connector) => (c ? (frames.get(c.toFrameId)?.pageId ?? '') : '');
	const nameOf = (c: Connector) => frames.get(c.toFrameId)?.name ?? 'that page';
	const options = others.map((p) => (
		<option key={p.id} value={p.id}>
			{p.name}
		</option>
	));
	const linked = new Set(links.map(pageIdOf));
	return (
		<>
			{ruled.map((c) => (
				<div key={c.id} className="inspector__row block-rule" data-testid="block-rule">
					<RuleFields link={c} to={nameOf(c)} />
					<select aria-label={`Where the rule for ${nameOf(c)} goes`} value={pageIdOf(c)} onChange={(e) => dispatch({ type: 'setConnectorTarget', connectorId: c.id, toPageId: e.target.value })}>
						{options}
					</select>
					<button type="button" className="btn-link" onClick={() => dispatch({ type: 'deleteConnector', connectorId: c.id })}>
						Remove this path
					</button>
				</div>
			))}
			<Row label={ruled.length ? 'Otherwise goes to' : 'Goes to'}>
				{(id) => (
					<>
						<select
							id={id}
							data-testid="block-link"
							value={pageIdOf(main)}
							disabled={others.length === 0}
							onChange={(e) => dispatch({ type: 'linkBlockToPage', pageId: page.id, nodeId: node.id, label, toPageId: e.target.value || null })}
						>
							<option value="">Nowhere yet</option>
							{options}
						</select>
						<p className="inspector__hint">{others.length ? 'Links the two pages on the journey.' : 'Add another page to link to it.'}</p>
					</>
				)}
			</Row>
			{others.length ? (
				<button
					type="button"
					className="btn btn-secondary btn-sm"
					data-testid="add-rule"
					onClick={() =>
						dispatch({
							type: 'addLinkRule',
							pageId: page.id,
							nodeId: node.id,
							label,
							toPageId: (others.find((p) => !linked.has(p.id)) ?? others[0]!).id,
							when: nextRule(links),
						})
					}
				>
					Go somewhere else if…
				</button>
			) : null}
		</>
	);
}

const TYPED = new Set(['field', 'input', 'textarea']);

/** What the prototype types into this field. */
function ExampleField({ page, node, commit }: Props) {
	const { state } = useDesigner();
	return (
		<Row label="Prototype fills in">
			{(id) => (
				<input
					id={id}
					data-testid="field-example"
					value={node.instance?.example ?? ''}
					maxLength={300}
					placeholder={exampleText({ ...node, instance: { ...node.instance!, example: undefined } }, sampleOf(state.project))}
					onChange={(e) =>
						commit(updateNode(page, node.id, (n) => ({ ...n, instance: { ...n.instance!, example: e.target.value || undefined } })), { mergeKey: `example:${node.id}` })
					}
				/>
			)}
		</Row>
	);
}

/** Edit the selected block, using the same controls as the component docs. */
export function BlockInspector({ page, node, commit, showGrid, onShowGrid }: Props & { showGrid: boolean; onShowGrid: (show: boolean) => void }) {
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
					<div className="inspector__latin" role="group" aria-label="Fill with Latin text">
						<span>Latin text</span>
						{Object.entries(LATIN).map(([length, text]) => (
							<button
								key={length}
								type="button"
								className="btn btn-secondary btn-sm"
								onClick={() => commit(updateNode(page, node.id, (n) => ({ ...n, content: { ...n.content, text } })))}
							>
								{length}
							</button>
						))}
					</div>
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

			{node.type === 'image' ? <ImageFields page={page} node={node} commit={commit} /> : null}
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
			{slug && TYPED.has(slug) ? <ExampleField page={page} node={node} commit={commit} /> : null}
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
			{isRoot ? <PageGridFields showGrid={showGrid} onShowGrid={onShowGrid} /> : <WidthFields page={page} node={node} commit={commit} />}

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
