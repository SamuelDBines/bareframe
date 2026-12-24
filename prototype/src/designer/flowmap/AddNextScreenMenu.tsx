import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { getScreenTemplate, listScreenTemplates, type ScreenTemplateId } from '@bareframe/designer-core';

export type AddScreenChoice = { kind: 'blank' } | { kind: 'page'; pageId: string } | { kind: 'template'; id: ScreenTemplateId; title: string };

/** The screens people add most often, shown before they search. */
const QUICK_PICKS: ScreenTemplateId[] = [
	'login',
	'register',
	'onboarding',
	'generic-form',
	'list',
	'record-detail',
	'search',
	'dashboard',
	'checkout',
	'order-confirmation',
	'settings',
	'error-404',
];

type Props = {
	/** Viewport position (relative to the flow map) to open at. */
	x: number;
	y: number;
	fromName: string;
	/** Pages in this project it doesn't lead to yet. */
	pages: { id: string; name: string }[];
	onPick: (choice: AddScreenChoice) => void;
	onClose: () => void;
};

export function AddNextScreenMenu({ x, y, fromName, pages, onPick, onClose }: Props) {
	const [query, setQuery] = useState('');
	const ref = useRef<HTMLDivElement>(null);
	const inputRef = useRef<HTMLInputElement>(null);
	const titleId = useId();

	const templates = useMemo(() => {
		const q = query.trim().toLowerCase();
		if (!q) return QUICK_PICKS.map((id) => getScreenTemplate(id));
		return listScreenTemplates()
			.filter((t) => `${t.title} ${t.description} ${t.category}`.toLowerCase().includes(q))
			.slice(0, 12);
	}, [query]);

	const q = query.trim().toLowerCase();
	const matchingPages = pages.filter((p) => !q || p.name.toLowerCase().includes(q));

	useEffect(() => {
		inputRef.current?.focus();
		const onDown = (e: PointerEvent) => {
			if (!ref.current?.contains(e.target as Node)) onClose();
		};
		window.addEventListener('pointerdown', onDown, true);
		return () => window.removeEventListener('pointerdown', onDown, true);
	}, [onClose]);

	return (
		<div
			ref={ref}
			className="add-next-menu"
			style={{ left: x, top: y }}
			role="dialog"
			aria-labelledby={titleId}
			data-testid="add-next-menu"
			onKeyDown={(e) => {
				if (e.key === 'Escape') {
					e.stopPropagation();
					onClose();
				}
			}}
			onWheel={(e) => e.stopPropagation()}
		>
			<p className="add-next-menu__title" id={titleId}>
				Next page after <strong>{fromName}</strong>
			</p>
			<input
				ref={inputRef}
				className="add-next-menu__search"
				type="search"
				placeholder="Find a page, e.g. payment"
				aria-label="Find a page"
				value={query}
				onChange={(e) => setQuery(e.target.value)}
				onKeyDown={(e) => {
					if (e.key !== 'Enter') return;
					if (q && matchingPages[0]) onPick({ kind: 'page', pageId: matchingPages[0].id });
					else if (templates[0]) onPick({ kind: 'template', id: templates[0].id, title: templates[0].title });
				}}
			/>
			<div className="add-next-menu__scroll">
			{matchingPages.length ? (
				<>
					<p className="add-next-menu__label">Your pages</p>
					<div className="add-next-menu__grid">
						{matchingPages.map((p) => (
							<button
								key={p.id}
								type="button"
								className="add-next-menu__item"
								data-testid="link-existing-page"
								onClick={() => onPick({ kind: 'page', pageId: p.id })}
							>
								{p.name}
							</button>
						))}
					</div>
				</>
			) : null}
			<p className="add-next-menu__label">New page from a template</p>
			<div className="add-next-menu__grid">
				{templates.map((t) => (
					<button
						key={t.id}
						type="button"
						className="add-next-menu__item"
						title={t.description}
						onClick={() => onPick({ kind: 'template', id: t.id, title: t.title })}
					>
						{t.title}
					</button>
				))}
				{templates.length === 0 ? <p className="add-next-menu__empty">No templates match “{query}”.</p> : null}
			</div>
			</div>
			<button type="button" className="add-next-menu__blank" onClick={() => onPick({ kind: 'blank' })}>
				Blank page
			</button>
		</div>
	);
}
