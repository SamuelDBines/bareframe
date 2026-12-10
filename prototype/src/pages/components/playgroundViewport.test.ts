import { describe, expect, it } from 'vitest';
import { playgroundStageStyle, PLAYGROUND_STAGE_MAX_WIDTH, scopeThemeCss } from './playgroundViewport';

describe('playgroundStageStyle', () => {
	it('keeps toolbar host full width, stage alone uses mobile cap', () => {
		expect(PLAYGROUND_STAGE_MAX_WIDTH.mobile).toBe('375px');
		expect(playgroundStageStyle('mobile')).toEqual({ maxWidth: '375px', margin: '0 auto' });
	});

	it('tablet and desktop stage widths', () => {
		expect(playgroundStageStyle('tablet')).toEqual({ maxWidth: '768px', margin: '0 auto' });
		expect(playgroundStageStyle('desktop')).toEqual({ maxWidth: '100%' });
	});
});

describe('scopeThemeCss', () => {
	it('drops :root so a theme only styles elements that carry its data-bf-theme', () => {
		const css = "@import './layout.css';\n:root,\n[data-bf-theme='dark'] { --a: 1; }\n@media (prefers-color-scheme: dark) {\n\t:root:not([data-bf-theme]),\n\t[data-bf-theme='dark'] { --b: 2; }\n}\n:root { --c: 3; }";
		const out = scopeThemeCss(css, 'dark');
		expect(out).not.toContain(':root');
		expect(out).not.toContain('@import');
		expect(out).toContain("[data-bf-theme='dark'] { --a: 1; }");
		expect(out).toContain("[data-bf-theme='dark'] { --b: 2; }");
		expect(out).toContain("[data-bf-theme='dark'] { --c: 3; }");
	});
});
