/** Default width of UIKit's native row-selection column, in pixels. */
export const DEFAULT_SELECTION_COLUMN_WIDTH = 40;

/** Column fields used by width validation and pointer-resize clamping. */
export interface ColumnGeometry {
	/** Stable column identity. */
	key: string;
	/** Preferred width in pixels. */
	width?: number;
	/** Minimum resized width in pixels. */
	minWidth?: number;
	/** Maximum resized width in pixels. */
	maxWidth?: number;
	/** Optional pinned edge. */
	fixed?: 'left' | 'right';
}
/** Throws `TypeError` unless the value is undefined or a finite positive number. */
function positive(name: string, value: number | undefined) {
	if (value !== undefined && (!Number.isFinite(value) || value <= 0))
		throw new TypeError(name + ' must be finite and positive, received ' + value);
}
/** Clamp a pointer-resized width into the declared column bounds. */
export function clampWidth(column: Pick<ColumnGeometry, 'minWidth' | 'maxWidth'>, width: number) {
	return Math.max(column.minWidth ?? 1, Math.min(column.maxWidth ?? Infinity, width));
}
/**
 * Resolve every column width from the declared or overridden values.
 * Throws `TypeError` for duplicate or reserved keys, non-positive widths, widths outside the bounds and fixed columns without a width.
 */
export function columnWidths(columns: readonly ColumnGeometry[], widths: Record<string, number>) {
	const keys = new Set<string>();
	const result: Record<string, number> = Object.create(null);
	for (const c of columns) {
		if (keys.has(c.key) || c.key === '__actions' || c.key === '__axc_fill')
			throw new TypeError('Invalid or duplicate column key: ' + c.key);
		keys.add(c.key);
		for (const k of ['width', 'minWidth', 'maxWidth'] as const) positive(c.key + '.' + k, c[k]);
		const width = Object.hasOwn(widths, c.key) ? widths[c.key] : c.width;
		positive(c.key + '.width', width);
		if (c.fixed && width === undefined) throw new TypeError('Fixed column requires width: ' + c.key);
		if (
			(c.minWidth ?? 0) > (c.maxWidth ?? Infinity) ||
			(width !== undefined && (width < (c.minWidth ?? 0) || width > (c.maxWidth ?? Infinity)))
		)
			throw new TypeError('Width outside bounds: ' + c.key);
		result[c.key] = width ?? clampWidth(c, 160);
	}
	return result;
}
/** Read a value by property name or by a path of property names and array indexes. A missing step yields `undefined`. */
export function cellValue(row: unknown, path: string | number | readonly (string | number)[]): unknown {
	let value = row;
	for (const key of typeof path === 'object' ? path : [path]) {
		if (value == null) return undefined;
		value = (value as Record<string | number, unknown>)[key];
	}
	return value;
}

/** Operators a color rule condition may use. */
export const COLOR_OPERATORS = ['=', '!=', 'contains'] as const;
/**
 * Compare each value of a cell with a color rule value. Missing values have no match.
 * Throws `TypeError` for an operator outside `COLOR_OPERATORS`.
 */
function matchesColor(value: unknown, operator: string, expected: unknown) {
	if (!(COLOR_OPERATORS as readonly string[]).includes(operator))
		throw new TypeError('Unsupported color rule operator: ' + operator);
	const target = String(expected);
	const values: readonly unknown[] = Array.isArray(value) ? value : [value];
	const found = values.some((item) => {
		if (item == null) return false;
		const text = typeof item === 'object' ? JSON.stringify(item) : String(item);
		return operator === 'contains' ? text.includes(target) : text === target;
	});
	return operator === '!=' ? !found : found;
}
interface ColorGroup {
	combinator: 'and' | 'or';
	not: boolean;
	rules: readonly (ColorGroup | { field: string; operator: string; value: unknown })[];
}
/** Evaluates a color rule condition against a row; `read` returns the cell value of a field. */
export function matchesColorCondition(read: (field: string) => unknown, group: ColorGroup): boolean {
	const test = (node: ColorGroup['rules'][number]): boolean =>
		'rules' in node ? matchesColorCondition(read, node) : matchesColor(read(node.field), node.operator, node.value);
	const hit = group.combinator === 'and' ? group.rules.every(test) : group.rules.some(test);
	return group.not ? !hit : hit;
}
