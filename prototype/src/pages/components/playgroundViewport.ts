export type PlaygroundViewportId = 'mobile' | 'tablet' | 'desktop';

/** Max width applied to the preview **stage** only (not the playground chrome / toolbar). */
export const PLAYGROUND_STAGE_MAX_WIDTH: Record<PlaygroundViewportId, string> = {
	mobile: '375px',
	tablet: '768px',
	desktop: '100%',
};

export function playgroundStageStyle(
	viewport: PlaygroundViewportId,
): { maxWidth: string; margin?: string } {
	const maxWidth = PLAYGROUND_STAGE_MAX_WIDTH[viewport];
	if (viewport === 'desktop') return { maxWidth };
	return { maxWidth, margin: '0 auto' };
}

export const PLAYGROUND_VIEWPORT_LABEL: Record<PlaygroundViewportId, string> = {
	mobile: 'Mobile · 375px',
	tablet: 'Tablet · 768px',
	desktop: 'Desktop · full width',
};

/**
 * Theme files style `:root` as well as `[data-bf-theme='id']`. The site loads only its own theme,
 * so the playground injects the chosen one with the `:root` part removed: it then styles the
 * preview frame (which carries `data-bf-theme`) and nothing else on the page.
 */
export function scopeThemeCss(css: string, themeId: string): string {
	const scope = `[data-bf-theme='${themeId}']`;
	return css
		.replace(/@import[^;]+;/g, '')
		.replace(/:root(:not\(\[data-bf-theme\]\))?\s*,\s*/g, '')
		.replace(/:root(:not\(\[data-bf-theme\]\))?/g, scope);
}
