import assert from 'node:assert/strict';
import test from 'node:test';
import { indexRows, readRowKey, togglePageSelection } from '../src/core/selection.js';

test('page selection preserves hidden keys, identity and order', () => {
	const first = ['hidden', '1'];
	const page = [1, '1', 2];
	assert.deepEqual(togglePageSelection(first, page, true), ['hidden', '1', 1, 2]);
	assert.deepEqual(togglePageSelection(first, page, false), ['hidden']);
	assert.deepEqual(first, ['hidden', '1']);
});
test('row keys resolve through properties and accessors without coercion', () => {
	assert.equal(readRowKey({ id: 1 }, 'id'), 1);
	assert.equal(
		readRowKey({ id: '1' }, (row) => row.id),
		'1',
	);
});
test('row identity is explicit and unique across the current dataset', () => {
	const rows = [{ id: '1' }, { id: 1 }];
	// @ts-expect-error rowKey is required.
	void (() => indexRows([]));
	assert.deepEqual([...indexRows(rows, 'id').values()], rows);
	assert.deepEqual(indexRows<{ id: string }>([], 'id'), new Map());
	assert.throws(() => indexRows(rows, () => 'same'), /Duplicate rowKey/);
});

import { columnWidths, cellValue, matchesColorCondition } from '../src/core/columns.js';
test('column bounds, explicit widths and numeric path segments', () => {
	const columns = [
		{ key: 'a', minWidth: 20, maxWidth: 100 },
		{ key: 'b', width: 80, fixed: 'left' as const },
		{ key: 'c', minWidth: 190 },
		{ key: 'd', maxWidth: 25 },
		{ key: 'e', width: 160, fixed: 'right' as const },
	];
	assert.deepEqual({ ...columnWidths(columns, { a: 64 }) }, { a: 64, b: 80, c: 190, d: 25, e: 160 });
	assert.equal(columnWidths([{ key: 'e', fixed: 'right' }], { e: 10 }).e, 10);
	for (const c of [
		{ width: -1 },
		{ width: NaN },
		{ minWidth: Infinity },
		{ minWidth: 21, maxWidth: 20 },
		{ minWidth: 80, width: 70 },
		{ width: 80, maxWidth: 70 },
	])
		assert.throws(() => columnWidths([{ key: 'col', ...c }], {}), { name: 'TypeError', message: /col/ });
	assert.throws(() => columnWidths([{ key: 'col' }, { key: 'col' }], {}), { name: 'TypeError', message: /column key/ });
	assert.equal(cellValue({ items: [{ v: false }] }, ['items', 0, 'v']), false);
	assert.equal(cellValue({ items: null }, ['items', 0]), undefined);
	assert.equal(cellValue([42], 0), 42);
});
test('color conditions combine rules, nest groups and negate', () => {
	const row: Record<string, unknown> = { status: 'open', score: 3, tags: ['a', 'b'] };
	const read = (field: string) => row[field];
	const rule = (field: string, operator: string, value: unknown) => ({ field, operator, value });
	const group = (
		combinator: 'and' | 'or',
		rules: Parameters<typeof matchesColorCondition>[1]['rules'],
		not = false,
	) => ({
		combinator,
		not,
		rules,
	});
	assert.equal(matchesColorCondition(read, group('and', [rule('status', '=', 'open'), rule('score', '=', 3)])), true);
	assert.equal(matchesColorCondition(read, group('and', [rule('status', '=', 'open'), rule('score', '!=', 3)])), false);
	assert.equal(
		matchesColorCondition(read, group('or', [rule('status', '=', 'x'), rule('tags', 'contains', 'b')])),
		true,
	);
	assert.equal(matchesColorCondition(read, group('and', [group('or', [rule('status', '=', 'x')])], true)), true);
	assert.throws(() => matchesColorCondition(read, group('and', [rule('status', '>', 1)])), TypeError);
});
