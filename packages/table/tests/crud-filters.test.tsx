import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { DataCrudTable } from '../src/index.js';
import type { CrudFilter, TableDrop } from '../src/index.js';
afterEach(cleanup);
const base = { rowKey: 'id' as const, rows: [{ id: 1 }, { id: 2 }, { id: 3 }], columns: [{ key: 'id' }] };
/** Controlled host that records every filter value change. */
function Host({
	filters,
	initial = {},
	seen,
	keepEmpty = false,
}: {
	filters: readonly CrudFilter[];
	initial?: Record<string, unknown>;
	seen: Record<string, unknown>[];
	keepEmpty?: boolean;
}) {
	const [values, setValues] = useState(initial);
	return (
		<DataCrudTable
			{...base}
			filters={filters}
			filterValues={values}
			keepEmptyFilterValues={keepEmpty}
			onFilterValuesChange={(next) => {
				seen.push(next);
				setValues(next);
			}}
		/>
	);
}
async function choose(combobox: HTMLElement, option: RegExp) {
	fireEvent.click(combobox);
	await act(async () => {
		fireEvent.click(await screen.findByRole('option', { name: option }));
	});
}
async function clearSelect(container: HTMLElement) {
	await act(async () => {
		fireEvent.mouseEnter(container.querySelector('[role="combobox"]')!);
	});
	await act(async () => {
		fireEvent.click(container.querySelector('.semi-select-clear')!);
	});
}
test('a single select keeps non-string option values and clears back to no value', async () => {
	const seen: Record<string, unknown>[] = [];
	const v = render(
		<Host
			seen={seen}
			filters={[
				{
					type: 'select',
					key: 'flag',
					label: '开关',
					options: [
						{ label: '开', value: true },
						{ label: '关', value: false },
					],
				},
			]}
		/>,
	);
	await choose(v.getByRole('combobox'), /关/);
	await choose(v.getByRole('combobox'), /开/);
	assert.deepEqual(seen, [{ flag: false }, { flag: true }]);
	await clearSelect(v.container);
	assert.deepEqual(seen.at(-1), {});
});
test('a multi select collects values in order and drops the key when emptied', async () => {
	const seen: Record<string, unknown>[] = [];
	const v = render(
		<Host
			seen={seen}
			initial={{ tags: ['b'] }}
			filters={[
				{
					type: 'multiSelect',
					key: 'tags',
					label: '标签',
					options: [
						{ label: '甲', value: 'a' },
						{ label: '乙', value: 'b' },
						{ label: '丙', value: 'c', disabled: true },
					],
				},
			]}
		/>,
	);
	await choose(v.getByRole('combobox'), /甲/);
	assert.deepEqual(seen.at(-1), { tags: ['b', 'a'] });
	await clearSelect(v.container);
	assert.deepEqual(seen.at(-1), {});
});
test('the boolean filter offers 全部, 是 and 否 and removes the key for 全部', async () => {
	const seen: Record<string, unknown>[] = [];
	const v = render(<Host seen={seen} filters={[{ type: 'boolean', key: 'on', label: '启用' }]} />);
	assert.ok(v.getByText('全部'));
	await choose(v.getByRole('combobox'), /是/);
	await choose(v.getByRole('combobox'), /否/);
	await choose(v.getByRole('combobox'), /全部/);
	assert.deepEqual(seen, [{ on: true }, { on: false }, {}]);
});
test('number range writes either bound, keeps the other and drops the key when both are empty', () => {
	const seen: Record<string, unknown>[] = [];
	const v = render(<Host seen={seen} filters={[{ type: 'numberRange', key: 'age', label: '年龄' }]} />);
	const min = v.getByRole('spinbutton', { name: '年龄 最小值' });
	const max = v.getByRole('spinbutton', { name: '年龄 最大值' });
	fireEvent.change(min, { target: { value: '3' } });
	fireEvent.change(max, { target: { value: '9' } });
	fireEvent.change(min, { target: { value: '' } });
	fireEvent.change(max, { target: { value: '' } });
	assert.deepEqual(seen, [{ age: [3, undefined] }, { age: [3, 9] }, { age: [undefined, 9] }, {}]);
});
test('a number filter drops the key when its input is cleared', () => {
	const seen: Record<string, unknown>[] = [];
	const v = render(<Host seen={seen} initial={{ n: 4 }} filters={[{ type: 'number', key: 'n', label: '数量' }]} />);
	fireEvent.change(v.getByRole('spinbutton'), { target: { value: '' } });
	assert.deepEqual(seen, [{}]);
});
test('a date range filter reports start and end strings and clears to no value', async () => {
	const seen: Record<string, unknown>[] = [];
	const v = render(<Host seen={seen} filters={[{ type: 'dateRange', key: 'when', label: '日期' }]} />);
	const [start, end] = v.container.querySelectorAll('input');
	await act(async () => {
		fireEvent.change(start, { target: { value: '2024-02-01' } });
		fireEvent.change(end, { target: { value: '2024-02-03' } });
	});
	assert.deepEqual(seen.at(-1), { when: ['2024-02-01', '2024-02-03'] });
	await act(async () => {
		fireEvent.mouseDown(v.container.querySelector('.semi-datepicker-range-input-clearbtn')!);
	});
	assert.deepEqual(seen.at(-1), {});
});
test('enabled filters default to numeric values and can keep an explicit undefined', async () => {
	const seen: Record<string, unknown>[] = [];
	const v = render(
		<Host
			seen={seen}
			keepEmpty
			filters={[{ type: 'enabled', key: 'enabled', label: '启用' }]}
			initial={{ enabled: 1 }}
		/>,
	);
	const select = v.container.querySelector<HTMLElement>('[role="combobox"]')!;
	assert.equal(select.textContent, '是');
	await choose(select, /否/);
	assert.deepEqual(seen.at(-1), { enabled: 0 });
	await choose(select, /全部/);
	assert.deepEqual(seen.at(-1), { enabled: undefined });
	v.unmount();
	const custom: Record<string, unknown>[] = [];
	const c = render(
		<Host
			seen={custom}
			filters={[{ type: 'enabled', key: 'enabled', label: '启用', trueValue: 'yes', falseValue: 'no' }]}
			initial={{ enabled: 'no' }}
		/>,
	);
	await choose(c.container.querySelector<HTMLElement>('[role="combobox"]')!, /是/);
	assert.deepEqual(custom.at(-1), { enabled: 'yes' });
});

test('a single date filter reports its date string', async () => {
	const seen: Record<string, unknown>[] = [];
	const v = render(<Host seen={seen} filters={[{ type: 'date', key: 'when', label: '日期' }]} />);
	await act(async () => {
		fireEvent.change(v.container.querySelector('input')!, { target: { value: '2024-02-01' } });
	});
	assert.deepEqual(seen.at(-1), { when: '2024-02-01' });
});

test('keepEmptyFilterValues retains cleared keys for host-owned request models', () => {
	const seen: Record<string, unknown>[] = [];
	const v = render(
		<Host seen={seen} keepEmpty filters={[{ type: 'text', key: 'name', label: '名称' }]} initial={{ name: 'x' }} />,
	);
	fireEvent.change(v.getByRole('textbox', { name: '名称' }), { target: { value: '' } });
	assert.deepEqual(seen.at(-1), { name: undefined });
});

test('a custom filter writes through its change callback, and undefined removes the value', () => {
	const seen: Record<string, unknown>[] = [];
	const v = render(
		<Host
			seen={seen}
			filters={[
				{
					type: 'custom',
					key: 'mine',
					label: '自定义',
					width: 80,
					render: (value, change) => (
						<>
							<button onClick={() => change('x')}>set:{String(value)}</button>
							<button onClick={() => change(undefined)}>unset</button>
						</>
					),
				},
			]}
		/>,
	);
	fireEvent.click(v.getByRole('button', { name: 'set:undefined' }));
	assert.ok(v.getByRole('button', { name: 'set:x' }));
	fireEvent.click(v.getByRole('button', { name: 'unset' }));
	assert.deepEqual(seen, [{ mine: 'x' }, {}]);
});
test('keyword input reports edits and searches on Enter, and the search button needs onSearch', () => {
	const keys: string[] = [];
	const searches: unknown[] = [];
	const v = render(
		<DataCrudTable
			{...base}
			keyword=" a "
			searchPlaceholder="找一找"
			onKeywordChange={(k) => keys.push(k)}
			onSearch={(k, f) => searches.push([k, f])}
		/>,
	);
	const input = v.getByPlaceholderText('找一找');
	fireEvent.change(input, { target: { value: 'ab' } });
	fireEvent.keyDown(input, { key: 'Enter', charCode: 13, keyCode: 13, which: 13 });
	assert.deepEqual(keys, ['ab']);
	assert.deepEqual(searches, [['a', {}]]);
	v.rerender(<DataCrudTable {...base} />);
	assert.equal(v.queryByRole('button', { name: /搜索/ }), null);
	assert.equal(v.queryByRole('button', { name: /重置/ }), null);
	assert.equal(v.queryByRole('textbox'), null);
});
test('reset appears with only onResetFilters and works without the other handlers', () => {
	let resets = 0;
	const v = render(<DataCrudTable {...base} onResetFilters={() => resets++} />);
	fireEvent.click(v.getByRole('button', { name: /重置/ }));
	assert.equal(resets, 1);
});
test('toolbar slots, refresh and primary actions render, and refresh without a promise stays enabled', () => {
	let refreshes = 0;
	const v = render(
		<DataCrudTable
			{...base}
			toolbarStart={<button>新建</button>}
			toolbarEnd={<span>右侧</span>}
			onRefresh={() => void refreshes++}
		/>,
	);
	assert.ok(v.getByRole('button', { name: '新建' }));
	assert.ok(v.getByText('右侧'));
	const refresh = v.getByRole('button', { name: /刷新/ });
	fireEvent.click(refresh);
	fireEvent.click(refresh);
	assert.equal(refreshes, 2);
	v.rerender(<DataCrudTable {...base} onRefresh={() => {}} loading />);
	assert.equal(v.getByRole('button', { name: /刷新/ }).hasAttribute('disabled'), true);
});
test('header, notice, toolbar and pagination labels compose without changing table behavior', () => {
	const v = render(
		<DataCrudTable
			{...base}
			title="任务"
			summary="三个"
			toolbarStart={<span>左侧</span>}
			notice={<span>提示</span>}
			keyword=""
			onSearch={() => {}}
			searchText="查询"
			pagination={{ currentPage: 1, pageSize: 10, total: 3, totalLabel: <b>当前共 3 条</b> }}
		/>,
	);
	assert.ok(v.getByText('任务'));
	assert.ok(v.getByText('三个'));
	assert.ok(v.getByText('左侧'));
	assert.ok(v.getByText('提示'));
	assert.ok(v.getByRole('button', { name: /查询/ }));
	assert.ok(v.getByText('当前共 3 条'));
});

test('pagination renders the total as zero when it is absent', () => {
	const v = render(<DataCrudTable {...base} pagination={{ currentPage: 1, pageSize: 10 }} />);
	assert.ok(v.getByText('共 0 条'));
});
function drop(handle: HTMLElement, target: HTMLElement, y: number) {
	const pointer = { pointerId: 1, clientX: 10, clientY: y };
	handle.setPointerCapture = () => {};
	target.getBoundingClientRect = () => new DOMRect(0, 0, 100, 90);
	const descriptor = Object.getOwnPropertyDescriptor(document, 'elementFromPoint');
	Object.defineProperty(document, 'elementFromPoint', { configurable: true, value: () => target });
	try {
		fireEvent.pointerDown(handle, pointer);
		fireEvent.pointerMove(handle, pointer);
		fireEvent.pointerUp(handle, pointer);
	} finally {
		if (descriptor) Object.defineProperty(document, 'elementFromPoint', descriptor);
		else Reflect.deleteProperty(document, 'elementFromPoint');
	}
}
test('drag sort reports the final index, ignores no-op and inside drops, and honours canDrop', async () => {
	const moves: [string, number, number][] = [];
	const asked: number[] = [];
	const v = render(
		<DataCrudTable
			{...base}
			rowDragDrop={{
				canDrop: (m: TableDrop<{ id: number }>) => {
					const nextIndex =
						m.target.rowIndex + Number(m.position === 'after') - Number(m.drag.rowIndex < m.target.rowIndex);
					asked.push(nextIndex);
					return nextIndex !== 2;
				},
				onDrop: (m) => {
					const nextIndex =
						m.target.rowIndex + Number(m.position === 'after') - Number(m.drag.rowIndex < m.target.rowIndex);
					moves.push([m.position, m.drag.rowIndex, nextIndex]);
				},
			}}
		/>,
	);
	const row = (id: number) => v.getByRole('button', { name: '移动行 ' + id }).closest('tr')!;
	const handle = (id: number) => v.getByRole('button', { name: '移动行 ' + id });
	drop(handle(1), row(3), 85); // after row 3 -> index 2, vetoed
	await Promise.resolve();
	drop(handle(1), row(2), 85); // after row 2 -> index 1
	await Promise.resolve();
	drop(handle(3), row(1), 5); // before row 1 -> index 0
	await Promise.resolve();
	drop(handle(2), row(1), 85); // after row 1 -> index 1 = same place
	await Promise.resolve();
	drop(handle(2), row(3), 45); // inside is not offered
	await Promise.resolve();
	assert.deepEqual(moves, [
		['after', 0, 1],
		['before', 2, 0],
	]);
	assert.deepEqual([...new Set(asked)], [2, 1, 0]);
});
