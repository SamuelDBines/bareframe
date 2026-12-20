import { useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react';
import { THEME_IDS, THEME_LABELS, type ThemeId } from '../../theme/themes';
import { useTheme } from '../../theme/ThemeContext';
import { generateComponentSnippet } from '../../components/library/codegen';
import type { ComponentRegistryEntry, PreviewInteractionState } from '../../components/library/types';
import { PreviewCodeTabs } from './docs/PreviewCodeTabs';
import { PlaygroundPortalProvider, PlaygroundOverlayLayer, PlaygroundFloatingPortalLayer } from './docs/PlaygroundPortal';
import {
	type PlaygroundViewportId,
	PLAYGROUND_STAGE_MAX_WIDTH,
	PLAYGROUND_VIEWPORT_LABEL,
	scopeThemeCss,
} from './playgroundViewport';

type ViewportId = PlaygroundViewportId;

const themeCssCache = new Map<ThemeId, Promise<string>>();

/**
 * The chosen theme's tokens, scoped to the preview frame (see scopeThemeCss). The site's own theme
 * is already on the page, so nothing is fetched for it (and nothing reflows after load).
 */
function usePreviewThemeCss(themeId: ThemeId, siteTheme: ThemeId): string {
	const [css, setCss] = useState('');
	useEffect(() => {
		if (themeId === siteTheme) {
			setCss('');
			return;
		}
		let cancelled = false;
		let pending = themeCssCache.get(themeId);
		if (!pending) {
			pending = fetch(`${import.meta.env.BASE_URL}themes/${themeId}.css`)
				.then((res) => (res.ok ? res.text() : ''))
				.then((text) => scopeThemeCss(text, themeId))
				.catch(() => '');
			themeCssCache.set(themeId, pending);
		}
		void pending.then((text) => {
			if (!cancelled) setCss(text);
		});
		return () => {
			cancelled = true;
		};
	}, [themeId, siteTheme]);
	return css;
}

type Props = {
	entry: ComponentRegistryEntry;
};

function previewWrapperClass(state: PreviewInteractionState, simulated: boolean): string {
	return [
		'bf-docs-preview',
		state === 'hover' && 'bf-preview-hover',
		state === 'focus' && 'bf-preview-focus',
		state === 'disabled' && 'bf-preview-disabled',
		state === 'loading' && 'bf-preview-loading',
		simulated && 'bf-preview-simulated',
	]
		.filter(Boolean)
		.join(' ');
}

function supportsProp(entry: ComponentRegistryEntry, prop: string): boolean {
	return prop in entry.defaultProps || entry.controls.some((c) => c.prop === prop);
}

/** Disabled and loading set the component's own prop when it has one; otherwise the frame simulates them. */
function interactionProps(entry: ComponentRegistryEntry, state: PreviewInteractionState): Record<string, unknown> | null {
	if ((state === 'disabled' || state === 'loading') && supportsProp(entry, state)) return { [state]: true };
	return null;
}

const INTERACTIVE_SELECTOR =
	'button, a[href], input, select, textarea, [role="button"], [role="tab"], [role="switch"], [role="checkbox"], [role="radio"], [role="slider"], [role="combobox"], [tabindex]:not([tabindex="-1"])';

function mergeProps(
	entry: ComponentRegistryEntry,
	overrides: Record<string, unknown>,
): Record<string, unknown> {
	const merged = { ...entry.defaultProps, ...overrides };
	if (merged.__interaction) {
		delete merged.__interaction;
	}
	return merged;
}

export function ComponentPlayground({ entry }: Props) {
	const [props, setProps] = useState<Record<string, unknown>>(() => ({ ...entry.defaultProps }));
	const { theme: siteTheme } = useTheme();
	// Start on the site's theme: it is already loaded, and the preview matches the page around it.
	const [previewTheme, setPreviewTheme] = useState<ThemeId>(() => (siteTheme === 'system' ? 'light' : siteTheme));
	const [colorMode, setColorMode] = useState<'theme' | 'light' | 'dark'>('theme');
	const [viewport, setViewport] = useState<ViewportId>('desktop');

	const interaction = (props.__interaction as PreviewInteractionState) ?? 'default';
	const effectiveTheme: ThemeId =
		colorMode === 'theme' ? previewTheme : colorMode === 'dark' ? 'dark' : 'light';
	const themeCss = usePreviewThemeCss(effectiveTheme, siteTheme);

	const simulated = (interaction === 'disabled' || interaction === 'loading') && !interactionProps(entry, interaction);
	const liveProps = useMemo(
		() => ({ ...mergeProps(entry, props), ...interactionProps(entry, interaction) }),
		[entry, props, interaction],
	);
	const snippet = useMemo(() => generateComponentSnippet(entry, liveProps), [entry, liveProps]);

	const setProp = useCallback((key: string, value: unknown) => {
		setProps((prev) => ({ ...prev, [key]: value }));
	}, []);

	const [portalRoot, setPortalRoot] = useState<HTMLElement | null>(null);
	const [floatingPortalRoot, setFloatingPortalRoot] = useState<HTMLElement | null>(null);

	const previewProps = useMemo(() => {
		let next: Record<string, unknown> = liveProps;

		if (Object.prototype.hasOwnProperty.call(entry.defaultProps, 'open')) {
			const userOnOpenChange = liveProps.onOpenChange as ((open: boolean) => void) | undefined;
			next = {
				...next,
				onOpenChange: (open: boolean) => {
					setProp('open', open);
					userOnOpenChange?.(open);
				},
			};
		}

		if (Object.prototype.hasOwnProperty.call(entry.defaultProps, 'page')) {
			const userOnPageChange = liveProps.onPageChange as ((page: number) => void) | undefined;
			next = {
				...next,
				onPageChange: (page: number) => {
					setProp('page', page);
					userOnPageChange?.(page);
				},
			};
		}

		if (entry.slug === 'select') {
			const userOnSelectionChange = liveProps.onSelectionChange as ((key: unknown) => void) | undefined;
			next = {
				...next,
				onSelectionChange: (key: unknown) => {
					setProp('value', String(key));
					userOnSelectionChange?.(key);
				},
			};
		}

		if (entry.slug === 'slider') {
			const userOnChange = liveProps.onChange as ((e: ChangeEvent<HTMLInputElement>) => void) | undefined;
			next = {
				...next,
				onChange: (e: ChangeEvent<HTMLInputElement>) => {
					setProp('value', Number(e.target.value));
					userOnChange?.(e);
				},
			};
		}

		if (entry.slug === 'tabs') {
			const userOnChange = liveProps.onChange as ((value: string) => void) | undefined;
			const tabValue = liveProps.defaultValue ?? liveProps.value;
			next = {
				...next,
				value: tabValue,
				onChange: (value: string) => {
					setProp('defaultValue', value);
					userOnChange?.(value);
				},
			};
		}

		if (entry.slug === 'switch') {
			const userOnChange = liveProps.onChange as ((e: ChangeEvent<HTMLInputElement>) => void) | undefined;
			next = {
				...next,
				onChange: (e: ChangeEvent<HTMLInputElement>) => {
					setProp('checked', e.target.checked);
					userOnChange?.(e);
				},
			};
		}

		if (entry.slug === 'checkbox') {
			const userOnChange = liveProps.onChange as ((e: ChangeEvent<HTMLInputElement>) => void) | undefined;
			next = {
				...next,
				onChange: (e: ChangeEvent<HTMLInputElement>) => {
					setProp('checked', e.target.checked);
					userOnChange?.(e);
				},
			};
		}

		if (entry.slug === 'radio-group') {
			const userOnChange = liveProps.onChange as ((value: string) => void) | undefined;
			next = {
				...next,
				onChange: (value: string) => {
					setProp('value', value);
					userOnChange?.(value);
				},
			};
		}

		if (entry.slug === 'combobox') {
			next = {
				...next,
				portalContainer: floatingPortalRoot,
			};
		}

		return next;
	}, [entry.defaultProps, entry.slug, floatingPortalRoot, liveProps, setProp]);

	const applyVariant = useCallback(
		(variant: string) => {
			if ('variant' in entry.defaultProps || entry.controls.some((c) => c.prop === 'variant')) {
				setProp('variant', variant);
			}
		},
		[entry, setProp],
	);

	// Hover and focus can't be forced from script, so mark the first interactive element for the
	// preview styles to draw that state on.
	const contentRef = useRef<HTMLDivElement>(null);
	useEffect(() => {
		if (interaction !== 'hover' && interaction !== 'focus') return;
		const root = contentRef.current;
		const target = root?.querySelector<HTMLElement>(INTERACTIVE_SELECTOR) ?? (root?.firstElementChild as HTMLElement | null);
		target?.setAttribute('data-bf-preview-state', interaction);
		return () => target?.removeAttribute('data-bf-preview-state');
	}, [interaction, previewProps]);

	const activeVariant = typeof liveProps.variant === 'string' ? liveProps.variant : entry.variants[0];
	const previewNode = (
		<div className="playground-frame" data-bf-theme={effectiveTheme} data-viewport={viewport}>
			{themeCss ? <style data-playground-theme={effectiveTheme}>{themeCss}</style> : null}
			<div className="playground-frame__toolbar playground-frame__toolbar--compact">
				<select
					className="playground-toolbar__theme-select"
					value={previewTheme}
					onChange={(e) => {
						setPreviewTheme(e.target.value as ThemeId);
						// Picking a theme means "show me this theme", not a forced light/dark mode.
						setColorMode('theme');
					}}
					aria-label="Preview theme"
				>
					{THEME_IDS.filter((id) => id !== 'system').map((id) => (
						<option key={id} value={id}>
							{THEME_LABELS[id]}
						</option>
					))}
				</select>
				<div className="playground-toolbar__segments">
					<div className="playground__segmented playground__segmented--compact" role="group" aria-label="Color mode">
						{(['theme', 'light', 'dark'] as const).map((mode) => (
							<button
								key={mode}
								type="button"
								className={colorMode === mode ? 'is-active' : undefined}
								aria-pressed={colorMode === mode}
								title={mode === 'theme' ? 'Show the theme picked in the list' : undefined}
								onClick={() => setColorMode(mode)}
							>
								{mode === 'theme' ? 'Theme' : mode === 'light' ? 'Light' : 'Dark'}
							</button>
						))}
					</div>
					<div className="playground__segmented playground__segmented--compact" role="group" aria-label="Viewport width">
						{(Object.keys(PLAYGROUND_STAGE_MAX_WIDTH) as ViewportId[]).map((vp) => (
							<button
								key={vp}
								type="button"
								className={viewport === vp ? 'is-active' : undefined}
								aria-pressed={viewport === vp}
								onClick={() => setViewport(vp)}
							>
								{vp.charAt(0).toUpperCase() + vp.slice(1)}
							</button>
						))}
					</div>
				</div>
			</div>
			<p className="playground-frame__size" data-testid="playground-size" aria-live="polite">
				{PLAYGROUND_VIEWPORT_LABEL[viewport]}
			</p>
			<div className="playground-frame__viewport">
			<div className="playground-frame__stage" data-testid="playground-stage">
				<div
					className={`playground-frame__canvas ${previewWrapperClass(interaction, simulated)}`}
					data-testid="playground-preview"
				>
					<PlaygroundPortalProvider portalRoot={portalRoot} floatingPortalRoot={floatingPortalRoot}>
						<PlaygroundOverlayLayer onPortalRootChange={setPortalRoot} />
						{interaction === 'dismiss' ? (
							<p className="playground-dismissed" data-testid="playground-dismissed">
								Dismissed. Choose another preview state to show it again.
							</p>
						) : (
							<div
								ref={contentRef}
								className="playground-preview-content"
								aria-busy={interaction === 'loading' || undefined}
							>
								{entry.render(previewProps)}
							</div>
						)}
						<PlaygroundFloatingPortalLayer onPortalRootChange={setFloatingPortalRoot} />
					</PlaygroundPortalProvider>
				</div>
			</div>
			</div>
		</div>
	);

	return (
		<div className="playground-shell">
			<div className="playground-hero">
				<div>
					<PreviewCodeTabs preview={previewNode} code={snippet} />
					{entry.variants.length > 0 ? (
						<div className="playground__variants" style={{ marginTop: '0.75rem' }}>
							<span className="playground__variants-label">Variants</span>
							<div className="playground__variant-pills">
								{entry.variants.map((v) => (
									<button
										key={v}
										type="button"
										className={`badge-pill playground__variant-pill${activeVariant === v ? ' is-active' : ''}`}
										onClick={() => applyVariant(v)}
										aria-pressed={activeVariant === v}
									>
										{v}
									</button>
								))}
							</div>
						</div>
					) : null}
				</div>
			</div>

			<aside className="playground-panel" aria-label="Playground controls">
				<p className="playground-panel__title">Controls</p>
				<div className="playground__control-stack">
					{entry.controls.map((control) => {
						const value = props[control.prop] ?? entry.defaultProps[control.prop];
						if (control.kind === 'interaction') {
							return (
								<label key={control.prop} className="playground__control">
									<span>{control.label}</span>
									<select
										value={String(interaction)}
										onChange={(e) => setProp('__interaction', e.target.value)}
									>
										{(control.options ?? []).map((o) => (
											<option key={o} value={o}>
												{o}
											</option>
										))}
									</select>
								</label>
							);
						}
						if (control.kind === 'boolean') {
							return (
								<label key={control.prop} className="playground__control playground__control--row">
									<input
										type="checkbox"
										checked={Boolean(value)}
										onChange={(e) => setProp(control.prop, e.target.checked)}
									/>
									<span>{control.label}</span>
								</label>
							);
						}
						if (control.kind === 'select') {
							return (
								<label key={control.prop} className="playground__control">
									<span>{control.label}</span>
									<select
										value={String(value ?? '')}
										onChange={(e) => setProp(control.prop, e.target.value)}
									>
										{(control.options ?? []).map((o) => (
											<option key={o} value={o}>
												{o}
											</option>
										))}
									</select>
								</label>
							);
						}
						if (control.kind === 'number') {
							return (
								<label key={control.prop} className="playground__control">
									<span>{control.label}</span>
									<input
										type="number"
										min={control.min}
										max={control.max}
										step={control.step ?? 1}
										value={Number(value ?? 0)}
										onChange={(e) => setProp(control.prop, Number(e.target.value))}
									/>
								</label>
							);
						}
						if (control.kind === 'textarea') {
							return (
								<label key={control.prop} className="playground__control">
									<span>{control.label}</span>
									<textarea
										rows={3}
										value={String(value ?? '')}
										onChange={(e) => setProp(control.prop, e.target.value)}
									/>
								</label>
							);
						}
						return (
							<label key={control.prop} className="playground__control">
								<span>{control.label}</span>
								<input
									type="text"
									value={String(value ?? '')}
									onChange={(e) => setProp(control.prop, e.target.value)}
								/>
							</label>
						);
					})}
				</div>
			</aside>
		</div>
	);
}
