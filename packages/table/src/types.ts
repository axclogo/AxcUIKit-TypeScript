import type { Pagination } from '@douyinfe/semi-ui';
import type { AxcConditionValue, ConditionField, ConditionDataType } from '@axclogo/uikit/condition';
import type { ComponentProps, CSSProperties, ReactNode } from 'react';
import type { RowKey, TableKey } from './core/index.js';
export type TableDensity = 'compact' | 'normal' | 'spacious';
export type TableSelection<Row, Item = Row> = (
	| {
			selectedRowKeys: readonly TableKey[];
			defaultSelectedRowKeys?: never;
	  }
	| { selectedRowKeys?: never; defaultSelectedRowKeys?: readonly TableKey[] }
) & {
	enabled?: boolean;
	canSelect?: (row: Item, index: number) => boolean;
	onChange?: (keys: TableKey[], rows: Row[]) => void;
	/** Shift-click selects the range between the previous and current row. */
	rangeSelection?: boolean;
	columnWidth?: number;
};
export interface TableBatchContext<Row> {
	selectedRowKeys: readonly TableKey[];
	selectedRows: readonly Row[];
	selectedCount: number;
	clearSelection: () => void;
}
export type ActionContent<T> = ReactNode | ((item: T) => ReactNode);
export interface TableAction<T> {
	key: string;
	label: ActionContent<T>;
	icon?: ActionContent<T>;
	/** Render only `icon`; a string `label` becomes the accessible name and tooltip. Requires `icon`. */
	iconOnly?: boolean;
	type?: 'primary' | 'danger' | 'tertiary' | 'warning';
	theme?: 'solid' | 'light' | 'borderless' | 'outline';
	/** Ask in the UIKit feedback Dialog before running the action. */
	confirm?: ActionContent<T>;
	confirmTitle?: ActionContent<T>;
	visible?: (item: T) => boolean;
	disabled?: boolean | ((item: T) => boolean);
	onClick: (item: T) => void | Promise<void>;
}
export interface TableRowContext<Row> {
	row: Row;
	rowIndex: number;
	selected: boolean;
}
export interface TableCell<Row, Column = TableColumn<Row, never>> {
	value: unknown;
	row: Row;
	rowIndex: number;
	column: Column;
}
export interface TableColumn<Row, Cell = TableCell<Row, TableColumn<Row, never>>> {
	key: string;
	title?: ReactNode;
	dataIndex?: string | number | readonly (string | number)[];
	width?: number;
	minWidth?: number;
	maxWidth?: number;
	fixed?: 'left' | 'right';
	resizable?: boolean;
	align?: 'left' | 'center' | 'right';
	ellipsis?: boolean;
	wrap?: boolean;
	tooltip?: boolean | ((cell: Cell) => ReactNode);
	className?: string | ((row: Row, rowIndex: number) => string | undefined);
	headerClassName?: string;
	render?: (cell: Cell) => ReactNode;
}
export interface DataColumn<Row, Cell = TableCell<Row, DataColumn<Row, never>>> extends TableColumn<Row, Cell> {
	type?: string;
	formatter?: (value: unknown, row: Row, index: number) => ReactNode;
}
/** Formatting inputs for typed columns. Dates need a formatter; custom column types need a renderer. */
export interface CellFormatting {
	formatters?: Partial<Record<'date' | 'datetime', (value: unknown) => ReactNode>>;
	types?: Record<string, (value: unknown) => ReactNode>;
}
export interface DragLocation<Row> {
	row: Row;
	rowKey: TableKey;
	rowIndex: number;
}
export type DropPosition = 'before' | 'inside' | 'after';
export interface TableDrop<Row> {
	drag: DragLocation<Row>;
	target: DragLocation<Row>;
	position: DropPosition;
}
export interface TableRowDrag<Row> {
	enabled?: boolean;
	allowedPositions?: readonly DropPosition[];
	canDrag?: (item: DragLocation<Row>) => boolean;
	canDrop?: (drop: TableDrop<Row>) => boolean;
	/** Resolve an alternative preferred position after `canDrop` rejects one. */
	resolveDropPosition?: (drop: TableDrop<Row>, preferred: readonly DropPosition[]) => DropPosition | undefined;
	onDrop: (drop: TableDrop<Row>) => void | Promise<void>;
}
export interface TablePresentation<Row> {
	rowKey: RowKey<Row>;
	actions?: readonly TableAction<Row>[];
	actionColumnFixed?: 'left' | 'right' | false;
	/** Show this many row actions inline; the rest open from a "more" dropdown. */
	actionOverflow?: number;
	selection?: TableSelection<Row>;
	/** Row height preset. Defaults to `compact`. */
	density?: TableDensity;
	/** Body height in pixels or CSS length. The body scrolls and the header stays in view. */
	height?: number | string;
	/** Render only the visible rows and measure their real heights. Requires a numeric `height`. */
	virtualized?: boolean;
	loading?: boolean;
	empty?: ReactNode;
	emptyDescription?: ReactNode;
	actionColumnTitle?: ReactNode;
	showHeader?: boolean;
	fillHeight?: boolean;
	/** Estimated row height used by the virtualizer. */
	rowHeight?: number;
	/** Receives errors thrown or rejected by row and batch actions. Required when actions are declared. */
	onActionError?: (error: unknown) => void;
	className?: string;
	style?: CSSProperties;
	rowClassName?: (context: TableRowContext<Row>) => string | undefined;
	rowStyle?: (context: TableRowContext<Row>) => CSSProperties | undefined;
	onRowClick?: (row: Row, index: number, event: React.MouseEvent<Element>) => void;
	columnSizing?: {
		widths?: Record<string, number>;
		onResizeEnd?: (key: string, width: number, widths: Record<string, number>) => void;
	};
}
export interface TableGroup<Row> {
	key: TableKey;
	title: ReactNode;
	rows: readonly Row[];
	className?: string;
}
export type TableRows<Row> =
	{ rows: readonly Row[]; groups?: never } | { rows?: never; groups: readonly TableGroup<Row>[] };
export type BaseTableProps<Row> = TablePresentation<Row> &
	TableRows<Row> & {
		columns: readonly TableColumn<Row>[];
		rowDragDrop?: TableRowDrag<Row>;
	};
export type DataTableProps<Row> = TablePresentation<Row> &
	CellFormatting &
	TableRows<Row> & {
		columns: readonly DataColumn<Row>[];
		rowDragDrop?: TableRowDrag<Row>;
	};
export interface TreeLocation<Row> extends DragLocation<Row> {
	key: TableKey;
	node: Row;
	nodeIndex: number;
	depth: number;
	parentKey?: TableKey;
	index: number;
	path: readonly TableKey[];
	expanded: boolean;
	hasChildren: boolean;
}
export type TreeRowContext<Row> = TableRowContext<Row> & TreeLocation<Row>;
export type TreeTableCell<Row> = TableCell<Row, DataColumn<Row, never>> & TreeLocation<Row>;
export interface TreeMove<Row> {
	drag: TreeLocation<Row>;
	target: TreeLocation<Row>;
	position: DropPosition;
	nextIndex: number;
	nextParentKey?: TableKey;
	nextDepth: number;
}
export type TreeExpansion =
	| { expandedRowKeys: readonly TableKey[]; defaultExpandAll?: never; defaultExpandedRowKeys?: never }
	| { expandedRowKeys?: never; defaultExpandAll: true; defaultExpandedRowKeys?: never }
	| { expandedRowKeys?: never; defaultExpandAll?: false; defaultExpandedRowKeys?: readonly TableKey[] };
export type DataTreeTableProps<Row> = Omit<TablePresentation<Row>, 'selection' | 'rowClassName' | 'rowStyle'> &
	CellFormatting &
	TreeExpansion & {
		nodes: readonly Row[];
		childrenKey: keyof Row | ((row: Row) => readonly Row[] | undefined);
		columns: readonly DataColumn<Row, TreeTableCell<Row>>[];
		selection?: TableSelection<Row, TreeLocation<Row>>;
		rowClassName?: (context: TreeRowContext<Row>) => string | undefined;
		rowStyle?: (context: TreeRowContext<Row>) => CSSProperties | undefined;
		onExpandedRowKeysChange?: (keys: TableKey[], nodes: Row[]) => void;
		expandColumnKey?: string;
		indentSize?: number;
		expandOnRowClick?: boolean;
		childCount?: boolean | ((row: Row, children: readonly Row[]) => ReactNode);
		batchActions?: readonly TableAction<TableBatchContext<Row>>[];
		dragDrop?: {
			enabled?: boolean;
			allowedPositions?: readonly DropPosition[];
			maxDepth?: number;
			canDrag?: (item: TreeLocation<Row>) => boolean;
			canDrop?: (move: TreeMove<Row>) => boolean;
			onMove: (move: TreeMove<Row>) => void | Promise<void>;
		};
	};
export interface TableOption {
	label: string;
	value: string | number | boolean;
	disabled?: boolean;
}
/** Props forwarded to Semi `Pagination`, rendered under the table. */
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
> & { totalLabel?: ReactNode };
export interface DataAnalysisField {
	name: string;
	label: string;
	dataType: ConditionDataType;
	options?: readonly TableOption[];
	conditionable?: boolean;
	conditionField?: ConditionField;
	sortable?: boolean;
	colorable?: boolean;
	/** Offer the field as a keyword search scope. */
	searchable?: boolean;
	/** Places the field under this group in the search scope picker. */
	group?: string;
	width?: number;
}
export type BuiltInAnalysisColor = 'red' | 'orange' | 'green' | 'blue' | 'grey';
export interface AnalysisColorOption {
	/** Stable value stored in a color rule. Built-in values cannot be redefined. */
	value: string;
	label: string;
	/** CSS color used for the swatch and row tint; defaults to `value`. */
	color?: string;
}
export interface AnalysisConfig {
	keyword: string;
	/** The searchable field the keyword applies to; absent means every field. */
	searchField?: string;
	condition: { query: AxcConditionValue } | null;
	sorters: readonly { field: string; direction: 'asc' | 'desc' }[];
	columns: {
		visible: readonly string[];
		order: readonly string[];
		widths: Record<string, number>;
		fixed: Record<string, 'left' | 'right' | undefined>;
	};
	rowHeight: TableDensity;
	colorRules: readonly {
		id: string;
		name: string;
		/** Single-level condition using `=`, `!=` and `contains`. Matching rows take the color. */
		condition: AxcConditionValue;
		color: BuiltInAnalysisColor | (string & {});
	}[];
}
export interface AnalysisCommands {
	openFilter: () => void;
	openColumnSettings: () => void;
	openColorRules: () => void;
}
export type DataAnalysisTableProps<Row> = CellFormatting &
	Pick<
		TablePresentation<Row>,
		| 'rowKey'
		| 'actions'
		| 'actionOverflow'
		| 'actionColumnTitle'
		| 'actionColumnFixed'
		| 'selection'
		| 'loading'
		| 'emptyDescription'
		| 'onRowClick'
		| 'rowClassName'
		| 'rowStyle'
		| 'onActionError'
		| 'className'
		| 'style'
		| 'fillHeight'
		| 'rowHeight'
		| 'virtualized'
		| 'height'
	> & {
		rows: readonly Row[];
		columns: readonly DataColumn<Row>[];
		fields: readonly DataAnalysisField[];
		config: AnalysisConfig;
		onConfigChange: (value: AnalysisConfig) => void;
		batchActions?: readonly TableAction<TableBatchContext<Row>>[];
		savedViewTabs?: ReactNode | ((commands: AnalysisCommands) => ReactNode);
		title?: ReactNode;
		summary?: ReactNode;
		toolbarStart?: ReactNode;
		toolbarLeft?: ReactNode;
		toolbarRight?: ReactNode;
		notice?: ReactNode;
		tableClassName?: string;
		defaultColumnKeys?: readonly string[];
		searchBefore?: ReactNode;
		searchPlaceholder?: string;
		searchMode?: 'change' | 'submit';
		enableSearch?: boolean;
		enableAdvancedFilter?: boolean;
		enableSort?: boolean;
		sortControl?: 'separate' | 'cascader';
		enableRowHeight?: boolean;
		enableColumnSettings?: boolean;
		enableColorRules?: boolean;
		/** Additional named CSS colors offered by the color-rule editor and accepted in saved rules. */
		colorPalette?: readonly AnalysisColorOption[];
		/** Override condition evaluation for host-specific value normalization. */
		matchColorRule?: (row: Row, rule: AnalysisConfig['colorRules'][number]) => boolean;
		/** Receives the trimmed keyword and the selected search scope (absent for all fields). */
		onSearch?: (keyword: string, field?: string) => void;
		onRefresh?: () => void | Promise<void>;
		refreshLoading?: boolean;
		pagination?: TablePagination;
	};
/**
 * A filter control above the table. Values are `boolean` (`boolean`), `number` (`number`),
 * `[min?, max?]` (`numberRange`), `string` (`text`) and `[start, end]` date strings (`dateRange`).
 */
export interface CrudFilterOption {
	label: ReactNode;
	value: string | number | boolean;
	disabled?: boolean;
}
export type CrudFilter = { key: string; label: ReactNode; width?: number; placeholder?: string; disabled?: boolean } & (
	| { type: 'select' | 'multiSelect'; options: readonly CrudFilterOption[] }
	| { type: 'boolean' | 'number' | 'numberRange' | 'text' | 'date' | 'dateRange' }
	| { type: 'enabled'; trueValue?: string | number | boolean; falseValue?: string | number | boolean }
	| { type: 'custom'; render: (value: unknown, onChange: (value: unknown) => void) => ReactNode }
);
export type CrudMove<Row> = Omit<TableDrop<Row>, 'position'> & { position: 'before' | 'after'; nextIndex: number };
export type DataCrudTableProps<Row> = TablePresentation<Row> &
	CellFormatting & {
		rows: readonly Row[];
		columns: readonly DataColumn<Row>[];
		batchActions?: readonly TableAction<TableBatchContext<Row>>[];
		dragSort?: {
			enabled?: boolean;
			canDrag?: (item: DragLocation<Row>) => boolean;
			canDrop?: (move: CrudMove<Row>) => boolean;
			onMove: (move: CrudMove<Row>) => void | Promise<void>;
		};
		title?: ReactNode;
		summary?: ReactNode;
		keyword?: string;
		searchPlaceholder?: string;
		searchText?: ReactNode;
		onKeywordChange?: (value: string) => void;
		filters?: readonly CrudFilter[];
		filterValues?: Record<string, unknown>;
		onFilterValuesChange?: (values: Record<string, unknown>) => void;
		onSearch?: (keyword: string, values: Record<string, unknown>) => void;
		onResetFilters?: () => void;
		/** Keep empty strings, undefined and partial ranges in filterValues instead of deleting their keys. */
		keepEmptyFilterValues?: boolean;
		onRefresh?: () => void | Promise<void>;
		refreshLoading?: boolean;
		primaryActions?: ReactNode;
		toolbarLeft?: ReactNode;
		toolbarRight?: ReactNode;
		notice?: ReactNode;
		pagination?: TablePagination;
		tableClassName?: string;
	};
