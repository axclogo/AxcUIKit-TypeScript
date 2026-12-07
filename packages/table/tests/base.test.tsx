import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { BaseTable, DataTable, DataTreeTable } from '../src/index.js';
afterEach(cleanup);
const props = { rows: [{ id: 1 }, { id: 2 }], rowKey: 'id' as const, columns: [{ key: 'id' }] };
const cell = (view: ReturnType<typeof render>, name: string) => view.getByRole('gridcell', { name });
test('compact density is the default and maps to the small Semi table', () => {
	const view = render(<BaseTable {...props} />);
	const root = view.container.querySelector<HTMLElement>('.axc-table')!;
	assert.equal(root.dataset.density, 'compact');
	assert.ok(root.querySelector('.semi-table-small'));
	view.rerender(<BaseTable {...props} density="normal" />);
	assert.equal(root.querySelector('.semi-table-small'), null);
	assert.ok(cell(view, '2'));
});
test('header selection preserves other pages and skips disabled rows', () => {
	let keys: readonly (string | number)[] = [];
	const view = render(
		<BaseTable
			{...props}
			selection={{
				selectedRowKeys: ['hidden'],
				canSelect: (r) => r.id === 1,
				onChange: (value) => {
					keys = value;
				},
			}}
		/>,
	);
	const boxes = view.container.querySelectorAll<HTMLElement>('.semi-table-thead .semi-checkbox');
	fireEvent.click(boxes[0]);
	assert.deepEqual(keys, ['hidden', 1]);
	const second = view.getByLabelText('选择行 2');
	assert.ok(second.closest('.semi-checkbox-disabled'));
});
test('uncontrolled row selection toggles one row', () => {
	const seen: unknown[] = [];
	const view = render(<BaseTable {...props} selection={{ onChange: (keys, rows) => seen.push([keys, rows]) }} />);
	fireEvent.click(view.getByLabelText('选择行 2').closest('.semi-checkbox')!);
	fireEvent.click(view.getByLabelText('选择行 2').closest('.semi-checkbox')!);
	assert.deepEqual(seen, [
		[[2], [{ id: 2 }]],
		[[], []],
	]);
});
test('a confirmed action runs once and its rejection reaches onActionError', async () => {
	const failure = Error('failed');
	let caught: unknown;
	const view = render(
		<BaseTable
			{...props}
			onActionError={(e) => {
				caught = e;
			}}
			actions={[
				{ key: 'run', label: '运行', confirm: '继续？', onClick: () => Promise.reject(failure) },
				{ key: 'hide', label: '隐藏', visible: (row) => row.id === 2, onClick: () => {} },
			]}
		/>,
	);
	assert.equal(view.getAllByRole('button', { name: '隐藏' }).length, 1);
	fireEvent.click(view.getAllByRole('button', { name: '运行' })[0]);
	assert.ok(await screen.findByText('继续？'));
	await act(async () => {
		fireEvent.click(screen.getByRole('button', { name: /^(confirm|确定)$/ }));
	});
	assert.equal(caught, failure);
});
test('configuration errors identify conflicting or invalid options', () => {
	const throws = (fn: () => unknown, key: RegExp) => assert.throws(fn, { name: 'TypeError', message: key });
	throws(() => render(<BaseTable {...props} columns={[{ key: 'id', fixed: 'left' }]} />), /width/);
	throws(() => render(<BaseTable {...props} columns={[{ key: '__actions' }]} />), /column key/);
	// @ts-expect-error Unknown density from an untyped consumer.
	throws(() => render(<BaseTable {...props} density="other" />), /density/);
	throws(
		// @ts-expect-error Controlled and uncontrolled selection are exclusive.
		() => render(<BaseTable {...props} selection={{ selectedRowKeys: [], defaultSelectedRowKeys: [] }} />),
		/selectedRowKeys/,
	);
	throws(
		// @ts-expect-error Invalid position from an untyped consumer.
		() => render(<BaseTable {...props} rowDragDrop={{ allowedPositions: ['top'], onDrop: () => {} }} />),
		/allowedPositions/,
	);
	throws(() => render(<BaseTable {...props} selection={{ columnWidth: -4 }} />), /columnWidth/);
	throws(() => render(<BaseTable {...props} virtualized height="50vh" />), /virtualized/);
	throws(
		() => render(<BaseTable {...props} actions={[{ key: 'go', label: 'Go', onClick: () => {} }]} />),
		/onActionError/,
	);
	throws(
		() =>
			render(
				<BaseTable
					{...props}
					onActionError={() => {}}
					actions={[{ key: 'x', label: 'X', iconOnly: true, onClick: () => {} }]}
				/>,
			),
		/iconOnly action requires icon: x/,
	);
});
test('row clicks come only from non-interactive cells', () => {
	const seen: number[] = [];
	const v = render(
		<BaseTable
			rowKey="id"
			rows={[{ id: 8 }, { id: 5 }]}
			columns={[{ key: 'id' }, { key: 'link', render: () => <a href="#test">链接</a> }]}
			onRowClick={(_, i) => seen.push(i)}
		/>,
	);
	fireEvent.click(cell(v, '5'));
	fireEvent.click(v.getAllByRole('link')[0]);
	assert.deepEqual(seen, [1]);
});
test('empty and loading states use Semi', () => {
	const v = render(<BaseTable rows={[] as { id: number }[]} rowKey="id" columns={[{ key: 'id' }]} empty="没有记录" />);
	assert.ok(v.getByText('没有记录'));
	v.rerender(<BaseTable rows={[] as { id: number }[]} rowKey="id" columns={[{ key: 'id' }]} loading />);
	assert.ok(v.container.querySelector('.semi-spin'));
});
test('pinned and virtualized tables render through Semi', () => {
	const rows = Array.from({ length: 500 }, (_, id) => ({ id }));
	const v = render(
		<BaseTable
			rows={rows}
			rowKey="id"
			height={200}
			virtualized
			columns={[{ key: 'id', width: 80, fixed: 'left' }]}
			actionColumnFixed={false}
			onActionError={() => {}}
			actions={[{ key: 'a', label: <b>粗体</b>, icon: <i>i</i>, iconOnly: true, onClick: () => {} }]}
		/>,
	);
	assert.ok(v.container.querySelector('.semi-table-cell-fixed-left'));
	assert.ok(v.container.querySelectorAll('.semi-table-row').length < rows.length);
});
test('field renderers preserve typed values and delegate dates and custom types to the host', () => {
	const row = { id: 0, text: 'caption', qty: 12, flag: false, payload: { seq: 2 }, date: 'D', time: 'T', active: 1 };
	const v = render(
		<DataTable
			types={{ status: (v) => 'status ' + v }}
			formatters={{ date: (v) => 'date ' + v, datetime: (v) => 'time ' + v }}
			rowKey="id"
			rows={[row, { ...row, id: 1, text: null }]}
			columns={[
				{ key: 'text', type: 'text' },
				{ key: 'qty', type: 'number' },
				{ key: 'flag', type: 'boolean' },
				{ key: 'payload', type: 'json' },
				{ key: 'date', type: 'date' },
				{ key: 'time', type: 'datetime' },
				{ key: 'active', type: 'status' },
				{ key: 'alias', dataIndex: 'active', type: 'status', formatter: (v) => 'override ' + v },
				{ key: 'own', render: () => 'cell', formatter: () => 'formatted' },
			]}
		/>,
	);
	assert.ok(v.getAllByText('否').length);
	for (const text of ['caption', '12', '{"seq":2}', 'date D', 'time T', 'status 1', 'override 1', 'cell'])
		assert.ok(v.getAllByRole('gridcell', { name: text }).length);
	for (const type of ['date', 'datetime', 'status'])
		assert.throws(() => render(<DataTable rows={[]} rowKey={() => 1} columns={[{ key: 'v', type }]} />), {
			name: 'TypeError',
			message: new RegExp(type),
		});
	for (const [type, value] of [
		['boolean', 1],
		['number', 'x'],
	] as const)
		assert.throws(() => render(<DataTable rows={[{ id: 1, v: value }]} rowKey="id" columns={[{ key: 'v', type }]} />), {
			name: 'TypeError',
			message: new RegExp(type),
		});
});
test('tree expansion, row selection and child counts', () => {
	interface Row {
		id: string;
		children?: Row[];
	}
	const rows: Row[] = [{ id: 'root', children: [{ id: 'leaf' }] }];
	const expanded: unknown[] = [];
	const v = render(
		<DataTreeTable
			nodes={rows}
			rowKey="id"
			columns={[{ key: 'id' }]}
			childrenKey="children"
			childCount
			selection={{ defaultSelectedRowKeys: ['leaf'] }}
			onExpandedRowKeysChange={(keys) => expanded.push(keys)}
		/>,
	);
	assert.equal(v.queryByText('leaf'), null);
	assert.ok(v.getByText('root (1)'));
	fireEvent.click(v.container.querySelector('.semi-table-expand-icon')!);
	assert.ok(v.getByText('leaf'));
	assert.equal((v.getByLabelText('选择行 leaf') as HTMLInputElement).checked, true);
	fireEvent.click(v.container.querySelector('.semi-table-expand-icon')!);
	assert.equal(v.queryByText('leaf'), null);
	assert.deepEqual(expanded, [['root'], []]);
});
test('tree rejects malformed children, duplicate descendant keys and conflicting expansion modes', () => {
	const props = {
		nodes: [{ id: 1, children: [] }],
		rowKey: 'id' as const,
		childrenKey: 'children' as const,
		columns: [{ key: 'id' }],
	};
	assert.throws(() => render(<DataTreeTable {...props} nodes={[{ id: 1, children: null }]} />), {
		name: 'TypeError',
		message: /childrenKey/,
	});
	assert.throws(() => render(<DataTreeTable {...props} nodes={[{ id: 1, children: [{ id: 1 }] }]} />), {
		name: 'TypeError',
		message: /rowKey/,
	});
	// @ts-expect-error Untyped consumers can submit conflicting expansion sources.
	assert.throws(() => render(<DataTreeTable {...props} expandedRowKeys={[]} defaultExpandAll />), {
		name: 'TypeError',
		message: /expansion/,
	});
});
test('replacing the rows re-renders without reading positions of rows that left', () => {
	const columns = [{ key: 'id' }];
	const v = render(<BaseTable rowKey="id" rows={[{ id: 1 }, { id: 2 }]} columns={columns} />);
	v.rerender(<BaseTable rowKey="id" rows={[{ id: 3 }]} columns={columns} />);
	assert.ok(v.getByRole('gridcell', { name: '3' }));
	assert.equal(v.queryByRole('gridcell', { name: '1' }), null);
});
