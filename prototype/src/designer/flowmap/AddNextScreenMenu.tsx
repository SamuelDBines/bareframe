import { useEffect, useId, useRef, useState } from 'react';
import { READY_PAGES, type ReadyPage } from '../pages/readyMade';

export type AddScreenChoice = { kind: 'blank' } | { kind: 'page'; pageId: string } | { kind: 'ready'; page: ReadyPage };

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

	const q = query.trim().toLowerCase();
	const ready = READY_PAGES.filter((page) => `${page.name} ${page.hint}`.toLowerCase().includes(q));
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
					else if (ready[0]) onPick({ kind: 'ready', page: ready[0] });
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
			<p className="add-next-menu__label">New page</p>
			<div className="add-next-menu__grid">
				{ready.map((page) => (
					<button
						key={page.id}
						type="button"
						className="add-next-menu__item"
						title={page.hint}
						onClick={() => onPick({ kind: 'ready', page })}
					>
						{page.name}
					</button>
				))}
				{ready.length === 0 ? <p className="add-next-menu__empty">No pages match “{query}”.</p> : null}
			</div>
			</div>
			<button type="button" className="add-next-menu__blank" onClick={() => onPick({ kind: 'blank' })}>
				Blank page
			</button>
		</div>
	);
}
