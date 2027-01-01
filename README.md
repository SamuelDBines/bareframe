# Bareframe

Ask your AI for a user journey. Get pages you can click through.

Bareframe is a free design canvas built on real React components. Claude, Cursor and other AI tools can lay out responsive pages on it and link them into a journey, or you can do it by hand. Share the result as a clickable prototype.

- **Use it:** [bareframe.org](https://bareframe.org)
- **Design with your own AI:** connect it over MCP, see [`mcp/README.md`](mcp/README.md)
- **Run it locally:** `pnpm install`, `pnpm run build:react`, then `pnpm run prototype:dev`

This repository also holds the component libraries: [`@bareframe/react`](packages/react/README.md), which the canvas is built on, and `bareframe`, the Web Components described below.

## Shipping with Kuboh

This repository ships through [Kuboh](https://kuboh.dev), which runs its pipelines on Kubernetes. The GitHub Actions workflows still run here as well.

1. Push a branch and open a pull request. Kuboh runs the pipelines in `.kuboh/pipelines/`.
2. Check the result in Kuboh, under Runs, then merge.
3. Kuboh runs again on `main`, and pushes the new image to GitHub's registry (ghcr.io), tagged with the commit.

| Pipeline | What it does | When it runs |
| --- | --- | --- |
| [`container-image.yml`](.kuboh/pipelines/container-image.yml) | Build the images | Pull requests and pushes |
| [`node-tests.yml`](.kuboh/pipelines/node-tests.yml) | Node tests | Pull requests and pushes |

## Web Components library

Lightweight, dependency-free Web Components for building reusable UI across applications.

### Install

```bash
npm install bareframe
```

Links:

- npm: https://www.npmjs.com/package/bareframe
- GitHub Pages examples: https://samueldbines.github.io/bareframe/
- **[Component Studio](https://samueldbines.github.io/bareframe/showcase/)** (after deploy)

**Docs:** [Vision](docs/VISION.md) · [Roadmap](docs/ROADMAP.md) · [Themes](docs/THEMES.md) · [Component contract](docs/COMPONENT-CONTRACT.md) · [Tiering](docs/TIERING.md) · [Studio fidelity](docs/STUDIO-FIDELITY.md) · [Testing](docs/TESTING.md) · [Migrating to @bareframe/react](docs/MIGRATING-TO-BAREFRAME-REACT.md)

![Tests](https://github.com/SamuelDBines/bareframe/actions/workflows/test.yml/badge.svg)

- Chart demo: https://samueldbines.github.io/bareframe/chart-test.html

## npm artifact vs Pages directory

Published files ship from **`dist/`** at the repo root (this matches `"exports"` in `package.json`). **`pnpm run build`** compiles into `dist/` and then runs **`scripts/prep-pages.mjs`**, which copies `dist/` and `themes/` into **`public/dist`** and **`public/themes`** and rewrites demo HTML to use `./` / `../` prefixes so asset URLs are never rooted at `https://<user>.github.io/themes/...` when the site lives under **`https://<user>.github.io/<repo>/`** (GitHub project Pages).

Production hosting is **Kubernetes** on DigitalOcean (`london-cluster`). Workflow **Deploy to Kubernetes** (`.github/workflows/deploy-k8s.yml`) builds the same artifact as **`pnpm run build:pages`** (library build, example generators, showcase Vite build, `finalize-pages`, smoke checks) into a container image. See [`deploy/README.md`](deploy/README.md) for DNS, secrets, and manual deploy.

Sanity-check locally before pushing Pages-facing changes:

```bash
pnpm run build:pages
```

## Package Usage

Register everything:

```js
import 'bareframe';
```

Single-file production bundle:

```js
import 'bareframe/min';
```

Or import one component:

```js
import 'bareframe/components/button.js';
```

Load a theme:

```js
import 'bareframe/themes/system.css';
```

`system` is the default/recommended theme for bareframe.

### Component Studio & CSS variables

The Vite-powered **Component Studio** (from the repo root, `pnpm run studio`) previews static demos inside an iframe while matching the Bareframe themes. It also exposes a tab that resolves every **`--bf-*`** token currently loaded on `:root`.

Build outputs serialize the union of **`--bf-*`** custom properties detected across `themes/*.css` into `bareframe/tokens.json` beside `bareframe/manifest.json`. Consume it however you bundle JSON (`fetch`, Node `readFile`, or `import assertions` depending on tooling).

### App chrome: `bf-header` / `bf-footer` vs `bf-edge`

- **`bf-header`** and **`bf-footer`** wrap semantic landmarks for mastheads and footer bars.
- **`bf-edge`** exposes boolean **`header`** and **`footer`** attributes to pin rows to viewport edges inside scroll-heavy screens. Those knobs are helpers for layout and are **not** replacements for semantic site chrome.

### Modals vs lightweight dialogs

- **`bf-modal`** is the layered, blocking overlay (backdrop dismiss unless **`persistent`** is set).
- **`bf-dialog`** is for lighter overlays that avoid full modal layering when you explicitly want that trade-off.

### Feedback & messaging components

Rather than introducing a standalone `bf-alert`, map needs to today's primitives:

| Use case                                               | Reach for…              |
| ------------------------------------------------------ | ------------------------ |
| Toasts, snackbars, banners, timed notifications       | **`bf-toast`**          |
| Inline callouts next to layouts or prose              | **`bf-message`**        |
| Form rollup with jump-links to offending fields       | **`bf-error-summary`**  |

Optional layout utilities:

```js
import 'bareframe/themes/layout.css';
```

Grid-style column spans are supported with a 12-column model:

```html
<div row>
	<div col="3">Sidebar</div>
	<div col="9">Main</div>
</div>
```

If `col` has no value, it auto-shares available width with siblings.

Alignment utilities:

```html
<div row="left">...</div>
<div row="center">...</div>
<div row="right">...</div>

<div col="top">...</div>
<div col="center">...</div>
<div col="bottom">...</div>
```

Table/data-grid utilities:

```html
<div table dense>
  <div thead>
    <div tr><div th>ID</div><div th>Name</div></div>
  </div>
  <div tbody>
    <div tr><div td>1</div><div td>Alpha</div></div>
  </div>
</div>
```

Skeleton can be used as a utility on any target element:

```html
<bf-card skeleton="1500">...</bf-card>
<div skeleton="2s">...</div>
```

Typography utilities follow the same attribute pattern:

```html
<h1 typography="display">Dashboard</h1>
<p typography="body">Body copy text.</p>
<small typography="caption">Updated 2m ago</small>
```

Short boolean attributes are also supported:

```html
<small h1>Heading-sized small text</small> <span caption>Caption text</span>
```

Bareframe runtime defaults for all `bf-*` elements:

- auto id assignment (and duplicate id collision repair)
- `data-qa="test-<id>"` when missing
- `data-translate="<html lang>"` when missing (defaults to `en` if `<html lang>` is not set)

ID-driven controls for interactive components:

```html
<bf-button bf-open="account-modal">Open</bf-button>
<bf-button bf-close="account-modal">Close</bf-button>
<bf-button bf-toggle="account-modal">Toggle</bf-button>
<bf-modal id="account-modal">...</bf-modal>
```

Accordion section control by id:

```html
<bf-button bf-open="docs:intro">Open intro</bf-button>
<bf-accordion id="docs">
	<section id="intro" title="Intro">...</section>
</bf-accordion>
```

Group primitives (utility-first authoring):

```html
<bf-radio group="plan">Free</bf-radio>
<bf-radio group="plan">Pro</bf-radio>

<bf-button group="filters" multiple="2">A</bf-button>
<bf-button group="filters" multiple="2">B</bf-button>
<bf-button group="filters" multiple="2">C</bf-button>

<bf-checkbox group="features" multiple="3">Logs</bf-checkbox>
<bf-checkbox group="features" multiple="3">Alerts</bf-checkbox>
```

Menu/list item pattern:

```html
<bf-menu>
	<div item>Profile</div>
	<div item>Settings</div>
</bf-menu>
```

Header/footer edge positioning (same API on both):

```html
<bf-edge sticky header>...</bf-edge> <bf-edge fixed footer>...</bf-edge>
```

You can also force placement with `position="top"` or `position="bottom"`.

## Why bareframe

`bareframe` is built for one purpose: create components once and reuse them everywhere.

- Lightweight by design
- Zero runtime dependencies
- Native Web Components approach
- Reusable across multiple internal and external apps
- Easy to extend without framework lock-in

## Philosophy

- Keep components small and focused
- Favor native browser APIs
- Prioritize portability and long-term maintainability
- Build reusable primitives first, then compose upward

## Package Goals

- Provide a clean foundation for shared UI components
- Reduce duplication between projects
- Keep implementation straightforward and easy to reason about

## Example

```js
import './src/button/button.js';
import './src/accordion/accordion.js';
```

```html
<bf-button label="Save" variant="primary"></bf-button>
<bf-button label="Cancel" variant="secondary"></bf-button>

<bf-accordion>
	<section title="Section One" open>
		<p>Accordion content one.</p>
	</section>
	<section title="Section Two">
		<p>Accordion content two.</p>
	</section>
</bf-accordion>
```

## Theming (CSS Variables)

`bf-button` is themeable through CSS custom properties on the host element.

```css
bf-button {
	--bf-button-border-radius: 999px;
	--bf-button-padding-y: 0.6rem;
	--bf-button-padding-x: 1.1rem;
	--bf-button-primary-bg: #0f766e;
	--bf-button-primary-color: #f0fdfa;
	--bf-button-focus-outline-color: #5eead4;
}

bf-button[variant='secondary'] {
	--bf-button-secondary-bg: #ecfeff;
	--bf-button-secondary-color: #115e59;
	--bf-button-secondary-border-color: #14b8a6;
}
```

## Built-in Themes

Theme files live in `themes/`:

- `themes/light.css`
- `themes/dark.css`
- `themes/sprint.css`
- `themes/retro.css`
- `themes/modern.css`
- `themes/simple.css`
- `themes/nature.css`
- `themes/future.css`
- `themes/aurora.css`
- `themes/nebula.css`
- `themes/desert.css`
- `themes/matrix.css`
- `themes/noir.css`
- `themes/sunrise.css`
- `themes/oceanic.css`
- `themes/system.css` (follows OS preference with `prefers-color-scheme`)
- `themes/layout.css` (`[row]` and `[col]` utility attributes)

Use `system` as the default theme for apps:

```html
<link rel="stylesheet" href="./themes/system.css" />
```

Load one theme globally:

```html
<link rel="stylesheet" href="./themes/dark.css" />
```

Or use system theme:

```html
<link rel="stylesheet" href="./themes/system.css" />
```

Optional runtime switch:

```js
document.documentElement.setAttribute('data-bf-theme', 'sprint');
```

## Theme Standard For All Components

All components should be fully replaceable through CSS variables:

- Component tokens: `--bf-<component>-*`
- Global theme tokens: `--bf-theme-*`
- Component defaults should map to global tokens, then fall back

Reference:

- `docs/theming-contract.md`
- `src/_template/component.css`
- `src/_template/component.js`

## Button Test Example

An example test harness is included at `public/button-test.html`.

From the project root, run:

```bash
python3 -m http.server 8080
```

Then open:

`http://localhost:8080/public/button-test.html`

This page lets you:

- Click `bf-button` components and inspect emitted `bf-click` event payloads
- Run quick checks for element registration, label rendering, and variant classes

## Accordion Test Example

An example test harness is included at `public/accordion-test.html`.

Open:

`http://localhost:8080/public/accordion-test.html`

This page lets you:

- Test accordion open/close behavior
- Inspect `bf-accordion-toggle` event payloads
- Switch `light`, `dark`, `sprint`, and `system` themes

## Full Component Examples

All generated component demos are listed at:

`http://localhost:8080/public/index.html`

Hosted examples:

`https://samueldbines.github.io/bareframe/`

## npm Publish Checklist

1. Update version:

```bash
npm version patch
```

2. Build and verify package contents:

```bash
npm run build
npm run pack:preview
```

3. Publish to npm:

```bash
npm publish
```

4. Push version tags:

```bash
git push origin main --follow-tags
```

## Build Package

```bash
npm run build
npm run watch
npm run pack:preview
```

Production bundle output:

- `dist/bareframe.min.js` (single minified JS file with inlined component CSS)

## Status

Early development. API and component patterns may evolve as the system grows.

## License

MIT


## Versioned Builds

GitHub Pages also publishes versioned minified builds at:

`https://samueldbines.github.io/bareframe/versions/`

Each version folder contains:

- `bareframe.min.js`
- `manifest.json`
- `themes/*.css`
