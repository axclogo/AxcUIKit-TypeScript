# Tables

[AxcUIKit-TypeScript](../../README.md)

Four table components built on Semi UI `Table`: `BaseTable`, `DataTreeTable`, `DataAnalysisTable` and `DataCrudTable`. Controls, dialogs and icons come from Semi; styles use Semi public design tokens and the variables listed in [Style variables](#style-variables).

## Install

```sh
npm install @axclogo/uikit react @douyinfe/semi-ui @douyinfe/semi-icons
```

Peers: React ^18.3, Semi UI and Semi Icons ^2.79.0. Load Semi CSS once, optionally wrap the application in Semi `LocaleProvider`, and use `body[theme-mode="dark"]` for dark mode.

```ts
import '@axclogo/uikit/table/styles.css';
// Analysis filters and action dialogs:
import '@axclogo/uikit/condition/styles.css';
import '@axclogo/uikit/feedback/styles.css';
// Column settings list:
import '@axclogo/uikit/list/styles.css';
```

Components, props and public types are exported from `@axclogo/uikit/table`. `ConditionValue`, `ConditionField` and `ConditionDataType` are re-exported there so analysis signatures do not require a second type import. See the [entry reference](api/index.api.md) and [core reference](api/core.api.md).

## Shared contract

All components are generic in the row type and forward a `ref` to their outer `HTMLDivElement`. Native attributes (`id`, `aria-*`, `data-*`, event handlers) go on that frame. `className` and `style` customize the frame; there is no separate table class name.

- `rows` plus `rowKey` are required (`BaseTable` also accepts `groups`). `rowKey` is a string/number property or `(row) => string | number`; `1` and `'1'` remain distinct.
- `columns` use `TableColumn`. `render({ value, row, rowIndex, column })` is the **only** cell-rendering contract. Hosts format dates, booleans, money and custom values in that callback.
- `loading` controls the table loading state and disables refresh. `empty` is the single empty-state slot.
- `selection` is controlled (`selectedRowKeys`) or uncontrolled (`defaultSelectedRowKeys`), with `canSelect`, `rangeSelection`, `columnWidth` and `onChange(keys, rows)`. Omit it to hide selection. Shift-click selects the visible range and skips disabled rows; header selection preserves off-page keys.
- `rowDragDrop` is the single drag API. `onDrop({ drag, target, position })` describes a move; the host owns data updates. `canDrag`, `canDrop`, `allowedPositions` and (for flat tables) `resolveDropPosition` constrain it. CRUD allows only `before`/`after`; trees also allow `inside`.
- `frameProps` adds another layer of native frame attributes. `tableProps` forwards non-core Semi Table props such as `sticky`, `keepDOM`, `footer` and `onChange`. Rows, columns, selection, scrolling, loading and virtualization remain UIKit-owned.
- `actions` render row buttons. `actionOverflow` moves extra actions into a menu. `onActionError` receives action, drag and refresh failures; without it they are shown with `notify.error`, like every other UIKit action. An `iconOnly` action must have an `icon` (`TableAction` is a union). Confirmed actions use the feedback Dialog and cannot be submitted twice while pending. The action label is the accessible name; pass a decorative icon with `aria-hidden` (Semi icons otherwise add their English name, such as "delete").

### Density and sizing

`density` is the row **and header** preset: `compact` (default), `normal` or `spacious`. `rowHeight` is a positive explicit body-row height in pixels, independent of density, and also estimates virtual row size. `height` sets the scroll viewport; `fillHeight` fills a bounded flex area. A virtualized body accepts `height`, `fillHeight`, or both; an explicit `height` takes precedence over the measured fill height. `TableRows` keeps grouped tables unvirtualized.

### Columns

`TableColumn` supports `key`, `title`, `dataIndex` (property path), `width`, `minWidth`, `maxWidth`, `fixed`, `resizable`, `align`, `ellipsis`, `wrap`, `tooltip`, `className`, `headerClassName` and `render`. Fixed columns require a width. `wrap` preserves long content; `ellipsis` truncates with a tooltip. Resize handles support pointer dragging, Left/Right arrows (Shift for 10px), Enter to commit and Escape to cancel; cancelled drags restore the previous width.

```tsx
const columns = [
	{ key: 'title', title: 'Title', ellipsis: true },
	{
		key: 'createdAt',
		title: 'Created',
		render: ({ value }) => new Date(String(value)).toLocaleDateString(),
	},
];
```

### Native layout helpers

Hosts that need to align surrounding UI with the table can import `DEFAULT_SELECTION_COLUMN_WIDTH`, `getActionColumnWidth(actions, rows, actionOverflow)`, `getTableContentWidth(element)`, `getTableScrollWidth(element)` and `getTableFillerWidth(element, columnsWidth)` from `@axclogo/uikit/table`. Widths are in pixels. Content width excludes padding and borders; scroll width reports the element's horizontal overflow. UIKit uses the same measurements to fill wide containers without stretching fixed columns and to keep narrow-table scrolling inside the table body.

## Components

| Component           | Responsibility                                                                                 |
| ------------------- | ---------------------------------------------------------------------------------------------- |
| `BaseTable`         | Keyed/grouped rows, selection, actions, resizing, fixed columns, flat drag and virtualization. |
| `DataTreeTable`     | Nested nodes, expansion, indentation, child counts, tree-aware selection and moves.            |
| `DataAnalysisTable` | Controlled search, condition, sorting, columns, density and color rules.                       |
| `DataCrudTable`     | Controlled list with keyword, typed filters, refresh, actions, reorder and pagination.         |

### Tree

`DataTreeTable` takes `nodes` and `childrenKey`. Expansion is controlled (`expandedRowKeys`) or defaulted (`defaultExpandedRowKeys` / `defaultExpandAll`), with `onExpandedRowKeysChange`. Use `expandColumnKey`, `indentSize`, `expandOnRowClick` and `childCount` for display. Tree renderers receive the standard cell context (`row`, `rowKey`, `rowIndex` in preorder) plus `depth`, `parentKey`, `index`, `path`, `expanded` and `hasChildren`. `rowDragDrop.onDrop` receives tree locations; `maxDepth` limits the resulting subtree depth. Hiding a branch preserves selected descendant keys.

### Analysis

Pass controlled `config` and update it in `onConfigChange`:

```ts
const config: AnalysisConfig = {
	keyword: '',
	searchField: undefined,
	condition: null,
	sorters: [],
	columns: { visible: [], order: [], widths: {}, fixed: {} },
	density: 'normal',
	colorRules: [],
};
```

- `fields` declare `name`, `label`, `dataType`, `options`, `conditionable`, `conditionField`, `sortable`, `colorable`, `searchable`, `group` and `width`.
- Search supports `searchMode: 'change' | 'submit'`, `searchPlaceholder` and `onSearch(keyword, searchField)`. Searchable fields become scope options; choosing all fields removes `searchField`.
- `sortControl` is `'cascader'` (default) or `'separate'`.
- `features` groups optional controls: `{ search, advancedFilter, sort, density, columnSettings, colorRules }`. Omitted features are enabled.
- `colorRules` use `{ id, name, condition, color }`; the first match wins. Built-in colors are `danger`, `warning`, `success`, `primary`, `neutral`, mapped to the corresponding Semi color tokens. `colorPalette` adds named CSS colors. `matchColorRule` overrides host-specific normalization.
- Slots: `title`, `summary`, `savedViewTabs` (node or `(commands) => node`), `toolbarStart` (before search), `toolbarEnd` (after refresh), `notice`. `defaultColumnKeys` controls reset. `pagination` is rendered below the table.

Searching, filtering, sorting, saved views and fetching remain host responsibilities.

### CRUD

`DataCrudTable` takes `keyword` / `onKeywordChange`, `filters` / `filterValues` / `onFilterValuesChange`, `onSearch(keyword, values)`, `onResetFilters`, `onRefresh`, `toolbarStart`, `toolbarEnd`, `notice`, `title`, `summary`, `searchText` and `pagination`. Reset clears keyword and values through their callbacks, then calls `onResetFilters`. `keepEmptyFilterValues` preserves cleared keys for host request models.

Filters have `key`, `label`, optional `width` and one of:

| Type                     | Value                                               |
| ------------------------ | --------------------------------------------------- |
| `select` / `multiSelect` | option value(s); requires `options`                 |
| `boolean`                | `boolean`                                           |
| `number` / `numberRange` | number / `[min?, max?]`                             |
| `text`                   | string                                              |
| `date` / `dateRange`     | date string / `[start, end]`                        |
| `enabled`                | `trueValue` / `falseValue` (defaults `1` / `0`)     |
| `custom`                 | any; `render(value, onChange)` supplies the control |

### Pagination

Analysis and CRUD forward `total`, `currentPage`, `pageSize`, `pageSizeOpts`, `showSizeChanger`, `showTotal`, `onPageChange` and `onPageSizeChange` to Semi Pagination. `totalLabel` replaces the total text; `showTotal={false}` hides it. The host fetches and slices rows.

## Styling

The stylesheet never selects `.semi-*` classes and uses no `!important`. Header heights are 36/42/48px at compact, normal and spacious density. Headers stay single-line on a raised surface, cell grid lines are unified, and selection controls use a stronger text token for their boundary. Semi tokens provide the default colors and radii. Supported style adjustments are listed in [Style variables](#style-variables); other stylesheet values are internal.

## Errors

Typed props are trusted; TypeScript rejects conflicting selection, expansion and row-source props, virtualization without a pixel height, icon-only actions without an icon, and unknown densities, drop positions and filter types. Configuration that types cannot express throws `TypeError` with the failing field in the message: duplicate row keys, column widths outside their bounds, fixed columns without a width, duplicate fields or filters, unknown search scopes, and invalid analysis columns or colors. Empty data, off-page selection keys and rejected drops are valid. Table does not define a separate structured issue/error shape; cross-package structured validation uses the shared `Issue`, `IssuePath` and `UIKitError` types where applicable.

## Demo

Run `npm run dev` and open `#table` or `#table-crud`. The table demo includes virtualized long, wrapped content with fixed columns; CRUD demonstrates editing, selection across pages, reorder and deletion. Data stays in memory.

<!-- css-variables:start -->

## Style variables

These are the only supported style adjustments. Set them on the component, an ancestor or `:root`; each default is the `var()` fallback where the package reads it, and Semi tokens in a default follow the host theme. Other classes and values are internal and may change. Generated from `scripts/style-contract.mjs` by `npm run css-variables`.

| Variable                             | Default                           | Adjusts                                    |
| ------------------------------------ | --------------------------------- | ------------------------------------------ |
| `--axc-table-radius`                 | `var(--semi-border-radius-large)` | Corner radius of the composed table frame. |
| `--axc-table-border-color`           | `var(--semi-color-fill-1)`        | Grid line and frame border color.          |
| `--axc-table-background`             | `var(--semi-color-bg-1)`          | Table and frame background.                |
| `--axc-table-header-background`      | `var(--semi-color-fill-0)`        | Column header background.                  |
| `--axc-table-header-compact-height`  | `36px`                            | Header row height at compact density.      |
| `--axc-table-header-normal-height`   | `42px`                            | Header row height at normal density.       |
| `--axc-table-header-spacious-height` | `48px`                            | Header row height at spacious density.     |
| `--axc-table-accent`                 | `var(--semi-color-primary)`       | Drag drop indicator and selection accent.  |

<!-- css-variables:end -->
