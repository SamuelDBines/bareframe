import { readFileSync } from 'node:fs';
import { PAGE_THEMES } from '@bareframe/designer-core';
import { describe, expect, it } from 'vitest';
import { THEME_LABELS } from '../theme/themes';
import { THEME_SWATCHES } from './themeSwatches';

describe('theme swatches', () => {
	it.each(PAGE_THEMES)('%s shows the colours its theme file sets', (id) => {
		const css = readFileSync(new URL(`../../../themes/${id}.css`, import.meta.url), 'utf8');
		const token = (name: string) => css.match(new RegExp(`--bf-theme-${name}:\\s*([^;]+);`))?.[1];
		const { surface, surfaceMuted, text, accent } = THEME_SWATCHES[id];
		expect({ surface, surfaceMuted, text, accent }).toEqual({
			surface: token('surface-1'),
			surfaceMuted: token('surface-2'),
			text: token('text-1'),
			accent: token('button-primary-bg'),
		});
		expect(THEME_LABELS[id]).toBeTruthy();
	});
});
