# @bareframe/react

## 0.2.1

### Patch Changes

- e8116d8: The buttons that open a dropdown menu, popover, modal or date picker now follow the theme, like every other button.

## 0.2.0

### Minor Changes

- d559e40: Components fixes and additions found while completing the docs:

  - `Table` takes `columns`, `rows`, `caption`, `emptyMessage` and `striped` (it used to render fixed demo rows only).
  - `StatCard` takes `trend` (`up` | `down` | `neutral`), so a fall isn't shown in green.
  - `Breadcrumbs` and `Pagination` take `aria-label`, so several on one page each have their own landmark name.
  - `MultiSelect` chips can be removed, the chip group is labelled, and each instance has its own label id.
  - `Progress` names its progress bar with its label.
  - Contained `Popover` no longer makes the rest of the page inert, and its trigger's `aria-controls` points at a real dialog.
  - `Input`'s `onChange` is typed as `(value: string) => void`, matching what it receives.
  - Styling: Calendar's weekday header and grid, Combobox's arrow inside its input, DatePicker's calendar icon (was an emoji), Progress and Skeleton widths, collapsed Accordion sections, right-aligned table cells, and an accessible success colour for StatCard.

## 0.1.1

### Patch Changes

- 19d3d30: `Button` accepts the native `disabled` prop as an alias for `isDisabled`, and its CSS now styles the disabled state plus the destructive and large variants when used with the `.btn` classes.
- 928a8ae: Make `@bareframe/react` publish-ready on public npm: dual ESM/CJS exports, bundled theme CSS exports, pack linting, consumer smoke test, and Changesets release workflow.
