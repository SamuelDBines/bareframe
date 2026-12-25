import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { buildPage, type DesignDevice, type DesignSpec } from '@bareframe/designer-core';
import { PROTOTYPE_VIEWPORT_PRESETS } from '../prototypeDeviceViewport';
import { resolveMapPreviewPage } from '../flowmap/resolveMapPreviewPage';
import { useDesigner } from '../store';
import type { Page } from '../types';
import { BlockInspector } from './BlockInspector';
import { dropTarget, type DropMark } from './dropTarget';
import { gridOf } from './grid';
import { PageView } from './PageView';
import type { PanelName } from './PanelTabs';
import { buildFragment, newNodeId, paletteItem, starterProps } from './blocks';
import { Palette } from './Palette';
import { dropBeside, dropOnGrid, insertFragment, moveNode, removeNode, setWidth, slotAfter, slotForDrop, startOnGrid, widthOnGrid } from './pageEditing';
import { PAGE_CONTENT_MAX } from './pageLayout';
import { breakpointForWidth } from '../breakpoints';
import { READY_PAGES, readyPage } from './readyMade';

type Dragging = { kind: 'new'; itemId: string } | { kind: 'move'; nodeId: string };

const NO_OUTGOING: string[] = [];
type Props = {
	device: DesignDevice;
	/** Screens made with the old AI writer: opening one here starts from what it looked like. */
	designs: Map<string, DesignSpec>;
	projectId?: string;
	pagesList: React.ReactNode;
	/** Which side panel is open where there isn't room for both. */
	panel: PanelName | null;
	onPanelChange: (panel: PanelName | null) => void;
	tabs: React.ReactNode;
};

const SHOW_GRID_KEY = 'bareframe:show-grid';

function savedShowGrid() {
	try {
		return localStorage.getItem(SHOW_GRID_KEY) === '1';
	} catch {
		return false;
	}
}

/** Lay out one page from real Bareframe components, at phone, tablet or desktop width. */
export function PageDesigner({ device, designs, projectId, pagesList, panel, onPanelChange, tabs }: Props) {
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
	const [showGrid, setShowGrid] = useState(savedShowGrid);
	const grid = gridOf(project);
	const width = PROTOTYPE_VIEWPORT_PRESETS[device].width;
	const zoom = paneWidth ? Math.min(1, Math.max(0.2, (paneWidth - 48) / width)) : 1;
	const breakpoint = breakpointForWidth(width);
	const narrow = breakpoint === 'base' || breakpoint === 'sm';
	const latest = useRef(page);
	latest.current = page;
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
		const fragment = buildFragment(item.tree, grid);
		commit(insertFragment(page, fragment, slotAfter(page, selectedId)), { select: fragment.rootId });
	};

	/** A whole page fills an empty page; anywhere else it becomes a new one, so nothing is overwritten. */
	const addReadyPage = (id: string) => {
		const ready = readyPage(id);
		if (!ready || !page) return;
		if (page.nodes[page.rootNodeId]!.children.length > 0) {
			dispatch({ type: 'addPage', pageId: `page-${newNodeId()}`, name: ready.name, blocks: ready.blocks });
			return;
		}
		const { rootId, nodes } = buildPage(ready.blocks, newNodeId, starterProps, grid);
		commit({ ...page, rootNodeId: rootId, nodes, handEdited: true }, { select: null });
	};

	// A new page is read from the top.
	useEffect(() => {
		paneRef.current?.scrollTo({ top: 0 });
	}, [page?.id]);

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

	const canResize = Boolean(page && selectedId && !narrow && widthOnGrid(page, selectedId, grid));
	const resize = useRef((_nodeId: string, _e: React.MouseEvent) => {});
	resize.current = (nodeId, e) => {
		const block = (e.target as Element).closest<HTMLElement>('[data-node-id]');
		const outer = block?.parentElement;
		const now = page && widthOnGrid(page, nodeId, grid);
		if (!page || !outer || !now || e.button !== 0) return;
		e.preventDefault();
		const parent = page.nodes[page.nodes[nodeId]!.parentId!]!;
		const [, right, , left] = parent.layout.padding;
		const box = outer.getBoundingClientRect();
		const inner = box.width - (left + right) * zoom;
		const span = parent.id === page.rootNodeId ? Math.min(inner, PAGE_CONTENT_MAX * zoom) : inner;
		const column = (span + (now.onGrid ? parent.layout.gap : grid.gap) * zoom) / now.columns;
		const start = startOnGrid(page, nodeId);
		const from = box.left + left * zoom + (inner - span) / 2 + (start - 1) * column;
		const move = (ev: MouseEvent) => {
			const next = setWidth(latest.current!, nodeId, { span: Math.min(Math.round((ev.clientX - from) / column) || 1, now.columns - start + 1), start: now.start }, grid);
			if (next !== latest.current) dispatch({ type: 'setPage', page: next, selectedNodeId: nodeId, mergeKey: `width:${nodeId}` });
		};
		const stop = () => {
			for (const type of ['mousemove', 'pointermove'] as const) window.removeEventListener(type, move);
			for (const type of ['mouseup', 'pointerup', 'pointercancel'] as const) window.removeEventListener(type, stop);
			document.body.classList.remove('is-resizing-block');
		};
		for (const type of ['mousemove', 'pointermove'] as const) window.addEventListener(type, move);
		for (const type of ['mouseup', 'pointerup', 'pointercancel'] as const) window.addEventListener(type, stop);
		document.body.classList.add('is-resizing-block');
	};

	const editing = useMemo(
		() => ({
			selectedNodeId: selectedId,
			drop,
			grid,
			showGrid,
			onSelect: (nodeId: string) => {
				dispatch({ type: 'selectNode', nodeId });
				// On a phone the settings open under the page; it doesn't change size, so nothing jumps.
				if (window.matchMedia('(max-width: 700px)').matches) onPanelChange('settings');
			},
			onResizeStart: canResize ? (nodeId: string, e: React.MouseEvent) => resize.current(nodeId, e) : undefined,
			onDragStart: (nodeId: string, e: React.DragEvent) => {
				e.dataTransfer.setData('text/plain', nodeId);
				e.dataTransfer.effectAllowed = 'move';
				drag.current = { kind: 'move', nodeId };
			},
		}),
		[selectedId, drop, dispatch, grid, showGrid, canResize, onPanelChange],
	);

	if (!page) {
		return (
			<div className="page-designer page-designer--empty" data-panel={panel ?? undefined}>
				{tabs}
				<div className="workspace-side">{pagesList}</div>
				<p className="page-designer__none">Add a page to start designing.</p>
			</div>
		);
	}

	const root = page.nodes[page.rootNodeId]!;

	const markFor = (e: React.DragEvent): DropMark =>
		dropTarget(e.target as Element, { x: e.clientX, y: e.clientY }, {
			page,
			zoom,
			narrow,
			draggedId: drag.current?.kind === 'move' ? drag.current.nodeId : undefined,
		});

	const changeShowGrid = (show: boolean) => {
		setShowGrid(show);
		try {
			localStorage.setItem(SHOW_GRID_KEY, show ? '1' : '0');
		} catch {
			/* It just won't be remembered. */
		}
	};

	const preset = PROTOTYPE_VIEWPORT_PRESETS[device];
	const selected = page.nodes[selectedId ?? page.rootNodeId]!;

	return (
		<div className="page-designer" data-panel={panel ?? undefined}>
			{tabs}
			<div className="workspace-side">
				{pagesList}
				<Palette onAdd={add} onAddPage={addReadyPage} onDragStart={(itemId) => (drag.current = { kind: 'new', itemId })} />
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
					setDrop((prev) => (JSON.stringify(prev) === JSON.stringify(next) ? prev : next));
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
					const mark = markFor(e);
					const item = dragged.kind === 'new' ? paletteItem(dragged.itemId) : undefined;
					const dropped = dragged.kind === 'move' ? dragged.nodeId : item ? buildFragment(item.tree, grid) : null;
					if (!mark || !dropped) return;
					const select = typeof dropped === 'string' ? dropped : dropped.rootId;
					if (mark.place === 'grid') commit(dropOnGrid(page, mark.nodeId, dropped, mark.spot!), { select });
					else if (mark.place === 'left' || mark.place === 'right') commit(dropBeside(page, mark.nodeId, mark.place, dropped, grid), { select });
					else {
						const slot = slotForDrop(page, mark.nodeId, mark.place);
						commit(typeof dropped === 'string' ? moveNode(page, dropped, slot) : insertFragment(page, dropped, slot), { select });
					}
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
						<BlankPage zoom={zoom} onPick={addReadyPage} />
					) : null}
				</div>
			</div>
			<aside className="workspace-inspector" aria-label="Block settings">
				<BlockInspector key={selected.id} page={page} node={selected} commit={commit} showGrid={showGrid} onShowGrid={changeShowGrid} />
			</aside>
		</div>
	);
}

const STARTERS = ['landing', 'sign-in', 'register', 'dashboard', 'shop', 'checkout'];

/** Shown on an empty page, at the same size however far the page is zoomed out. */
function BlankPage({ zoom, onPick }: { zoom: number; onPick: (id: string) => void }) {
	const starters = READY_PAGES.filter((page) => STARTERS.includes(page.id));
	return (
		<div className="page-designer__blank" style={{ zoom: 1 / zoom }} data-testid="blank-page">
			<strong>This page is empty</strong>
			<p>Drag a block here, or start from a whole page:</p>
			<div className="page-designer__starters">
				{starters.map((page) => (
					<button
						key={page.id}
						type="button"
						className="btn btn-secondary btn-sm"
						onClick={(e) => {
							e.stopPropagation();
							onPick(page.id);
						}}
					>
						{page.name}
					</button>
				))}
			</div>
		</div>
	);
}
