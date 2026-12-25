import { useEffect } from 'react';
import buttonCss from '../../../../packages/react/src/styles/button.css?raw';
import { scopeThemeCss } from '../../pages/components/playgroundViewport';

/**
 * The library's button styles would restyle the app's own `.btn` buttons if loaded globally, so
 * they apply only inside a rendered page.
 */
const PAGE_BUTTON_CSS = `@scope (.page-view) {\n${buttonCss}\n}`;

function addStyle(id: string, css: string) {
	const el = document.createElement('style');
	el.id = id;
	el.textContent = css;
	document.head.appendChild(el);
	return el;
}

/** A page looks the same to everyone it is shared with, whatever their own dark mode setting. */
function withoutDarkMode(css: string) {
	return css.replace(/@media \(prefers-color-scheme: dark\) \{[\s\S]*?\n\}/g, '');
}

/** Loads a theme's tokens for page previews, scoped so the app around them keeps its own look. */
export function usePreviewTheme(themeId: string) {
	useEffect(() => {
		if (!document.getElementById('page-view-buttons')) addStyle('page-view-buttons', PAGE_BUTTON_CSS);
		const id = `page-view-theme-${themeId}`;
		if (document.getElementById(id)) return;
		const el = addStyle(id, '');
		fetch(`${import.meta.env.BASE_URL}themes/${themeId}.css`)
			.then((res) => (res.ok ? res.text() : Promise.reject(new Error('theme'))))
			.then((text) => {
				el.textContent = scopeThemeCss(withoutDarkMode(text), themeId);
			})
			// Offline or missing: the page keeps the app's theme, and the next preview tries again.
			.catch(() => el.remove());
	}, [themeId]);
}
