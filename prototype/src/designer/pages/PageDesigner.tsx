import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { DesignDevice, DesignSpec } from '@bareframe/designer-core';
import { PROTOTYPE_VIEWPORT_PRESETS } from '../prototypeDeviceViewport';
import { resolveMapPreviewPage } from '../flowmap/resolveMapPreviewPage';
import { useDesigner } from '../store';
import type { Page } from '../types';
import { BlockInspector } from './BlockInspector';
import { PageView, type DropMark } from './PageView';
import { buildFragment, PALETTE, paletteItem } from './blocks';
import { insertFragment, moveNode, removeNode, slotAfter, slotForDrop } from './pageEditing';
import { isContainer } from './pageLayout';

type Dragging = { kind: 'new'; itemId: string } | { kind: 'move'; nodeId: string };

const NO_OUTGOING: string[] = [];
const FIRST = ['Basics', 'Ready-made', 'Actions', 'Forms', 'Layout'];
const GROUPS = [...new Set([...FIRST, ...PALETTE.map((i) => i.group)])];

function Palette({ onAdd, onDragStart }: { onAdd: (id: string) => void; onDragStart: (id: string) => void }) {
	const [query, setQuery] = useState('');
	const q = query.trim().toLowerCase();
	const items = q ? PALETTE.filter((i) => `${i.name} ${i.hint}`.toLowerCase().includes(q)) : PALETTE;
	return (
		<section className="palette" aria-label="Blocks" data-testid="palette">
			<h2>Blocks</h2>
			<input
				type="search"
				className="palette__search"
				placeholder="Find a block"
				aria-label="Find a block"
				value={query}
				onChange={(e) => setQuery(e.target.value)}
			/>
			{GROUPS.map((group) => {
				const inGroup = items.filter((i) => i.group === group);
				if (!inGroup.length) return null;
				return (
					<div key={group} className="palette__group">
						<h3>{group}</h3>
						<div className="palette__items">
							{inGroup.map((item) => (
								<button
									key={item.id}
									type="button"
									className="palette__item"
									title={item.hint}
									draggable
									data-block={item.id}
									onDragStart={(e) => {
										e.dataTransfer.setData('text/plain', item.name);
										e.dataTransfer.effectAllowed = 'copy';
										onDragStart(item.id);
									}}
									onClick={() => onAdd(item.id)}
								>
									{item.name}
								</button>
							))}
						</div>
					</div>
				);
			})}
			{items.length === 0 ? <p className="palette__none">No blocks match “{query}”.</p> : null}
		</section>
	);
}

type Props = {
	device: DesignDevice;
	/** Screens made with the old AI writer: opening one here starts from what it looked like. */
	designs: Map<string, DesignSpec>;
	projectId?: string;
	pagesList: React.ReactNode;
};

/** Lay out one page from real Bareframe components, at phone, tablet or desktop width. */
export function PageDesigner({ device, designs, projectId, pagesList }: Props) {
	const { state, dispatch } = useDesigner();
	const { project, ui } = state;
	const stored = project.pages.find((p) => p.id === ui.activePageId) ?? project.pages[0];
	const page = useMemo(
		() =>
			stored
				? resolveMapPreviewPage(stored, device, designs, project.productBrief?.description ?? project.name, NO_OUTGOING)
				: null,
		[stored, device, designs, project.productBrief?.description, project.name],
	);
	const selectedId = page && ui.selectedNodeId && page.nodes[ui.selectedNodeId] ? ui.selectedNodeId : null;

	const paneRef = useRef<HTMLDivElement>(null);
	const [paneWidth, setPaneWidth] = useState(0);
	const drag = useRef<Dragging | null>(null);
	const [drop, setDrop] = useState<DropMark>(null);

	useEffect(() => {
		const el = paneRef.current;
		if (!el) return;
		const ro = new ResizeObserver(() => setPaneWidth(el.clientWidth));
		ro.observe(el);
		setPaneWidth(el.clientWidth);
		return () => ro.disconnect();
	}, [Boolean(page)]);

	const commit = useCallback(
		(next: Page, opts: { select?: string | null; mergeKey?: string } = {}) => {
			if (next === page) {
				if (opts.select !== undefined) dispatch({ type: 'selectNode', nodeId: opts.select });
				return;
			}
			dispatch({ type: 'setPage', page: next, selectedNodeId: opts.select, mergeKey: opts.mergeKey });
		},
		[dispatch, page],
	);

	const add = (itemId: string) => {
		const item = paletteItem(itemId);
		if (!item || !page) return;
		const fragment = buildFragment(item.tree);
		commit(insertFragment(page, fragment, slotAfter(page, selectedId)), { select: fragment.rootId });
	};

	// Bring a block added off screen into view.
	useEffect(() => {
		if (!selectedId) return;
		paneRef.current?.querySelector(`[data-node-id="${selectedId}"]`)?.scrollIntoView({ block: 'nearest' });
	}, [selectedId]);

	useEffect(() => {
		const end = () => {
			drag.current = null;
			setDrop(null);
		};
		window.addEventListener('dragend', end);
		return () => window.removeEventListener('dragend', end);
	}, []);

	const editing = useMemo(
		() => ({
			selectedNodeId: selectedId,
			drop,
			onSelect: (nodeId: string) => dispatch({ type: 'selectNode', nodeId }),
			onDragStart: (nodeId: string, e: React.DragEvent) => {
				e.dataTransfer.setData('text/plain', nodeId);
				e.dataTransfer.effectAllowed = 'move';
				drag.current = { kind: 'move', nodeId };
			},
		}),
		[selectedId, drop, dispatch],
	);

	if (!page) {
		return (
			<div className="page-designer page-designer--empty">
				<div className="workspace-side">{pagesList}</div>
				<p className="page-designer__none">Add a page to start designing.</p>
			</div>
		);
	}

	const root = page.nodes[page.rootNodeId]!;

	const markFor = (e: React.DragEvent): DropMark => {
		const el = (e.target as Element).closest<HTMLElement>('[data-node-id]');
		const node = el ? page.nodes[el.dataset.nodeId!] : undefined;
		if (!el || !node || node.id === root.id) return { nodeId: root.id, place: 'inside', axis: 'y' };
		const rect = el.getBoundingClientRect();
		const axis = getComputedStyle(el.parentElement!).flexDirection === 'row' ? 'x' : 'y';
		const at = axis === 'x' ? (e.clientX - rect.left) / rect.width : (e.clientY - rect.top) / rect.height;
		// The middle of a group is inside it; its edges, and either half of a block, are beside it.
		if (isContainer(node) && at > 0.2 && at < 0.8) return { nodeId: node.id, place: 'inside', axis };
		return { nodeId: node.id, place: at < 0.5 ? 'before' : 'after', axis };
	};

	const preset = PROTOTYPE_VIEWPORT_PRESETS[device];
	const zoom = paneWidth ? Math.min(1, Math.max(0.2, (paneWidth - 48) / preset.width)) : 1;
	const selected = page.nodes[selectedId ?? page.rootNodeId]!;

	return (
		<div className="page-designer">
			<div className="workspace-side">
				{pagesList}
				<Palette onAdd={add} onDragStart={(itemId) => (drag.current = { kind: 'new', itemId })} />
			</div>
			<div
				className="page-designer__pane"
				ref={paneRef}
				data-testid="page-canvas"
				data-device={device}
				role="region"
				tabIndex={0}
				aria-label={`${page.name}, ${preset.label} size`}
				onClick={() => dispatch({ type: 'selectNode', nodeId: null })}
				onKeyDown={(e) => {
					if (e.key === 'Escape') dispatch({ type: 'selectNode', nodeId: null });
					else if ((e.key === 'Delete' || e.key === 'Backspace') && selectedId) commit(removeNode(page, selectedId), { select: null });
					else return;
					e.preventDefault();
				}}
				onDragOver={(e) => {
					if (!drag.current) return;
					e.preventDefault();
					e.dataTransfer.dropEffect = drag.current.kind === 'new' ? 'copy' : 'move';
					const next = markFor(e);
					setDrop((prev) =>
						prev?.nodeId === next?.nodeId && prev?.place === next?.place && prev?.axis === next?.axis ? prev : next,
					);
				}}
				onDragLeave={(e) => {
					if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDrop(null);
				}}
				onDrop={(e) => {
					const dragged = drag.current;
					drag.current = null;
					setDrop(null);
					if (!dragged) return;
					e.preventDefault();
					const mark = markFor(e)!;
					const slot = slotForDrop(page, mark.nodeId, mark.place);
					if (dragged.kind === 'move') {
						commit(moveNode(page, dragged.nodeId, slot), { select: dragged.nodeId });
						return;
					}
					const item = paletteItem(dragged.itemId);
					if (!item) return;
					const fragment = buildFragment(item.tree);
					commit(insertFragment(page, fragment, slot), { select: fragment.rootId });
				}}
			>
				<div className="page-designer__sheet" style={{ width: preset.width, zoom }}>
					<PageView
						page={page}
						width={preset.width}
						minHeight={preset.height}
						themeId={project.defaultThemeId}
						customTokens={project.customTokenOverrides}
						projectId={projectId}
						editing={editing}
					/>
					{root.children.length === 0 ? (
						<p className="page-designer__blank">
							<strong>This page is empty</strong>
							Drag a block here, or press one in the list to add it.
						</p>
					) : null}
				</div>
			</div>
			<aside className="workspace-inspector" aria-label="Block settings">
				<BlockInspector key={selected.id} page={page} node={selected} commit={commit} />
			</aside>
		</div>
	);
}
