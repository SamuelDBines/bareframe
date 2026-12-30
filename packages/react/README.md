# @bareframe/react

Accessible React components for app screens, with 16 themes. They are the blocks behind [Bareframe](https://bareframe.org), a free canvas for roughing out pages and the journey between them.

- **Rough out your pages first:** design with these same components at [bareframe.org](https://bareframe.org)
- **Component docs and live examples:** [bareframe.org/#/components](https://bareframe.org/#/components)

## Install

```bash
npm install @bareframe/react react react-dom
# or
pnpm add @bareframe/react react react-dom
```

Peer dependencies: **React 18.3+ or 19**.

## Styles and themes

The package is **self-contained**: themes ship inside the npm tarball. You do not need a checkout of the bareframe repo.

### 1. Component styles (required)

```tsx
import '@bareframe/react/styles.css';
```

This file includes component rules, **button variant styles** (`.bf-btn--*`), and Repkit legacy variable aliases (`--rk-theme-*` → `--bf-theme-*`). The bareframe.org docs app imports component rules only from source and keeps site chrome in `prototype/src/index.css`.

### 2. Theme tokens (required)

Pick a built-in theme (tokens only, import **after** `styles.css`):

```tsx
import '@bareframe/react/styles.css';
import '@bareframe/react/themes/light.css';
```

Shortcut for the default light theme:

```tsx
import '@bareframe/react/styles.css';
import '@bareframe/react/theme.css'; // same as themes/light.css
```

**Shipped themes** (each under `@bareframe/react/themes/<name>.css`):

| Theme | Import |
|--------|--------|
| Light (default) | `@bareframe/react/themes/light.css` or `@bareframe/react/theme.css` |
| Dark | `@bareframe/react/themes/dark.css` |
| System (light/dark) | `@bareframe/react/themes/system.css` |
| Aurora, Desert, Future, Matrix, Modern, Nature, Nebula, Noir, Oceanic, Retro, Simple, Sprint, Sunrise | `@bareframe/react/themes/<name>.css` |

`layout.css` is included for `@import` resolution inside theme files; you normally import a named theme, not `layout.css` alone.

Optionally scope a subtree:

```html
<div data-bf-theme="dark">...</div>
```

Then import the matching theme file (e.g. `themes/dark.css`).

### Repkit legacy tokens

Repkit apps can keep using `--rk-theme-*` custom properties. They are defined in `styles.css` and resolve once a theme sets the underlying `--bf-theme-*` values:

```css
--rk-theme-button-primary-bg: var(--bf-theme-button-primary-bg);
```

## Quick usage

```tsx
import '@bareframe/react/styles.css';
import '@bareframe/react/themes/light.css';
import { Alert, Badge, Button, Input, Modal, Select } from '@bareframe/react';

export function Example() {
  return (
    <>
      <Alert variant="info">Hello</Alert>
      <Button variant="primary">Click me</Button>
      <Input aria-label="Email" placeholder="you@example.com" />
      <Select
        aria-label="Team"
        options={[
          { value: 'a', label: 'Alpha' },
          { value: 'b', label: 'Beta' },
        ]}
      />
    </>
  );
}
```

See the [Bareframe prototype](https://github.com/SamuelDBines/bareframe/tree/main/prototype) for fuller patterns (DatePicker, Combobox, Modal, etc.).

## Development (this repo)

```bash
pnpm --filter @bareframe/react test:coverage
pnpm --filter @bareframe/react build
pnpm --filter @bareframe/react pack-quality    # publint + attw
pnpm --filter @bareframe/react consumer-smoke  # external Vite tarball + theme assert
```

Themes in `dist/themes/` are copied from the repo root `themes/` during `pnpm build`.

## Publishing

Maintainers: see [`RELEASING.md`](../../RELEASING.md) at the repo root.

## License

MIT © Bareframe
