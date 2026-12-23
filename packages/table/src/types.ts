import type { Pagination, Table as SemiTable } from '@douyinfe/semi-ui';
import type { ConditionValue, ConditionField, ConditionDataType } from '@axclogo/uikit/condition';
import type { ComponentProps, CSSProperties, HTMLAttributes, ReactNode } from 'react';
import type { RowKey, TableKey } from './core/index.js';

/** Header and body row density. `compact` is the default. */
export type TableDensity = 'compact' | 'normal' | 'spacious';

/** Native attributes of the outer table frame. */
export type TableFrameProps = Omit<
	HTMLAttributes<HTMLDivElement>,
	'children' | 'className' | 'style' | 'onChange' | 'title'
> & {
	/** Additional class on the outer frame. */
	className?: string;
	/** Additional inline style on the outer frame. */
	style?: CSSProperties;
};

/** Semi Table props that remain host-configurable. Core data and behavior are owned by UIKit. */
export type SemiTableProps = Omit<
	ComponentProps<typeof SemiTable>,
	| 'columns'
	| 'dataSource'
	| 'rowKey'
	| 'loading'
	| 'empty'
	| 'pagination'
	| 'size'
	| 'bordered'
	| 'scroll'
	| 'resizable'
	| 'rowSelection'
	| 'components'
	| 'getVirtualizedListRef'
	| 'virtualized'
	| 'childrenRecordName'
	| 'expandedRowKeys'
	| 'hideExpandedColumn'
	| 'expandIcon'
	| 'indentSize'
	| 'expandRowByClick'
	| 'onExpand'
	| 'onRow'
	| 'onHeaderRow'
	| 'onGroupedRow'
	| 'groupBy'
	| 'renderGroupSection'
	| 'defaultExpandAllGroupRows'
	| 'className'
	| 'style'
	| 'title'
	| 'footer'
	| 'children'
> & {
	/** Semi Table layout algorithm forwarded to the underlying table. */
	tableLayout?: 'fixed' | 'auto';
};

/** Controlled or uncontrolled row selection. Omit `selection` to hide the column. */
export type TableSelection<Row, Item = Row> = (
	| {
			selectedRowKeys: readonly TableKey[];
			defaultSelectedRowKeys?: never;
	  }
	| { selectedRowKeys?: never; defaultSelectedRowKeys?: readonly TableKey[] }
) & {
	/** Return false to disable the checkbox for a row. */
	canSelect?: (row: Item, index: number) => boolean;
	/** Receives the next keys and selected rows available in the current data. */
	onChange?: (keys: TableKey[], rows: Row[]) => void;
	/** Shift-click selects the visible range between the previous and current row. */
	rangeSelection?: boolean;
	/** Selection column width in pixels. */
	columnWidth?: number;
};

/** Selection snapshot supplied to batch actions. */
export interface TableBatchContext<Row> {
	/** Selected keys, including keys outside the current page. */
	selectedRowKeys: readonly TableKey[];
	/** Selected rows available in the current data. */
	selectedRows: readonly Row[];
	/** Number of selected keys. */
	selectedCount: number;
	/** Clear all selected keys. */
	clearSelection: () => void;
}

/** Static content or content resolved for one item. */
export type ActionContent<T> = ReactNode | ((item: T) => ReactNode);

/** Fields every row or batch action has. */
export interface TableActionBase<T> {
	/** Stable action identity. */
	key: string;
	/** Button label or overflow menu label. */
	label: ActionContent<T>;
	/** Semi button type. */
	type?: 'primary' | 'danger' | 'tertiary' | 'warning';
	/** Semi button theme. */
	theme?: 'solid' | 'light' | 'borderless' | 'outline';
	/** Ask in the feedback Dialog before running the action. */
	confirm?: ActionContent<T>;
	/** Dialog title when confirmation is enabled. */
	confirmTitle?: ActionContent<T>;
	/** Return false to hide the action for an item. */
	visible?: (item: T) => boolean;
	/** Disable the action globally or for one item. */
	disabled?: boolean | ((item: T) => boolean);
	/** Run the action for one item. */
	onClick: (item: T) => void | Promise<void>;
}
/**
 * A row or batch action. Async failures go to `onActionError`, or to `notify.error` when it is omitted.
 * An icon-only action must have an icon.
 */
export type TableAction<T> = TableActionBase<T> &
	(
		| {
				/** Optional icon beside the label. */
				icon?: ActionContent<T>;
				/** Show the label. Default. */
				iconOnly?: false;
		  }
		| {
				/** Icon shown instead of the label. */
				icon: ActionContent<T>;
				/** Render only the icon; a string label becomes the accessible name and tooltip. */
				iconOnly: true;
		  }
	);

/** Context supplied to row class and style callbacks. */
export interface TableRowContext<Row> {
	/** Original row object. */
	row: Row;
	/** Zero-based display index, excluding group headers. */
	rowIndex: number;
	/** Whether the row is selected. */
	selected: boolean;
}

/** Values supplied to the single column render contract. */
export interface TableCell<Row, Column = TableColumn<Row, never>> {
	/** Value read through `dataIndex` (or `key`). */
	value: unknown;
	/** Original row object. */
	row: Row;
	/** Zero-based display index. */
	rowIndex: number;
	/** Column definition. */
	column: Column;
}

/** A display column. `render` is the only cell-rendering extension point. */
export interface TableColumn<Row, Cell = TableCell<Row, TableColumn<Row, never>>> {
	/** Stable, unique column key. */
	key: string;
	/** Header content; defaults to the key. */
	title?: ReactNode;
	/** Property name or path used to read the cell value; defaults to `key`. */
	dataIndex?: string | number | readonly (string | number)[];
	/** Preferred width in pixels. */
	width?: number;
	/** Minimum resized width in pixels. */
	minWidth?: number;
	/** Maximum resized width in pixels. */
	maxWidth?: number;
	/** Pin the column to an edge. Fixed columns require a width. */
	fixed?: 'left' | 'right';
	/** Allow pointer resizing; defaults to true. */
	resizable?: boolean;
	/** Cell and header alignment. */
	align?: 'left' | 'center' | 'right';
	/** Truncate to one line with a tooltip. */
	ellipsis?: boolean;
	/** Allow content to wrap. */
	wrap?: boolean;
	/** Show the rendered value as a tooltip, or provide custom tooltip content. */
	tooltip?: boolean | ((cell: Cell) => ReactNode);
	/** Cell class, optionally resolved for each row. */
	className?: string | ((row: Row, rowIndex: number) => string | undefined);
	/** Header cell class. */
	headerClassName?: string;
	/** Render the cell from its value and context. */
	render?: (cell: Cell) => ReactNode;
}

/** Location of a row participating in a drag operation. */
export interface DragLocation<Row> {
	/** Original row object. */
	row: Row;
	/** Stable row key. */
	rowKey: TableKey;
	/** Zero-based display index. */
	rowIndex: number;
}

/** Drop relative to the target row. */
export type DropPosition = 'before' | 'inside' | 'after';

/** A proposed row move. Callbacks describe a move; the host owns the data change. */
export interface TableDrop<Row> {
	/** Source row. */
	drag: DragLocation<Row>;
	/** Target row. */
	target: DragLocation<Row>;
	/** Drop edge or target interior. */
	position: DropPosition;
}

/** Flat row drag and drop. Omit `rowDragDrop` to hide drag handles. */
export interface TableRowDrag<Row> {
	/** Allowed positions; defaults to `before` and `after`. */
	allowedPositions?: readonly DropPosition[];
	/** Return false to disable dragging a row. */
	canDrag?: (item: DragLocation<Row>) => boolean;
	/** Return false to reject a proposed drop. */
	canDrop?: (drop: TableDrop<Row>) => boolean;
	/** Resolve an alternative position after `canDrop` rejects one. */
	resolveDropPosition?: (drop: TableDrop<Row>, preferred: readonly DropPosition[]) => DropPosition | undefined;
	/** Commit the move in host state. */
	onDrop: (drop: TableDrop<Row>) => void | Promise<void>;
}

/** Presentation and behavior shared by all table components. */
export interface TablePresentation<Row> extends TableFrameProps {
	/** Required stable row identity. */
	rowKey: RowKey<Row>;
	/** Row actions rendered in a dedicated column. */
	actions?: readonly TableAction<Row>[];
	/** Edge for the action column, or false to leave it unpinned. */
	actionColumnFixed?: 'left' | 'right' | false;
	/** Number of actions shown inline before the overflow menu. */
	actionOverflow?: number;
	/** Row selection configuration; omit to hide selection. */
	selection?: TableSelection<Row>;
	/** Row and header density preset. Defaults to `compact`. */
	density?: TableDensity;
	/** Show the table loading state. Also disables refresh while true. */
	loading?: boolean;
	/** Content shown when there are no rows. */
	empty?: ReactNode;
	/** Action column heading. */
	actionColumnTitle?: ReactNode;
	/** Show the table header. */
	showHeader?: boolean;
	/** Explicit body row height in pixels for every density. Also estimates virtual row size. */
	rowHeight?: number;
	/**
	 * Receives errors thrown or rejected by row, batch and drag actions, and failed refreshes.
	 * Without it, failures are shown with `notify.error`.
	 */
	onActionError?: (error: unknown) => void;
	/** Row class callback. */
	rowClassName?: (context: TableRowContext<Row>) => string | undefined;
	/** Row style callback. */
	rowStyle?: (context: TableRowContext<Row>) => CSSProperties | undefined;
	/** Called for clicks on non-interactive data cells. */
	onRowClick?: (row: Row, index: number, event: React.MouseEvent<Element>) => void;
	/** Controlled or uncontrolled column width overrides. */
	columnSizing?: {
		/** Width by column key. */
		widths?: Record<string, number>;
		/** Called after a pointer resize with the complete widths map. */
		onResizeEnd?: (key: string, width: number, widths: Record<string, number>) => void;
	};
	/** Additional native attributes, data attributes and ARIA attributes for the outer frame. */
	frameProps?: TableFrameProps;
	/** Additional Semi Table props. Core rows, columns, selection, scrolling and loading stay UIKit-owned. */
	tableProps?: SemiTableProps;
}

/** A group of rows with a non-selectable group heading. */
export interface TableGroup<Row> {
	/** Stable group identity. */
	key: TableKey;
	/** Group heading content. */
	title: ReactNode;
	/** Rows in this group. */
	rows: readonly Row[];
	/** Group row class. */
	className?: string;
}

/**
 * How the table body is sized. A virtualized body needs a known height: a pixel `height`, or `fillHeight` inside a
 * bounded flex area.
 */
export type TableSizing =
	| {
			/** Body height in pixels or CSS length. The body scrolls and the header stays in view. */
			height?: number | string;
			/** Fill the host's bounded flex area. */
			fillHeight?: boolean;
			/** Render every row. Default. */
			virtualized?: false;
	  }
	| {
			/** Body height in pixels. */
			height: number;
			fillHeight?: false;
			/** Render only visible rows and measure their real heights. */
			virtualized: true;
	  }
	| {
			/** Explicit body height in pixels; takes precedence over the measured fill height. */
			height?: number;
			/** Fill the host's bounded flex area; the measured height bounds the virtual body. */
			fillHeight: true;
			/** Render only visible rows and measure their real heights. */
			virtualized: true;
	  };
/** Exactly one flat or grouped row source. Grouped rows are never virtualized. */
export type TableRows<Row> =
	| {
			/** Rows in display order. */
			rows: readonly Row[];
			groups?: never;
	  }
	| {
			rows?: never;
			/** Rows under non-selectable group headings. */
			groups: readonly TableGroup<Row>[];
			virtualized?: false;
	  };

/** Props for the keyed base table. */
export type BaseTableProps<Row> = TablePresentation<Row> &
	TableSizing &
	TableRows<Row> & {
		/** Display columns. */
		columns: readonly TableColumn<Row>[];
		/** Optional flat row drag and drop. */
		rowDragDrop?: TableRowDrag<Row>;
	};

/** Tree node location exposed to renderers and interaction callbacks. */
export interface TreeLocation<Row> extends DragLocation<Row> {
	/** Zero-based nesting depth. */
	depth: number;
	/** Parent key, absent for roots. */
	parentKey?: TableKey;
	/** Zero-based index among siblings. */
	index: number;
	/** Keys from the root to this node. */
	path: readonly TableKey[];
	/** Whether this node is expanded. */
	expanded: boolean;
	/** Whether this node has children. */
	hasChildren: boolean;
}

/** Tree row class and style context. */
export type TreeRowContext<Row> = TableRowContext<Row> & TreeLocation<Row>;

/** Tree cell context. */
export type TreeTableCell<Row> = TableCell<Row, TableColumn<Row, never>> & TreeLocation<Row>;

/** A proposed tree move. The host computes and commits the new hierarchy. */
export interface TreeDrop<Row> {
	/** Source node. */
	drag: TreeLocation<Row>;
	/** Target node. */
	target: TreeLocation<Row>;
	/** Drop edge or target interior. */
	position: DropPosition;
}

/** Tree row drag and drop. Omit to hide handles. */
export interface TreeRowDrag<Row> {
	/** Allowed positions; defaults to all three positions. */
	allowedPositions?: readonly DropPosition[];
	/** Maximum resulting depth including the dragged subtree, or undefined for no limit. */
	maxDepth?: number;
	/** Return false to disable dragging a node. */
	canDrag?: (item: TreeLocation<Row>) => boolean;
	/** Return false to reject a proposed move. */
	canDrop?: (drop: TreeDrop<Row>) => boolean;
	/** Commit the move in host state. */
	onDrop: (drop: TreeDrop<Row>) => void | Promise<void>;
}

/** Controlled or default tree expansion, with mutually exclusive modes. */
export type TreeExpansion =
	| { expandedRowKeys: readonly TableKey[]; defaultExpandAll?: never; defaultExpandedRowKeys?: never }
	| { expandedRowKeys?: never; defaultExpandAll: true; defaultExpandedRowKeys?: never }
	| { expandedRowKeys?: never; defaultExpandAll?: false; defaultExpandedRowKeys?: readonly TableKey[] };

/** Props for the hierarchical table. */
export type DataTreeTableProps<Row> = Omit<TablePresentation<Row>, 'selection' | 'rowClassName' | 'rowStyle'> &
	TableSizing &
	TreeExpansion & {
		/** Root nodes. */
		nodes: readonly Row[];
		/** Children property or accessor. */
		childrenKey: keyof Row | ((row: Row) => readonly Row[] | undefined);
		/** Display columns with tree-aware cell contexts. */
		columns: readonly TableColumn<Row, TreeTableCell<Row>>[];
		/** Tree-aware row selection. */
		selection?: TableSelection<Row, TreeLocation<Row>>;
		/** Tree-aware row class callback. */
		rowClassName?: (context: TreeRowContext<Row>) => string | undefined;
		/** Tree-aware row style callback. */
		rowStyle?: (context: TreeRowContext<Row>) => CSSProperties | undefined;
		/** Receives expansion changes and the currently expanded nodes. */
		onExpandedRowKeysChange?: (keys: TableKey[], nodes: Row[]) => void;
		/** Column containing the expansion toggle; defaults to the first column. */
		expandColumnKey?: string;
		/** Pixels of indentation per depth level. */
		indentSize?: number;
		/** Expand or collapse when a non-interactive cell is clicked. */
		expandOnRowClick?: boolean;
		/** Show a child count, optionally customized. */
		childCount?: boolean | ((row: Row, children: readonly Row[]) => ReactNode);
		/** Actions for selected nodes. */
		batchActions?: readonly TableAction<TableBatchContext<Row>>[];
		/** Optional tree node drag and drop. */
		rowDragDrop?: TreeRowDrag<Row>;
	};

/** A labeled primitive option. */
export interface TableOption {
	/** Visible option label. */
	label: string;
	/** Stored option value. */
	value: string | number | boolean;
	/** Disable this option. */
	disabled?: boolean;
}

/** Pagination props forwarded to Semi Pagination. */
export type TablePagination = Pick<
	ComponentProps<typeof Pagination>,
	| 'total'
	| 'currentPage'
	| 'pageSize'
	| 'pageSizeOpts'
	| 'showSizeChanger'
	| 'showTotal'
	| 'onPageChange'
	| 'onPageSizeChange'
> & {
	/** Replace the default total text. */
	totalLabel?: ReactNode;
};

/** A field available to analysis search, filtering, sorting or coloring. */
export interface DataAnalysisField {
	/** Field name used in analysis config and conditions. */
	name: string;
	/** Visible field label. */
	label: string;
	/** Primitive type used by the condition editor. */
	dataType: ConditionDataType;
	/** Options for enumerated fields. */
	options?: readonly TableOption[];
	/** Offer this field in the condition editor. */
	conditionable?: boolean;
	/** Override the generated condition field. */
	conditionField?: ConditionField;
	/** Offer this field in sorting controls. */
	sortable?: boolean;
	/** Offer this field in color rules. */
	colorable?: boolean;
	/** Offer this field as a keyword search scope. */
	searchable?: boolean;
	/** Group this field under a search-scope heading. */
	group?: string;
	/** Default column width in pixels. */
	width?: number;
}

/** Built-in row tint names. */
export type BuiltInAnalysisColor = 'danger' | 'warning' | 'success' | 'primary' | 'neutral';

/** A host-defined named row tint. */
export interface AnalysisColorOption {
	/** Stable value stored in a color rule; built-in names cannot be redefined. */
	value: string;
	/** Visible palette label. */
	label: string;
	/** CSS color for the swatch and row tint; defaults to `value`. */
	color?: string;
}

/** Persisted analysis view configuration. */
export interface AnalysisConfig {
	/** Current keyword. */
	keyword: string;
	/** Searchable field scope; absent means every field. */
	searchField?: string;
	/** Active condition and its query, or null. */
	condition: { query: ConditionValue } | null;
	/** Ordered sorters. */
	sorters: readonly { field: string; direction: 'asc' | 'desc' }[];
	/** Column visibility, order, widths and pinning. */
	columns: {
		/** Visible column keys; an empty list shows every column. */
		visible: readonly string[];
		/** Display order. */
		order: readonly string[];
		/** Width overrides by column key. */
		widths: Record<string, number>;
		/** Pinned edge by column key. */
		fixed: Record<string, 'left' | 'right' | undefined>;
	};
	/** Row and header density preset. */
	density: TableDensity;
	/** Ordered row color rules; the first match wins. */
	colorRules: readonly {
		/** Stable rule identity. */
		id: string;
		/** Visible rule name. */
		name: string;
		/** Single-level condition using `=`, `!=` or `contains`. */
		condition: ConditionValue;
		/** Built-in or host-defined tint name. */
		color: BuiltInAnalysisColor | (string & {});
	}[];
}

/** Commands exposed to custom saved-view tabs. */
export interface AnalysisCommands {
	/** Open the condition filter dialog. */
	openFilter: () => void;
	/** Open column settings. */
	openColumnSettings: () => void;
	/** Open the color-rule editor. */
	openColorRules: () => void;
}

/** Controls available in the analysis toolbar. Omitted features default to enabled. */
export interface AnalysisFeatures {
	/** Show keyword search. */
	search?: boolean;
	/** Show the condition filter button. */
	advancedFilter?: boolean;
	/** Show sorting controls. */
	sort?: boolean;
	/** Show the density picker. */
	density?: boolean;
	/** Show column settings. */
	columnSettings?: boolean;
	/** Show color rules. */
	colorRules?: boolean;
}

/** Props for the controlled analysis view. */
export type DataAnalysisTableProps<Row> = TablePresentation<Row> &
	TableSizing & {
		/** Rows for the current page. Search, filtering, sorting and paging belong to the host. */
		rows: readonly Row[];
		/** Display columns. */
		columns: readonly TableColumn<Row>[];
		/** Field capability catalog. */
		fields: readonly DataAnalysisField[];
		/** Controlled analysis configuration. */
		config: AnalysisConfig;
		/** Receive the next configuration after any view change. */
		onConfigChange: (value: AnalysisConfig) => void;
		/** Actions for selected rows. */
		batchActions?: readonly TableAction<TableBatchContext<Row>>[];
		/** Saved view tabs, or a render function receiving dialog commands. */
		savedViewTabs?: ReactNode | ((commands: AnalysisCommands) => ReactNode);
		/** View heading. */
		title?: ReactNode;
		/** Secondary heading text. */
		summary?: ReactNode;
		/** Toolbar content before search and view controls. */
		toolbarStart?: ReactNode;
		/** Trailing toolbar content after refresh. */
		toolbarEnd?: ReactNode;
		/** Notice between the toolbar and table. */
		notice?: ReactNode;
		/** Initial visible column keys for reset. */
		defaultColumnKeys?: readonly string[];
		/** Keyword placeholder and accessible name. */
		searchPlaceholder?: string;
		/** Commit keyword on each change or on explicit submit. */
		searchMode?: 'change' | 'submit';
		/** Combined cascader or separate field and direction sort controls. */
		sortControl?: 'separate' | 'cascader';
		/** Feature visibility; omitted features are enabled. */
		features?: AnalysisFeatures;
		/** Additional named CSS colors offered by the color-rule editor. */
		colorPalette?: readonly AnalysisColorOption[];
		/** Override condition evaluation for host-specific value normalization. */
		matchColorRule?: (row: Row, rule: AnalysisConfig['colorRules'][number]) => boolean;
		/** Receives the trimmed keyword and selected search scope. */
		onSearch?: (keyword: string, field?: string) => void;
		/** Refresh host data. */
		onRefresh?: () => void | Promise<void>;
		/** Pagination under the table. */
		pagination?: TablePagination;
	};

/** A labeled CRUD filter option. */
export interface CrudFilterOption {
	/** Visible option label. */
	label: ReactNode;
	/** Stored option value. */
	value: string | number | boolean;
	/** Disable this option. */
	disabled?: boolean;
}

/** A typed filter control. Select filters use `options`; custom filters use `render`. */
export type CrudFilter = { key: string; label: ReactNode; width?: number; placeholder?: string; disabled?: boolean } & (
	| { type: 'select' | 'multiSelect'; options: readonly CrudFilterOption[] }
	| { type: 'boolean' | 'number' | 'numberRange' | 'text' | 'date' | 'dateRange' }
	| { type: 'enabled'; trueValue?: string | number | boolean; falseValue?: string | number | boolean }
	| { type: 'custom'; render: (value: unknown, onChange: (value: unknown) => void) => ReactNode }
);

/** Props for the CRUD list. */
export type DataCrudTableProps<Row> = TablePresentation<Row> &
	TableSizing & {
		/** Rows for the current page. */
		rows: readonly Row[];
		/** Display columns. */
		columns: readonly TableColumn<Row>[];
		/** Actions for selected rows. */
		batchActions?: readonly TableAction<TableBatchContext<Row>>[];
		/** Flat same-page reorder; positions are restricted to before and after. */
		rowDragDrop?: TableRowDrag<Row>;
		/** View heading. */
		title?: ReactNode;
		/** Secondary heading text. */
		summary?: ReactNode;
		/** Controlled keyword. */
		keyword?: string;
		/** Keyword placeholder and accessible name. */
		searchPlaceholder?: string;
		/** Search button label. */
		searchText?: ReactNode;
		/** Receive keyword edits. */
		onKeywordChange?: (value: string) => void;
		/** Typed filter declarations. */
		filters?: readonly CrudFilter[];
		/** Controlled filter values by key. */
		filterValues?: Record<string, unknown>;
		/** Receive the next filter values. */
		onFilterValuesChange?: (values: Record<string, unknown>) => void;
		/** Submit the trimmed keyword and current filter values. */
		onSearch?: (keyword: string, values: Record<string, unknown>) => void;
		/** Called after reset clears keyword and filter values. */
		onResetFilters?: () => void;
		/** Keep empty strings, undefined and partial ranges instead of deleting their keys. */
		keepEmptyFilterValues?: boolean;
		/** Refresh host data. */
		onRefresh?: () => void | Promise<void>;
		/** Primary toolbar content before filters. */
		toolbarStart?: ReactNode;
		/** Trailing toolbar content after refresh. */
		toolbarEnd?: ReactNode;
		/** Notice between filters and table. */
		notice?: ReactNode;
		/** Pagination under the table. */
		pagination?: TablePagination;
	};
