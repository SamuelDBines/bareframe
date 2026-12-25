import { useEffect, useRef, useState } from 'react';
import { PAGE_THEMES } from '@bareframe/designer-core';
import { THEME_LABELS, type ThemeId } from '../../theme/themes';
import { useDesigner } from '../store';
import { swatchForTheme } from '../themeSwatches';

function Swatch({ themeId }: { themeId: ThemeId }) {
	const { surface, text, accent } = swatchForTheme(themeId);
	return (
		<span className="theme-swatch" aria-hidden style={{ background: surface, color: text }}>
			Aa
			<i style={{ background: accent }} />
		</span>
	);
}

/** One look for every page in the project. */
export function ThemePicker() {
	const { state, dispatch } = useDesigner();
	const current = state.project.defaultThemeId as ThemeId;
	const [open, setOpen] = useState(false);
	const ref = useRef<HTMLDivElement>(null);
	const button = useRef<HTMLButtonElement>(null);

	useEffect(() => {
		if (!open) return;
		ref.current?.querySelector<HTMLElement>('[aria-pressed="true"]')?.focus();
		const close = (e: PointerEvent) => {
			if (!ref.current?.contains(e.target as Node)) setOpen(false);
		};
		document.addEventListener('pointerdown', close);
		return () => document.removeEventListener('pointerdown', close);
	}, [open]);

	return (
		<div
			className="theme-picker"
			ref={ref}
			onKeyDown={(e) => {
				if (e.key !== 'Escape' || !open) return;
				setOpen(false);
				button.current?.focus();
			}}
		>
			<button
				ref={button}
				type="button"
				className="btn btn-secondary btn-sm"
				aria-expanded={open}
				aria-label={`Theme: ${THEME_LABELS[current] ?? current}`}
				data-testid="open-themes"
				onClick={() => setOpen((v) => !v)}
			>
				<Swatch themeId={current} />
				<span className="theme-picker__label">Theme</span>
			</button>
			{open ? (
				<div className="theme-picker__panel" role="group" aria-label="Theme">
					{PAGE_THEMES.map((id) => (
						<button
							key={id}
							type="button"
							aria-pressed={id === current}
							data-theme-id={id}
							onClick={() => dispatch({ type: 'setDefaultTheme', themeId: id })}
						>
							<Swatch themeId={id} />
							{THEME_LABELS[id]}
						</button>
					))}
				</div>
			) : null}
		</div>
	);
}
