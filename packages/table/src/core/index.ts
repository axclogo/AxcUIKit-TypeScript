export { readRowKey } from './selection.js';
export { DEFAULT_SELECTION_COLUMN_WIDTH } from './columns.js';
export { getTableContentWidth, getTableFillerWidth, getTableScrollWidth } from './layout.js';

/** Stable string or numeric row identity. Numeric and string keys remain distinct. */
export type TableKey = string | number;
/** A row property with a string/number value, or a function resolving that identity from a row. */
export type RowKey<Row> =
	{ [K in keyof Row]-?: Row[K] extends TableKey ? K : never }[keyof Row] | ((row: Row) => TableKey);
