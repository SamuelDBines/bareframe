import type { PageTheme } from '@bareframe/designer-core';
import type { ThemeId } from '../theme/themes';

export type ThemeSwatch = {
	surface: string;
	surfaceMuted: string;
	accent: string;
	text: string;
	fontSample: string;
};

/** Each theme's main colours, so a picker can show them without loading every theme. A test keeps them true. */
export const THEME_SWATCHES: Record<PageTheme, ThemeSwatch> = {
	light: { surface: '#ffffff', surfaceMuted: '#f8fafc', accent: '#2563eb', text: '#0f172a', fontSample: 'Inter' },
	dark: { surface: '#0b1220', surfaceMuted: '#0f172a', accent: '#3b82f6', text: '#e2e8f0', fontSample: 'Inter' },
	modern: { surface: '#ffffff', surfaceMuted: '#f3f6fb', accent: '#0ea5e9', text: '#0b1220', fontSample: 'Inter' },
	simple: { surface: '#ffffff', surfaceMuted: '#f5f5f5', accent: '#111111', text: '#111111', fontSample: 'Segoe UI' },
	aurora: { surface: '#fdf8ff', surfaceMuted: '#f4f4ff', accent: '#7c3aed', text: '#2d1b44', fontSample: 'Avenir Next' },
	oceanic: { surface: '#f3fbff', surfaceMuted: '#e6f4fb', accent: '#0ea5e9', text: '#113246', fontSample: 'Segoe UI' },
	nature: { surface: '#f6fbf3', surfaceMuted: '#e9f3e4', accent: '#2f855a', text: '#1f3a2a', fontSample: 'Trebuchet MS' },
	desert: { surface: '#fff8ec', surfaceMuted: '#f8ecd8', accent: '#c26b2f', text: '#4a2d16', fontSample: 'Trebuchet MS' },
	sunrise: { surface: '#fff8f2', surfaceMuted: '#ffeede', accent: '#f97316', text: '#5a2d0c', fontSample: 'Avenir Next' },
	retro: { surface: '#fffbe6', surfaceMuted: '#fef3c7', accent: '#f97316', text: '#1f2937', fontSample: 'Courier New' },
	sprint: { surface: '#fff7ed', surfaceMuted: '#ffedd5', accent: '#ef4444', text: '#1f2937', fontSample: 'Space Grotesk' },
	noir: { surface: '#111111', surfaceMuted: '#1a1a1a', accent: '#f59e0b', text: '#f3f3f3', fontSample: 'Helvetica Neue' },
	nebula: { surface: '#10131f', surfaceMuted: '#171b2d', accent: '#00c2ff', text: '#e5ecff', fontSample: 'Avenir Next' },
	future: { surface: '#070b14', surfaceMuted: '#0d1322', accent: '#00bcd4', text: '#e8f3ff', fontSample: 'Segoe UI' },
	matrix: { surface: '#070c09', surfaceMuted: '#0e1712', accent: '#2adb72', text: '#90f7b8', fontSample: 'Courier New' },
};

export function swatchForTheme(themeId: ThemeId): ThemeSwatch {
	return THEME_SWATCHES[themeId as PageTheme] ?? THEME_SWATCHES.light;
}
