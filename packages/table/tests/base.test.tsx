import assert from 'node:assert/strict';
import { createRef } from 'react';
import { afterEach, test } from 'node:test';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { BaseTable, DataTreeTable, DataCrudTable, DataAnalysisTable } from '../src/index.js';
afterEach(cleanup);
const props = { rows: [{ id: 1 }, { id: 2 }], rowKey: 'id' as const, columns: [{ key: 'id' }] };
const cell = (view: ReturnType<typeof render>, name: string) => view.getByRole('gridcell', { name });

test('external widths update the real colgroup without replacing the Semi table', () => {
	const view = render(
		<BaseTable
			{...props}
			columns={[
				{ key: 'id', width: 100, fixed: 'left' },
				{ key: 'name', width: 140 },
			]}
		/>,
	);
	const table = view.container.querySelector('table')!;
	view.rerender(
		<BaseTable
			{...props}
			columns={[
				{ key: 'id', width: 240, fixed: 'left' },
				{ key: 'name', width: 180 },
			]}
		/>,
	);
	assert.equal(view.container.querySelector('table'), table);
	assert.deepEqual(
		[...table.querySelectorAll('col')].map((col) => col.style.width),
		['240px', '180px'],
	);
});

test('an explicit height overrides fillHeight measurement in the real body viewport', () => {
	const view = render(<BaseTable {...props} fillHeight virtualized height={123} />);
	assert.equal(view.container.querySelector<HTMLElement>('.semi-table-body')?.style.height, '123px');
	view.rerender(<DataCrudTable {...props} fillHeight virtualized height={234} />);
	assert.equal(view.container.querySelector<HTMLElement>('.semi-table-body')?.style.height, '234px');
});

test('base tables forward refs, native frame attributes and non-core Semi props', () => {
	const ref = createRef<HTMLDivElement>();
	const v = render(
		<BaseTable
			{...props}
			ref={ref}
			id="records"
			aria-label="Records"
			data-owner="host"
			rowHeight={52}
			tableProps={{ id: 'semi-table', sticky: true }}
		/>,
	);
	assert.equal(ref.current, v.container.querySelector('.axc-table'));
	assert.equal(ref.current?.id, 'records');
	assert.equal(ref.current?.getAttribute('aria-label'), 'Records');
	assert.equal(ref.current?.dataset.owner, 'host');
	assert.equal(ref.current?.style.getPropertyValue('--axc-table-row-height'), '52px');
	assert.ok(v.container.querySelector('#semi-table'));
});
test('composed tables forward native frame props and refs', () => {
	const ref = createRef<HTMLDivElement>();
	const v = render(
		<DataCrudTable {...props} ref={ref} id="crud" aria-label="CRUD" tableProps={{ id: 'semi-table', sticky: true }} />,
	);
	assert.equal(ref.current?.id, 'crud');
	assert.equal(ref.current?.getAttribute('aria-label'), 'CRUD');
	assert.ok(v.container.querySelector('#semi-table'));
	v.rerender(
		<DataAnalysisTable
			{...props}
			ref={ref}
			id="analysis"
			fields={[]}
			config={{
				keyword: '',
				condition: null,
				sorters: [],
				columns: { visible: [], order: [], widths: {}, fixed: {} },
				density: 'compact',
				colorRules: [],
			}}
			onConfigChange={() => {}}
			tableProps={{ id: 'analysis-semi', tableLayout: 'fixed' }}
		/>,
	);
	assert.equal(ref.current?.id, 'analysis');
	assert.ok(v.container.querySelector('#analysis-semi'));
	v.rerender(
		<DataTreeTable
			nodes={props.rows}
			rowKey="id"
			columns={props.columns}
			childrenKey={() => undefined}
			ref={ref}
			id="tree"
		/>,
	);
	assert.equal(ref.current?.id, 'tree');
});
test('every table puts the host class and style on its ref root, and composed titles accept nodes', () => {
	const config = {
		keyword: '',
		condition: null,
		sorters: [],
		columns: { visible: ['id'], order: ['id'], widths: {}, fixed: {} },
		density: 'compact' as const,
		colorRules: [],
	};
	const host = { className: 'host-frame', style: { borderRadius: 2 } };
	const cases = [
		<BaseTable key="flat" {...props} {...host} />,
		<DataCrudTable key="crud" {...props} {...host} title={<strong>CRUD title</strong>} />,
		<DataAnalysisTable
			key="analysis"
			{...props}
			{...host}
			title={<strong>Analysis title</strong>}
			fields={[]}
			config={config}
			onConfigChange={() => {}}
		/>,
		<DataTreeTable
			key="tree"
			nodes={props.rows}
			rowKey="id"
			columns={props.columns}
			childrenKey={() => undefined}
			{...host}
		/>,
	];
	for (const element of cases) {
		const ref = createRef<HTMLDivElement>();
		const view = render(<element.type {...element.props} ref={ref} />);
		assert.ok(ref.current?.classList.contains('host-frame'), String(element.key));
		assert.equal(ref.current?.style.borderRadius, '2px', String(element.key));
		assert.equal(view.container.querySelectorAll('.host-frame').length, 1, String(element.key));
		view.unmount();
	}
	render(<DataCrudTable {...props} title={<strong>CRUD title</strong>} />);
	assert.equal(screen.getByText('CRUD title').tagName, 'STRONG');
});
test('compact density is the default and maps to the small Semi table', () => {
	const view = render(<BaseTable {...props} />);
	const root = view.container.querySelector<HTMLElement>('.axc-table')!;
	assert.equal(root.dataset.density, 'compact');
	assert.ok(root.querySelector('.semi-table-small'));
	view.rerender(<BaseTable {...props} density="normal" />);
	assert.equal(root.querySelector('.semi-table-small'), null);
	assert.ok(cell(view, '2'));
});
test('table defaults keep header and selection presentation on Semi public cells', () => {
	const view = render(
		<BaseTable
			{...props}
			columns={[{ key: 'id', title: 'latest observation time' }]}
			selection={{ selectedRowKeys: [] }}
		/>,
	);
	const root = view.container.querySelector<HTMLElement>('.axc-table')!;
	assert.ok(root.querySelector('.semi-table-bordered'));
	assert.ok(root.querySelector('.axc-table-header-row'));
	assert.ok(
		view.getByRole('columnheader', { name: 'latest observation time' }).classList.contains('axc-table-header-cell'),
	);
	const selectionHeader = view.container.querySelector('.semi-table-thead .semi-table-column-selection')!;
	assert.ok(selectionHeader.querySelector('.axc-table-selection-control'));
	assert.equal(selectionHeader.querySelector('.axc-table-selection-cell'), null);
	assert.equal(
		view.getByRole('columnheader', { name: 'latest observation time' }).querySelector('.axc-table-header-title')
			?.textContent,
		'latest observation time',
	);
	assert.ok(view.container.querySelector('.axc-table-selection-cell'));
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
		fireEvent.click(screen.getByRole('button', { name: '确定' }));
	});
	assert.equal(caught, failure);
});
test('configuration errors identify conflicting or invalid options', () => {
	const throws = (fn: () => unknown, key: RegExp) => assert.throws(fn, { name: 'TypeError', message: key });
	throws(() => render(<BaseTable {...props} columns={[{ key: 'id', fixed: 'left' }]} />), /width/);
	throws(() => render(<BaseTable {...props} columns={[{ key: '__actions' }]} />), /column key/);
	// @ts-expect-error Unknown density.
	void (<BaseTable {...props} density="other" />);
	// @ts-expect-error Controlled and uncontrolled selection are exclusive.
	void (<BaseTable {...props} selection={{ selectedRowKeys: [], defaultSelectedRowKeys: [] }} />);
	// @ts-expect-error Unknown drop position.
	void (<BaseTable {...props} rowDragDrop={{ allowedPositions: ['top'], onDrop: () => {} }} />);
	// @ts-expect-error A virtualized body needs a pixel height or fillHeight.
	void (<BaseTable {...props} virtualized height="50vh" />);
	// @ts-expect-error An icon-only action needs an icon.
	void (<BaseTable {...props} actions={[{ key: 'x', label: 'X', iconOnly: true, onClick: () => {} }]} />);
});
test('row presentation callbacks receive the original row and display index', () => {
	const classes: unknown[] = [],
		styles: unknown[] = [];
	const v = render(
		<BaseTable
			rows={[{ id: 5 }, { id: 8 }]}
			rowKey="id"
			columns={props.columns}
			rowClassName={({ row, rowIndex, selected }) => {
				classes.push([row.id, rowIndex, selected]);
				return row.id === 8 ? 'featured' : undefined;
			}}
			rowStyle={({ row, rowIndex, selected }) => {
				styles.push([row.id, rowIndex, selected]);
				return { opacity: row.id === 5 ? 0.5 : 1 };
			}}
		/>,
	);
	const rows = v.container.querySelectorAll('tr[data-axc-row]');
	assert.deepEqual(classes.slice(0, 2), [
		[5, 0, false],
		[8, 1, false],
	]);
	assert.deepEqual(styles.slice(0, 2), [
		[5, 0, false],
		[8, 1, false],
	]);
	assert.equal(rows[0].classList.contains('featured'), false);
	assert.equal(rows[1].classList.contains('featured'), true);
	assert.equal((rows[0] as HTMLElement).style.opacity, '0.5');
	assert.equal((rows[1] as HTMLElement).style.opacity, '1');
});

test('shift-click selects a range and skips rows disabled by canSelect', () => {
	const seen: (readonly (string | number)[])[] = [];
	const v = render(
		<BaseTable
			rows={[{ id: 1 }, { id: 2 }, { id: 3 }, { id: 4 }]}
			rowKey="id"
			columns={props.columns}
			selection={{
				rangeSelection: true,
				canSelect: (row) => row.id !== 3,
				onChange: (keys) => seen.push(keys),
			}}
		/>,
	);
	const checkbox = (id: number) => v.getByLabelText('选择行 ' + id);
	fireEvent.click(checkbox(1));
	fireEvent.click(checkbox(4), { shiftKey: true });
	assert.deepEqual(seen, [[1], [1, 2, 4]]);
});

test('column wrapping, tooltips, classes and action themes use the shared Semi presentation', async () => {
	const v = render(
		<BaseTable
			rows={[{ id: 1 }]}
			rowKey="id"
			columns={[
				{
					key: 'id',
					wrap: true,
					tooltip: ({ value }) => 'tip ' + String(value),
					className: (row) => 'row-' + row.id,
					headerClassName: 'custom-head',
				},
			]}
			onActionError={() => {}}
			actions={[{ key: 'open', label: 'Open', theme: 'outline', onClick: () => {} }]}
		/>,
	);
	assert.ok(v.getByRole('columnheader', { name: 'id' }).classList.contains('custom-head'));
	assert.ok(v.getByRole('gridcell', { name: '1' }).classList.contains('row-1'));
	assert.ok(v.container.querySelector('.axc-table-wrap'));
	assert.ok(v.getByRole('button', { name: 'Open' }).classList.contains('semi-button-outline'));
	fireEvent.mouseEnter(v.getByText('1'));
	assert.ok(await screen.findByText('tip 1'));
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
test('groups render non-data headers and keep contiguous data-row indexes', () => {
	const indexes: number[] = [];
	const v = render(
		<BaseTable
			groups={[
				{ key: 'a', title: 'Group A', className: 'first-group', rows: [{ id: 1 }, { id: 2 }] },
				{ key: 'b', title: 'Group B', rows: [{ id: 3 }] },
			]}
			rowKey="id"
			columns={[{ key: 'id' }]}
			selection={{}}
			rowClassName={({ rowIndex }) => {
				indexes.push(rowIndex);
				return undefined;
			}}
		/>,
	);
	assert.ok(v.getByText('Group A'));
	assert.ok(v.getByText('Group B'));
	assert.deepEqual(v.container.querySelectorAll('tr[data-axc-row]').length, 3);
	assert.deepEqual(indexes.slice(0, 3), [0, 1, 2]);
	assert.ok(v.container.querySelector('.first-group'));
	assert.equal(v.getAllByLabelText(/选择行/).length, 3);
});

test('group configuration rejects duplicate group keys and virtualization; row sources are typed', () => {
	const columns = [{ key: 'id' }];
	// @ts-expect-error A table needs one row source.
	void (<BaseTable<{ id: number }> rowKey="id" columns={columns} />);
	// @ts-expect-error Row sources are exclusive.
	void (<BaseTable<{ id: number }> rowKey="id" columns={columns} rows={[]} groups={[]} />);
	assert.throws(
		() =>
			render(
				<BaseTable<{ id: number }>
					rowKey="id"
					columns={columns}
					groups={[
						{ key: 'x', title: 'X', rows: [] },
						{ key: 'x', title: 'Y', rows: [] },
					]}
				/>,
			),
		/Duplicate table group key/,
	);
	// @ts-expect-error Grouped rows are never virtualized.
	void (<BaseTable<{ id: number }> rowKey="id" columns={columns} groups={[]} virtualized height={100} />);
});

test('empty and loading states use Semi', () => {
	const v = render(<BaseTable rows={[] as { id: number }[]} rowKey="id" columns={[{ key: 'id' }]} empty="没有记录" />);
	assert.ok(v.getByText('没有记录'));
	v.rerender(<BaseTable rows={[] as { id: number }[]} rowKey="id" columns={[{ key: 'id' }]} loading />);
	assert.ok(v.container.querySelector('.semi-spin'));
});
test('fillHeight supplies the scroll viewport for virtualized tables without a numeric height', () => {
	const v = render(<BaseTable {...props} fillHeight virtualized />);
	const root = v.container.querySelector<HTMLElement>('.axc-table-fill')!;
	assert.ok(root);
	assert.equal(root.style.display, 'flex');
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
test('the single column render contract receives values and owns all presentation', () => {
	const row = { id: 0, text: 'caption', active: 1, payload: { seq: 2 } };
	const contexts: unknown[] = [];
	const v = render(
		<BaseTable
			rowKey="id"
			rows={[row, { ...row, id: 1, text: null }]}
			columns={[
				{ key: 'text' },
				{
					key: 'alias',
					dataIndex: 'active',
					render: (cell) => {
						contexts.push([cell.value, cell.row, cell.rowIndex, cell.column.key]);
						return 'active ' + String(cell.value);
					},
				},
				{ key: 'payload', render: ({ value }) => JSON.stringify(value) },
				{ key: 'empty', render: ({ value }) => (value == null ? 'missing' : String(value)) },
			]}
		/>,
	);
	for (const text of ['caption', 'active 1', '{"seq":2}', 'missing'])
		assert.ok(v.getAllByRole('gridcell', { name: text }).length);
	assert.deepEqual(contexts[0], [1, row, 0, 'alias']);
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
	fireEvent.click(v.container.querySelector('[data-axc-tree-toggle]')!);
	assert.ok(v.getByText('leaf'));
	assert.equal((v.getByLabelText('选择行 leaf') as HTMLInputElement).checked, true);
	fireEvent.click(v.container.querySelector('[data-axc-tree-toggle]')!);
	assert.equal(v.queryByText('leaf'), null);
	assert.deepEqual(expanded, [['root'], []]);
});
test('tree range selection follows visible preorder and never selects collapsed descendants', () => {
	type Node = { id: number; children?: Node[] };
	const seen: (readonly (string | number)[])[] = [];
	const v = render(
		<DataTreeTable<Node>
			nodes={[{ id: 1, children: [{ id: 2 }, { id: 3 }] }, { id: 4 }]}
			rowKey="id"
			childrenKey="children"
			columns={[{ key: 'id' }]}
			defaultExpandAll
			selection={{ rangeSelection: true, onChange: (keys) => seen.push(keys) }}
		/>,
	);
	const checkbox = (id: number) => v.getByLabelText('选择行 ' + id);
	fireEvent.click(checkbox(1));
	fireEvent.click(checkbox(3), { shiftKey: true });
	assert.deepEqual(seen, [[1], [1, 2, 3]]);
});

test('tree expansion can live in a named column and cell contexts expose the original node', () => {
	type Node = { id: string; name: string; children?: Node[] };
	const contexts: unknown[] = [];
	const v = render(
		<DataTreeTable<Node>
			nodes={[{ id: 'root', name: 'Root', children: [{ id: 'leaf', name: 'Leaf' }] }]}
			rowKey="id"
			childrenKey="children"
			columns={[
				{ key: 'id' },
				{
					key: 'name',
					render: (cell) => {
						contexts.push([cell.row, cell.column.key, cell.rowIndex, cell.depth]);
						return String(cell.value ?? '');
					},
				},
			]}
			expandColumnKey="name"
			childCount
		/>,
	);
	assert.equal(v.getAllByRole('gridcell')[0].querySelector('[data-axc-tree-toggle]'), null);
	assert.equal(v.getAllByRole('button', { name: '展开行 root' }).length, 1);
	assert.ok(v.getByText('Root (1)'));
	fireEvent.click(v.getByRole('button', { name: '展开行 root' }));
	assert.ok(v.getByText('Leaf'));
	assert.deepEqual(contexts[0], [{ id: 'root', name: 'Root', children: [{ id: 'leaf', name: 'Leaf' }] }, 'name', 0, 0]);
});

test('defaultExpandAll follows asynchronously replaced tree data', () => {
	type Node = { id: number; children?: Node[] };
	const props = {
		rowKey: 'id' as const,
		childrenKey: 'children' as const,
		columns: [{ key: 'id' }],
		defaultExpandAll: true as const,
	};
	const v = render(<DataTreeTable<Node> {...props} nodes={[]} />);
	v.rerender(<DataTreeTable<Node> {...props} nodes={[{ id: 1, children: [{ id: 2 }] }]} />);
	assert.ok(v.getByText('2'));
});

test('tree header selection keeps hidden keys and selects only visible rows', () => {
	type Node = { id: number; children?: Node[] };
	const seen: (readonly (string | number)[])[] = [];
	const v = render(
		<DataTreeTable<Node>
			nodes={[{ id: 1, children: [{ id: 2 }, { id: 3 }] }]}
			rowKey="id"
			childrenKey="children"
			columns={[{ key: 'id' }]}
			selection={{ defaultSelectedRowKeys: [2], onChange: (keys) => seen.push(keys) }}
		/>,
	);
	fireEvent.click(v.container.querySelector('.semi-table-thead .semi-checkbox')!);
	assert.deepEqual(seen, [[2, 1]]);
});

test('omitting selection and rowDragDrop removes their controls', () => {
	const v = render(<BaseTable {...props} />);
	assert.equal(v.queryByLabelText('选择行 1'), null);
	assert.equal(v.queryByRole('button', { name: /移动行/ }), null);
});

test('tree rejects malformed children and duplicate descendant keys; expansion modes are typed', () => {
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
	// @ts-expect-error Controlled and default expansion are exclusive.
	void (<DataTreeTable {...props} expandedRowKeys={[]} defaultExpandAll />);
});
test('replacing the rows re-renders without reading positions of rows that left', () => {
	const columns = [{ key: 'id' }];
	const v = render(<BaseTable rowKey="id" rows={[{ id: 1 }, { id: 2 }]} columns={columns} />);
	v.rerender(<BaseTable rowKey="id" rows={[{ id: 3 }]} columns={columns} />);
	assert.ok(v.getByRole('gridcell', { name: '3' }));
	assert.equal(v.queryByRole('gridcell', { name: '1' }), null);
});
