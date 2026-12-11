import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';
import { cleanup, fireEvent, render } from '@testing-library/react';
import { BaseTable, DataCrudTable, DataTreeTable } from '../src/index.js';
afterEach(cleanup);
type Row = { id: number };
const columns = [{ key: 'id' }];
const none: Row[] = [];
const throwsType = (fn: () => unknown, message: RegExp) => assert.throws(fn, { name: 'TypeError', message });
test('invalid row keys, column widths and column keys fail with a TypeError that names the problem', () => {
	const rows: Row[] = [{ id: 1 }, { id: 1 }];
	throwsType(() => render(<BaseTable rows={rows} rowKey="id" columns={columns} />), /Duplicate rowKey at rows\[1\]: 1/);
	// @ts-expect-error rowKey is required.
	void (<BaseTable rows={none} columns={columns} />);
	throwsType(
		() => render(<BaseTable rows={none} rowKey="id" columns={[{ key: 'a' }, { key: 'a' }]} />),
		/duplicate column key: a/,
	);
	throwsType(
		() => render(<BaseTable rows={none} rowKey="id" columns={[{ key: 'a', width: 0 }]} />),
		/a.width must be finite and positive/,
	);
	throwsType(
		() => render(<BaseTable rows={none} rowKey="id" columns={[{ key: 'a', width: Number.POSITIVE_INFINITY }]} />),
		/finite and positive/,
	);
	throwsType(
		() => render(<BaseTable rows={none} rowKey="id" columns={[{ key: 'a', width: 40, minWidth: 50 }]} />),
		/Width outside bounds: a/,
	);
	throwsType(
		() => render(<BaseTable rows={none} rowKey="id" columns={[{ key: 'a', width: 90, maxWidth: 80 }]} />),
		/Width outside bounds: a/,
	);
	throwsType(
		() => render(<BaseTable rows={none} rowKey="id" columns={[{ key: 'a', minWidth: 90, maxWidth: 80 }]} />),
		/Width outside bounds: a/,
	);
	throwsType(
		() => render(<BaseTable rows={none} rowKey="id" columns={[{ key: 'a', fixed: 'right' }]} />),
		/Fixed column requires width: a/,
	);
	throwsType(
		() => render(<BaseTable rows={none} rowKey="id" columns={[{ key: 'a', width: -1 }]} />),
		/finite and positive/,
	);
});
test('host renderers own typed presentation, including false, zero and missing values', () => {
	const v = render(
		<BaseTable
			rowKey="id"
			rows={[
				{ id: 1, n: 0, b: false, j: { a: 1 }, d: '2024-01-01', m: 5, empty: null },
				{ id: 2, n: -3, b: true, j: [1], d: '2024-02-02', m: 7 },
			]}
			columns={[
				{ key: 'n', render: ({ value }) => String(value) },
				{ key: 'b', render: ({ value }) => (value ? '是' : '否') },
				{ key: 'j', render: ({ value }) => JSON.stringify(value) },
				{ key: 'd', render: ({ value }) => 'D:' + String(value) },
				{ key: 'm', render: ({ value }) => '¥' + String(value) },
				{ key: 'empty' },
			]}
		/>,
	);
	for (const text of ['0', '-3', '否', '是', '{"a":1}', '[1]', 'D:2024-01-01', '¥7'])
		assert.ok(v.getByText(text), text);
});
test('empty rows render the empty slot in every table flavour and keep headers', () => {
	const base = render(<BaseTable rows={none} rowKey="id" columns={columns} empty="空" selection={{}} />);
	assert.ok(base.getByText('空'));
	assert.equal(base.queryAllByRole('gridcell').length, 0);
	assert.ok(base.getByRole('columnheader', { name: 'id' }));
	base.unmount();
	const crud = render(
		<DataCrudTable
			rows={none}
			rowKey="id"
			columns={columns}
			empty="没有数据"
			pagination={{ currentPage: 1, pageSize: 10, total: 0 }}
		/>,
	);
	assert.ok(crud.getByText('没有数据'));
	assert.ok(crud.getByText('共 0 条'));
	crud.unmount();
	const tree = render(
		<DataTreeTable<Row> nodes={[]} rowKey="id" childrenKey={() => undefined} columns={columns} empty="无节点" />,
	);
	assert.ok(tree.getByText('无节点'));
});
test('loading shows a spinner, keeps rows visible and clears when it ends', () => {
	const v = render(<DataCrudTable rows={[{ id: 7 }]} rowKey="id" columns={columns} loading />);
	assert.ok(v.container.querySelector('.semi-spin'));
	assert.ok(v.getByRole('gridcell', { name: '7' }));
	v.rerender(<DataCrudTable rows={[{ id: 7 }]} rowKey="id" columns={columns} loading={false} />);
	assert.equal(v.container.querySelector('.semi-spin-wrapper'), null);
});
test('selection spans pages: keys outside the rows survive row toggles and header toggles', () => {
	const seen: (readonly (string | number)[])[] = [];
	const rows = [{ id: 1 }, { id: 2 }];
	const v = render(
		<BaseTable
			rows={rows}
			rowKey="id"
			columns={columns}
			selection={{ selectedRowKeys: [99, 1], onChange: (keys) => seen.push(keys) }}
		/>,
	);
	fireEvent.click(v.getByLabelText('选择行 2').closest('.semi-checkbox')!);
	fireEvent.click(v.getByLabelText('选择行 1').closest('.semi-checkbox')!);
	fireEvent.click(v.container.querySelector('.semi-table-thead .semi-checkbox')!);
	assert.deepEqual(seen, [[99, 1, 2], [99], [99, 1, 2]]);
});
test('with every row on the page selected, the header toggle removes only those rows', () => {
	const seen: (readonly (string | number)[])[] = [];
	const v = render(
		<BaseTable
			rows={[{ id: 1 }, { id: 2 }]}
			rowKey="id"
			columns={columns}
			selection={{ selectedRowKeys: [1, 2, 'x'], onChange: (keys) => seen.push(keys) }}
		/>,
	);
	fireEvent.click(v.container.querySelector('.semi-table-thead .semi-checkbox')!);
	assert.deepEqual(seen, [['x']]);
});
test('tree expansion: uncontrolled defaults, explicit keys, and controlled keys that only change through the host', () => {
	type Node = { id: number; kids?: Node[] };
	const nodes: Node[] = [{ id: 1, kids: [{ id: 2, kids: [{ id: 3 }] }] }, { id: 4 }];
	const props = { nodes, rowKey: 'id' as const, childrenKey: 'kids' as const, columns };
	const cells = (v: ReturnType<typeof render>) => v.getAllByRole('gridcell').map((c) => c.textContent);
	const all = render(<DataTreeTable {...props} defaultExpandAll />);
	assert.deepEqual(cells(all).filter(Boolean), ['1', '2', '3', '4']);
	all.unmount();
	const some = render(<DataTreeTable {...props} defaultExpandedRowKeys={[1]} />);
	assert.deepEqual(cells(some).filter(Boolean), ['1', '2', '4']);
	some.unmount();
	const none = render(<DataTreeTable {...props} />);
	assert.deepEqual(cells(none).filter(Boolean), ['1', '4']);
	none.unmount();
	const seen: unknown[] = [];
	const host = render(
		<DataTreeTable
			{...props}
			expandedRowKeys={[]}
			onExpandedRowKeysChange={(keys, rows) => seen.push([keys, rows.map((r) => r.id)])}
		/>,
	);
	fireEvent.click(host.container.querySelector('[data-axc-tree-toggle]')!);
	assert.deepEqual(seen, [[[1], [1]]]);
	assert.deepEqual(cells(host).filter(Boolean), ['1', '4'], 'a controlled table waits for the host');
	host.rerender(<DataTreeTable {...props} expandedRowKeys={[1, 2]} />);
	assert.deepEqual(cells(host).filter(Boolean), ['1', '2', '3', '4']);
});
test('malformed tree nodes throw TypeErrors; expansion conflicts are typed', () => {
	type Node = { id: number; kids?: Node[] };
	const props = { nodes: [{ id: 1 }] as Node[], rowKey: 'id' as const, childrenKey: 'kids' as const, columns };
	const twins: Node[] = [{ id: 1 }, { id: 1 }];
	const nested: Node[] = [{ id: 1, kids: [{ id: 2, kids: [{ id: 1 }] }] }];
	// @ts-expect-error Default keys cannot be combined with defaultExpandAll.
	void (<DataTreeTable {...props} defaultExpandAll defaultExpandedRowKeys={[1]} />);
	// @ts-expect-error Controlled keys cannot be combined with default keys.
	void (<DataTreeTable {...props} expandedRowKeys={[]} defaultExpandedRowKeys={[]} />);
	throwsType(() => render(<DataTreeTable {...props} nodes={twins} />), /Duplicate rowKey at rows\[1\]: 1/);
	throwsType(() => render(<DataTreeTable {...props} nodes={nested} />), /Duplicate tree rowKey: 1/);
	// @ts-expect-error A children value that is not an array.
	const malformed = <DataTreeTable<Node> {...props} nodes={[{ id: 1, kids: 'x' }]} />;
	throwsType(() => render(malformed), /childrenKey must return an array or undefined at 1/);
});
test('virtualized tables take a numeric height and render only a window of a long list', () => {
	const rows = Array.from({ length: 2000 }, (_, id) => ({ id }));
	const v = render(<BaseTable rows={rows} rowKey="id" columns={columns} virtualized height={240} />);
	assert.ok(v.getAllByRole('gridcell').length < 200);
	// @ts-expect-error A virtualized body needs a pixel height or fillHeight.
	void (<BaseTable rows={rows} rowKey="id" columns={columns} virtualized />);
});
