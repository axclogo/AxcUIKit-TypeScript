# Tables

[AxcUIKit-TypeScript](../../README.md)

Five table components built on [Semi UI](https://semi.design) `Table`: a keyed base table, a typed-column table, a tree table, an analysis table with search, condition filter, sort, column settings and row coloring, and a CRUD list with filters. Controls, dialogs and icons come from Semi, so tables follow your Semi theme and dark mode.

## Install

```sh
npm install @axclogo/uikit react @douyinfe/semi-ui @douyinfe/semi-icons
```

Peers: `react` ^18.3, `@douyinfe/semi-ui` and `@douyinfe/semi-icons` ^2.79.0 (developed and tested on 2.79.0).

The host application:

- loads Semi CSS once, globally: `@douyinfe/semi-ui/dist/css/semi.min.css`;
- wraps the tree in Semi `LocaleProvider` if it needs a locale other than Semi's default;
- switches dark mode with `body[theme-mode="dark"]`.

Import the table stylesheet (layout only); the column settings list also needs the list stylesheet. `DataAnalysisTable` embeds the condition editor, so also import the condition stylesheet when you use its filter.

```ts
import '@axclogo/uikit/table/styles.css';
import '@axclogo/uikit/condition/styles.css';
import '@axclogo/uikit/feedback/styles.css';
import '@axclogo/uikit/list/styles.css';
```

Components and public types are exported from `@axclogo/uikit/table`; row-key types are exported from `@axclogo/uikit/table/core`. The [entry reference](api/index.api.md) and [core reference](api/core.api.md) list every type.

## Components

| Component           | What it does                                                                                                               | Semi pieces                                                                  |
| ------------------- | -------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| `BaseTable`         | Keyed rows, render columns, selection, row actions, fixed columns, column resize, row drag and drop.                       | `Table`, `Button`, `Dropdown`, `Dialog`, `Tooltip`                           |
| `DataTable`         | Adapts typed columns to `BaseTable`. A cell shows `render`, else `formatter`, else the registered or built-in type.        | `Table`, `Tag` (booleans)                                                    |
| `DataTreeTable`     | Renders nested rows from a children accessor: expansion, indentation, child counts, batch actions and node moves.          | `Table`                                                                      |
| `DataAnalysisTable` | Controlled analysis view: scoped keyword search, condition filter, sorters, column settings, density, color rules, paging. | `InputGroup`, `Input`, `Cascader`, `Select`, feedback `Dialog`, `Pagination` |
| `DataCrudTable`     | `DataTable` with a keyword box, typed filters, toolbar slots, batch actions, same-page drag sort and pagination.           | `Input`, `InputNumber`, `Select`, `DatePicker`, `Button`, `Pagination`       |

## Key props

All components are generic in the row type.

### Row keys

`rowKey` is required on every table. It is a property whose value is a `string` or `number`, or a function `(row) => string | number`. Numbers and strings keep their identity, so `1` and `'1'` are different rows.

### Selection

`selection` is `{ selectedRowKeys }` (controlled) or `{ defaultSelectedRowKeys }` (uncontrolled), plus `enabled`, `canSelect(row, index)`, `rangeSelection`, `onChange(keys, rows)` and `columnWidth`. `enabled={false}` removes the selection column. With `rangeSelection`, Shift-click selects the contiguous visible range between the previous and current checkbox while skipping rows rejected by `canSelect`. The header checkbox adds or removes only selectable visible keys and keeps hidden or off-page keys. Selecting A and B on page one and C on page two emits `[A, B, C]`. `rows` in `onChange` are the selected rows that exist in the current data.

### Density, height and virtualization

- `density`: `'compact'` (default), `'normal'` or `'spacious'`.
- `height`: body height in pixels or as a CSS length. The body scrolls and the header stays in view.
- `fillHeight`: fill the host's bounded flex area. The table measures its own body viewport, so `virtualized` does not need a separate numeric `height`.
- `rowHeight`: optional positive estimate used by the virtualizer.
- `virtualized`: render only visible rows and measure each rendered row's real content height. Requires a numeric `height` or `fillHeight`. Wrapped or resized content is remeasured; fixed columns and the header keep their existing alignment.

Other shared props: `loading`, `empty`, `emptyDescription`, `actionColumnTitle`, `showHeader`, `className`, `style`, `onRowClick`, `actionColumnFixed` and `columnSizing` (`widths`, `onResizeEnd`). `rowClassName({ row, rowIndex, selected })` and `rowStyle({ row, rowIndex, selected })` customize data rows without replacing Semi's row state or measured styles.

### Columns

`TableColumn` has `key`, `title`, `dataIndex` (a name or a path of names and indexes), `width`, `minWidth`, `maxWidth`, `fixed`, `resizable`, `align`, `ellipsis`, `wrap`, `tooltip`, `className`, `headerClassName` and `render({ value, row, rowIndex, column })`. `wrap` keeps long content on multiple lines; `tooltip` is `true` for the rendered value or a callback returning tooltip content. `DataColumn` adds `type` and `formatter(value, row, index)`.

`BaseTable` and `DataTable` accept either `rows` or `groups`. A group is `{ key, title, rows, className? }`; group headers are not selectable, draggable or included in data-row indexes. Grouped tables do not support virtualization.

Built-in types are `text`, `number`, `boolean`, `json`, `date` and `datetime`. Dates need `formatters.date` or `formatters.datetime`. Custom types are functions in `types`.

### Row actions

`actions` is a list of `TableAction`: `key`, `label`, `icon`, `iconOnly`, `type` (`primary`, `danger`, `tertiary`, `warning`), `theme` (`solid`, `light`, `borderless`, `outline`), `visible(row)`, `disabled`, `confirm`, `confirmTitle` and `onClick(row)`.

- `actionOverflow` shows that many actions inline. The rest open from a "more" dropdown.
- An action with `confirm` asks in the feedback `Dialog` first. Cancelling skips `onClick`.
- `onClick` may return a promise. The button stays disabled until it settles.
- A thrown or rejected action, and a failed refresh, reaches `onActionError(error)` with the original error (without it, a failed refresh shows `notify.error`). All inline, overflow and batch actions with `confirm` wait in the feedback `Dialog`: pending work prevents duplicate confirmation, failures keep it open for retry, and success closes it. `onActionError` is required when actions are declared.
- `iconOnly` renders only `icon`. A string `label` becomes the accessible name and tooltip.

### Batch actions

`batchActions` (tree, analysis and CRUD tables) uses the same `TableAction` shape. Callbacks receive `{ selectedRowKeys, selectedRows, selectedCount, clearSelection }`. `selectedRowKeys` includes keys from every page; `selectedRows` holds only the selected rows available in the current `rows`.

### Row drag

`BaseTable` and `DataTable` accept `rowDragDrop`: `enabled`, `onDrop({ drag, target, position })`, `canDrag`, `canDrop`, `resolveDropPosition` and `allowedPositions` (`'before'`, `'inside'`, `'after'`). Without a resolver, a rejected flat drop is not moved to an adjacent position. `DataCrudTable` uses `dragSort` with `onMove({ drag, target, position, nextIndex })`, where `position` is `'before'` or `'after'`. Callbacks only describe a move. The host reorders its rows, and a rejected drop leaves the rows unchanged.

### Tree

`DataTreeTable` takes `nodes` and `childrenKey` (a property name or a function returning children). Columns receive `{ value, node, row, nodeIndex, rowIndex, depth, parentKey, index, path, expanded, hasChildren, column }`; row class/style callbacks receive the same tree context plus `selected` and `key`.

- Expansion: `expandedRowKeys` (controlled), `defaultExpandedRowKeys`, or `defaultExpandAll: true`; `onExpandedRowKeysChange(keys, nodes)`. Uncontrolled `defaultExpandAll` also expands asynchronously replaced tree data.
- Display: `expandColumnKey` chooses the column containing the toggle, indentation and child count; `indentSize`, `expandOnRowClick`, `childCount` (`true` or a render function).
- `dragDrop`: `enabled`, `onMove(move)` with `nextParentKey`, `nextIndex` and `nextDepth`, plus `canDrag`, `canDrop`, `allowedPositions` and `maxDepth`.
- Collapsing a branch keeps its selected keys. Header selection and range selection operate on visible nodes only.

### Analysis

`DataAnalysisTable` is controlled: pass `config` and update it in `onConfigChange`.

- `fields` describe data capabilities: `name`, `label`, `dataType`, `options`, `conditionable`, `conditionField`, `sortable`, `colorable`, `searchable`, `group`, `width`. `columns` describe what is rendered.
- `AnalysisConfig`:
  - `keyword`
  - `searchField` (optional): the searchable field the keyword applies to; absent means every field
  - `condition`: `{ query }` or `null`
  - `sorters`: `{ field, direction }[]`
  - `columns`: `{ visible, order, widths, fixed }`
  - `rowHeight`: a density, chosen in a single-choice `Select` (紧凑, 标准, 宽松)
  - `colorRules`
- `colorRules` is a list of `{ id, name, condition, color }`. Built-in colors are `'red'`, `'orange'`, `'green'`, `'blue'` and `'grey'`; `colorPalette` adds named `{ value, label, color? }` CSS colors for both the editor and saved rules. `condition` is a condition value whose rules use `=`, `!=` and `contains`.
- Each row takes the color of the first matching rule in list order. The built-in condition evaluator matches one rule. Values compare as text. For multi-value cells, `=` and `contains` match any item, and `!=` matches when no item equals the value. A cell is read from the column's `dataIndex`, or else from the field name. `matchColorRule(row, rule)` lets the host normalize business-specific values while rule storage remains unchanged.
- Search: `searchMode` (`'change'` or `'submit'`), `searchPlaceholder`, `onSearch(keyword, searchField)`. When any field is `searchable`, a search scope `Cascader` with search sits before the keyword box: 全部字段, ungrouped fields, then each `group` with its fields. Choosing 全部字段 removes `searchField` from the config. The host applies the scope to its data.
- Sorting: `sortControl="cascader"` keeps the combined field/direction picker; `"separate"` renders a field Select and a direction Select.
- Toggles: `enableSearch`, `enableAdvancedFilter`, `enableSort`, `enableRowHeight`, `enableColumnSettings`, `enableColorRules`.
- Layout slots: `title`, `summary`, `savedViewTabs` (a node or a function receiving `{ openFilter, openColumnSettings, openColorRules }`), `toolbarStart`, `toolbarLeft`, `toolbarRight`, `searchBefore`, `notice`.
- Also: `defaultColumnKeys`, `onRefresh`, `refreshLoading`, `pagination`, `tableClassName`, `actionColumnTitle`, `actionColumnFixed`, `emptyDescription`, `fillHeight`, `style`, `rowClassName` and `rowStyle`.

Hiding a column keeps its color rules. An empty `columns.visible` shows every column. Saved views, requests and page resets belong to the host.

### CRUD

`DataCrudTable` takes `keyword` with `onKeywordChange`, `filters` with `filterValues` and `onFilterValuesChange`, `onSearch(keyword, values)`, `onResetFilters`, `onRefresh`, `refreshLoading`, `primaryActions`, `toolbarLeft`, `toolbarRight`, `notice`, `title`, `summary`, `searchText` and `tableClassName`. `keepEmptyFilterValues` retains cleared keys for host request models instead of deleting them.

Every filter has `key`, `label` and optional `width`, and one of these types:

| Type          | Value                                              |
| ------------- | -------------------------------------------------- |
| `select`      | selected option value (needs `options`)            |
| `multiSelect` | array of option values (needs `options`)           |
| `boolean`     | `boolean`                                          |
| `number`      | `number`                                           |
| `numberRange` | `[min?, max?]`                                     |
| `text`        | `string`                                           |
| `date`        | date string                                        |
| `dateRange`   | `[start, end]` date strings                        |
| `enabled`     | `trueValue`/`falseValue` (defaults `1`/`0`)        |
| `custom`      | any; `render(value, onChange)` returns the control |

Search submits the trimmed keyword. Reset clears the keyword and filter values through their callbacks, then calls `onResetFilters`.

### Pagination

`pagination` (analysis and CRUD) forwards these props to Semi `Pagination`, rendered under the table: `total`, `currentPage`, `pageSize`, `pageSizeOpts`, `showSizeChanger`, `showTotal`, `onPageChange` and `onPageSizeChange`. `totalLabel` replaces the default total text; `showTotal={false}` hides it. Fetching and slicing rows belong to the host.

## Example

```tsx
import { useState } from 'react';
import { DataTable, type DataTableProps } from '@axclogo/uikit/table';
import '@axclogo/uikit/table/styles.css';

type Item = { id: number; title: string; createdAt: string };

const rows: Item[] = [{ id: 1, title: 'First item', createdAt: '2025-01-02' }];

export function Items() {
	const [keys, setKeys] = useState<readonly (string | number)[]>([]);
	const props: DataTableProps<Item> = {
		rows,
		rowKey: 'id',
		columns: [
			{ key: 'title', title: 'Title', type: 'text' },
			{ key: 'createdAt', title: 'Created', dataIndex: 'createdAt', type: 'date' },
		],
		formatters: { date: (value) => String(value) },
		selection: { selectedRowKeys: keys, onChange: setKeys },
		actions: [{ key: 'delete', label: 'Delete', type: 'danger', confirm: 'Delete this item?', onClick: () => {} }],
		onActionError: (error) => console.error(error),
		height: 360,
	};
	return <DataTable {...props} />;
}
```

## Errors

Configuration errors throw `TypeError`:

- missing, non-string/number or duplicate `rowKey` values; duplicate tree or group keys; `childrenKey` that returns something other than an array or `undefined`; neither or both row sources; grouped virtualization;
- duplicate or reserved (`__actions`) column keys; non-finite or non-positive widths; widths outside `minWidth` and `maxWidth`; fixed columns without a width;
- unknown `density`; invalid `rowDragDrop.allowedPositions`; `selection` that combines `selectedRowKeys` with `defaultSelectedRowKeys`; conflicting controlled and default tree expansion;
- `virtualized` without a numeric `height`;
- `actions` or `batchActions` without `onActionError`; `iconOnly` actions without `icon`;
- unregistered column types; `date` or `datetime` columns without a formatter; `boolean` or `number` columns whose value has another type;
- analysis: duplicate field names, unknown `dataType`, `enum` fields without options, non-string option values without `conditionField`, a `searchField` that names no searchable field, and `columns.order` or `columns.visible` that repeat or name unknown columns;
- CRUD: duplicate filter keys, unknown filter types, select filters without options, custom filters without `render`;
- color rules with an operator other than `=`, `!=` and `contains`, duplicate palette names or colors absent from the built-in palette and `colorPalette`.

Empty data, off-page selection keys and a rejected drop are valid.

## Styling

`@axclogo/uikit/table/styles.css` contains package layout and table defaults. Its classes are scoped under `.axc-table`, with the modifiers `.axc-table-tree`, `.axc-table-analysis` and `.axc-table-crud`. Tables use bordered cells, a compact single-line 36px header and a raised Semi surface. Selection controls use a stronger Semi text token for their visible boundary. Colors, borders and fonts come from Semi design tokens, and the stylesheet does not override Semi classes. Use `className`, `style` and `tableClassName` to adjust placement.

## Interactive demo

Run `npm run dev`, then open `#table` and `#table-crud` (for example <http://127.0.0.1:5178/#table-crud>). Enable **虚拟长内容（1,200 条，动态行高）** on the Table page to scroll wrapped long text with left/right fixed columns and a fixed header. The CRUD page creates and edits documents, drags rows and deletes records selected across pages. Data stays in memory.
