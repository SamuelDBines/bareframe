import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { getScreenTemplate, type DesignDevice, type ScreenTemplateId } from '@bareframe/designer-core';
import { useDesigner } from '../store';
import type { Page } from '../types';

/** What a page dragged from this list carries onto the journey. */
export const PAGE_DRAG_TYPE = 'application/x-bareframe-page';

const STARTERS: ScreenTemplateId[] = ['login', 'register', 'dashboard', 'list', 'record-detail', 'checkout', 'settings'];

type Props = {
	view: 'design' | 'journey';
	device: DesignDevice;
	onOpenPage: (pageId: string) => void;
};

/** Every page in the project: open one to design it, or drag it onto the journey. */
export function PagesList({ view, device, onOpenPage }: Props) {
	const { state, dispatch } = useDesigner();
	const { project, ui } = state;
	const [adding, setAdding] = useState(false);
	const placed = useMemo(() => new Set(project.frames.filter((f) => !f.ghost).map((f) => f.pageId)), [project.frames]);
	const selectedPageId =
		view === 'design' ? ui.activePageId : project.frames.find((f) => f.id === ui.selectedFrameId)?.pageId;

	return (
		<section className="pages-list" aria-label="Pages">
			<div className="pages-list__head">
				<h2>Pages</h2>
				<button
					type="button"
					className="btn btn-secondary btn-sm"
					aria-expanded={adding}
					data-testid="new-page"
					onClick={() => setAdding((v) => !v)}
				>
					New page
				</button>
			</div>
			{adding ? (
				<NewPageForm
					existing={project.pages}
					onCancel={() => setAdding(false)}
					onCreate={(name, template) => {
						const pageId = `page-${Math.random().toString(36).slice(2, 10)}`;
						dispatch({ type: 'addPage', pageId, name, template: template ? { id: template, device } : undefined });
						setAdding(false);
						onOpenPage(pageId);
					}}
				/>
			) : null}
			{view === 'journey' && project.pages.length > 0 ? (
				<p className="pages-list__hint">Drag a page onto the canvas, or press Add.</p>
			) : null}
			<ul>
				{project.pages.map((page) => (
					<li
						key={page.id}
						className={`pages-list__item${page.id === selectedPageId ? ' is-current' : ''}`}
						draggable={view === 'journey'}
						data-testid="page-item"
						onDragStart={(e) => {
							e.dataTransfer.setData(PAGE_DRAG_TYPE, page.id);
							e.dataTransfer.effectAllowed = 'copy';
						}}
					>
						<button
							type="button"
							className="pages-list__name"
							aria-current={page.id === selectedPageId ? 'true' : undefined}
							onClick={() => {
								const frame = project.frames.find((f) => f.pageId === page.id && !f.ghost);
								if (view === 'journey' && frame) dispatch({ type: 'selectFrame', frameId: frame.id });
								else onOpenPage(page.id);
							}}
						>
							{page.name}
						</button>
						{placed.has(page.id) ? (
							view === 'journey' ? <span className="pages-list__state">On journey</span> : null
						) : view === 'journey' ? (
							<button
								type="button"
								className="btn btn-ghost btn-sm"
								aria-label={`Add ${page.name} to the journey`}
								data-testid="place-page"
								onClick={() => dispatch({ type: 'addFrame', pageId: page.id, ...nextSpot(project.frames) })}
							>
								Add
							</button>
						) : null}
						{view === 'design' ? <PageMenu page={page} onJourney={placed.has(page.id)} /> : null}
					</li>
				))}
			</ul>
			{project.pages.length === 0 && !adding ? (
				<p className="pages-list__hint">No pages yet. Add one to start designing.</p>
			) : null}
		</section>
	);
}

/** To the right of the last screen (stored positions are for phone-sized cards). */
function nextSpot(frames: { x: number; y: number; ghost?: boolean }[]) {
	const last = frames.filter((f) => !f.ghost).reduce<{ x: number; y: number } | null>((a, f) => (!a || f.x > a.x ? f : a), null);
	return last ? { x: last.x + 420, y: last.y } : { x: 96, y: 88 };
}

function NewPageForm({
	existing,
	onCreate,
	onCancel,
}: {
	existing: Page[];
	onCreate: (name: string, template: ScreenTemplateId | null) => void;
	onCancel: () => void;
}) {
	const [name, setName] = useState('');
	const [template, setTemplate] = useState<ScreenTemplateId | ''>('');
	const nameId = useId();
	const startId = useId();
	const input = useRef<HTMLInputElement>(null);
	useEffect(() => input.current?.focus(), []);

	const fallback = template ? getScreenTemplate(template).title : `Page ${existing.length + 1}`;
	return (
		<form
			className="pages-list__form"
			onSubmit={(e) => {
				e.preventDefault();
				onCreate(name.trim() || fallback, template || null);
			}}
			onKeyDown={(e) => e.key === 'Escape' && onCancel()}
		>
			<label htmlFor={nameId}>Name</label>
			<input ref={input} id={nameId} value={name} placeholder={fallback} maxLength={60} onChange={(e) => setName(e.target.value)} />
			<label htmlFor={startId}>Start with</label>
			<select id={startId} value={template} onChange={(e) => setTemplate(e.target.value as ScreenTemplateId | '')}>
				<option value="">A blank page</option>
				{STARTERS.map((id) => (
					<option key={id} value={id}>
						{getScreenTemplate(id).title}
					</option>
				))}
			</select>
			<div className="pages-list__form-actions">
				<button type="button" className="btn btn-ghost btn-sm" onClick={onCancel}>
					Cancel
				</button>
				<button type="submit" className="btn btn-primary btn-sm" data-testid="create-page">
					Add page
				</button>
			</div>
		</form>
	);
}

function PageMenu({ page, onJourney }: { page: Page; onJourney: boolean }) {
	const { dispatch } = useDesigner();
	const [open, setOpen] = useState(false);
	const ref = useRef<HTMLDivElement>(null);
	useEffect(() => {
		if (!open) return;
		const close = (e: PointerEvent) => {
			if (!ref.current?.contains(e.target as Node)) setOpen(false);
		};
		document.addEventListener('pointerdown', close);
		return () => document.removeEventListener('pointerdown', close);
	}, [open]);

	return (
		<div className="page-menu" ref={ref} onKeyDown={(e) => e.key === 'Escape' && setOpen(false)}>
			<button
				type="button"
				className="page-menu__open"
				aria-label={`More for ${page.name}`}
				aria-expanded={open}
				onClick={() => setOpen((v) => !v)}
			>
				<span aria-hidden>⋯</span>
			</button>
			{open ? (
				<div className="page-menu__panel">
					<button
						type="button"
						onClick={() => {
							const next = window.prompt('Page name', page.name)?.trim();
							if (next && next !== page.name) dispatch({ type: 'renamePage', pageId: page.id, name: next });
							setOpen(false);
						}}
					>
						Rename
					</button>
					<button
						type="button"
						onClick={() => {
							dispatch({ type: 'duplicatePage', pageId: page.id });
							setOpen(false);
						}}
					>
						Duplicate
					</button>
					<button
						type="button"
						className="is-danger"
						onClick={() => {
							const extra = onJourney ? ' and its links on the journey' : '';
							if (window.confirm(`Delete “${page.name}”${extra}?`)) dispatch({ type: 'deletePage', pageId: page.id });
							setOpen(false);
						}}
					>
						Delete
					</button>
				</div>
			) : null}
		</div>
	);
}
