import { useState } from 'react';
import { PALETTE } from './blocks';
import { READY_PAGES, READY_PARTS } from './readyMade';

type Item = { id: string; name: string; group: string; hint: string };

const WHOLE_PAGES = 'Whole pages';
const PAGE_ITEMS: Item[] = READY_PAGES.map((page) => ({ ...page, group: WHOLE_PAGES }));
const ITEMS: Item[] = [...PAGE_ITEMS, ...PALETTE];

const READY_GROUPS = [WHOLE_PAGES, ...new Set(READY_PARTS.map((part) => part.group))];
const SINGLE_GROUPS = [...new Set(['Basics', 'Actions', 'Forms', 'Layout', ...PALETTE.map((i) => i.group)])].filter((g) => !READY_GROUPS.includes(g));
const PARTS = [
	{ title: 'Ready-made', groups: READY_GROUPS },
	{ title: 'Single blocks', groups: SINGLE_GROUPS },
];

const OPEN_KEY = 'bareframe:open-block-groups';

function savedOpen(): string[] {
	try {
		const saved: unknown = JSON.parse(localStorage.getItem(OPEN_KEY) ?? 'null');
		if (Array.isArray(saved)) return saved.map(String);
	} catch {
		/* Private browsing, or something else's value: start fresh. */
	}
	return ['Basics'];
}

type Props = {
	onAdd: (id: string) => void;
	onAddPage: (id: string) => void;
	onDragStart: (id: string) => void;
};

/** Everything that can go on a page, in groups that open and close. */
export function Palette({ onAdd, onAddPage, onDragStart }: Props) {
	const [query, setQuery] = useState('');
	const [open, setOpen] = useState(savedOpen);
	const q = query.trim().toLowerCase();
	const items = q ? ITEMS.filter((i) => `${i.name} ${i.hint} ${i.group}`.toLowerCase().includes(q)) : ITEMS;

	const toggle = (group: string) => {
		const next = open.includes(group) ? open.filter((g) => g !== group) : [...open, group];
		setOpen(next);
		try {
			localStorage.setItem(OPEN_KEY, JSON.stringify(next));
		} catch {
			/* It just won't be remembered. */
		}
	};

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
			{PARTS.map(({ title, groups }) => {
				const shown = groups.filter((group) => items.some((i) => i.group === group));
				if (!shown.length) return null;
				return (
					<div key={title} className="palette__part">
						<h3>{title}</h3>
						{shown.map((group) => {
							// A search shows what it found, whatever was open before.
							const isOpen = Boolean(q) || open.includes(group);
							return (
								<details key={group} className="palette__group" open={isOpen} data-group={group}>
									<summary
										onClick={(e) => {
											e.preventDefault();
											if (!q) toggle(group);
										}}
									>
										{group}
									</summary>
									{isOpen ? (
										<>
											{group === WHOLE_PAGES ? <p className="palette__hint">Fills an empty page, or adds a new one.</p> : null}
											<div className="palette__items">
												{items
													.filter((i) => i.group === group)
													.map((item) => {
														const page = item.group === WHOLE_PAGES;
														return (
															<button
																key={item.id}
																type="button"
																className={`palette__item${page ? ' palette__item--page' : ''}`}
																title={item.hint}
																draggable={!page}
																data-block={page ? `page:${item.id}` : item.id}
																onDragStart={(e) => {
																	e.dataTransfer.setData('text/plain', item.name);
																	e.dataTransfer.effectAllowed = 'copy';
																	onDragStart(item.id);
																}}
																onClick={() => (page ? onAddPage(item.id) : onAdd(item.id))}
															>
																{item.name}
															</button>
														);
													})}
											</div>
										</>
									) : null}
								</details>
							);
						})}
					</div>
				);
			})}
			{items.length === 0 ? <p className="palette__none">No blocks match “{query}”.</p> : null}
		</section>
	);
}
