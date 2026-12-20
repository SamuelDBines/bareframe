import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { getScreenTemplate, listScreenTemplates, type ScreenTemplateId } from '@bareframe/designer-core';

export type AddScreenChoice = { kind: 'blank' } | { kind: 'template'; id: ScreenTemplateId; title: string };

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
	onPick: (choice: AddScreenChoice) => void;
	onClose: () => void;
};

export function AddNextScreenMenu({ x, y, fromName, onPick, onClose }: Props) {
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
				Next screen after <strong>{fromName}</strong>
			</p>
			<input
				ref={inputRef}
				className="add-next-menu__search"
				type="search"
				placeholder="Find a screen, e.g. payment"
				aria-label="Find a screen"
				value={query}
				onChange={(e) => setQuery(e.target.value)}
				onKeyDown={(e) => {
					if (e.key === 'Enter' && templates[0]) onPick({ kind: 'template', id: templates[0].id, title: templates[0].title });
				}}
			/>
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
				{templates.length === 0 ? <p className="add-next-menu__empty">No screens match “{query}”.</p> : null}
			</div>
			<button type="button" className="add-next-menu__blank" onClick={() => onPick({ kind: 'blank' })}>
				Blank screen
			</button>
		</div>
	);
}
