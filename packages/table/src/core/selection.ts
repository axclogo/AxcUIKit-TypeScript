import type { RowKey, TableKey } from './index.js';

/** Resolve a row key from a property or accessor without changing its string/number identity. */
export function readRowKey<Row>(row: Row, rowKey: RowKey<Row>): TableKey {
	return typeof rowKey === 'function' ? rowKey(row) : (row[rowKey] as TableKey);
}

/** Index the current rows without changing key types. Duplicate keys throw TypeError naming the row. */
export function indexRows<Row>(rows: readonly Row[], rowKey: RowKey<Row>): Map<TableKey, Row> {
	const index = new Map<TableKey, Row>();
	for (const [position, row] of rows.entries()) {
		const key = readRowKey(row, rowKey);
		if (index.has(key)) throw new TypeError(`Duplicate rowKey at rows[${position}]: ${key}`);
		index.set(key, row);
	}
	return index;
}

/** Add or remove selectable page keys, preserving off-page selection and insertion order. */
export function togglePageSelection(
	selected: readonly TableKey[],
	page: readonly TableKey[],
	checked: boolean,
): TableKey[] {
	const next = new Set(selected);
	for (const key of page) {
		if (checked) next.add(key);
		else next.delete(key);
	}
	return [...next];
}

/** Select a contiguous range in display order, preserving selection outside the range. */
export function toggleRangeSelection(
	selected: readonly TableKey[],
	order: readonly TableKey[],
	anchor: TableKey,
	target: TableKey,
	checked: boolean,
): TableKey[] {
	const from = order.indexOf(anchor),
		to = order.indexOf(target);
	if (from < 0 || to < 0) return togglePageSelection(selected, [target], checked);
	return togglePageSelection(selected, order.slice(Math.min(from, to), Math.max(from, to) + 1), checked);
}
