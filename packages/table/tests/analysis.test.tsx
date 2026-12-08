import { test, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { act, render, cleanup, fireEvent, screen, within } from '@testing-library/react';
import { DataAnalysisTable, type AnalysisConfig } from '../src/index.js';
afterEach(cleanup);
const config: AnalysisConfig = {
	keyword: '',
	condition: null,
	columns: { order: ['id'], visible: ['id'], widths: {}, fixed: {} },
	sorters: [],
	rowHeight: 'normal',
	colorRules: [
		{
			id: 'r',
			name: 'Rule',
			condition: { combinator: 'and', not: false, rules: [{ field: 'hidden', operator: '=', value: 'ok' }] },
			color: 'green',
		},
	],
};
const button = (name: string) => screen.getByRole('button', { name });
/** Click the button showing `label`; Semi names icon and dialog buttons in English, so match the visible text. */
const press = (label: string) => fireEvent.click(screen.getByText(label).closest('button')!);
/** Open the pin Select of the column list row `name` and choose `option`. */
async function pin(name: string, option: string) {
	const row = screen.getByRole('checkbox', { name: new RegExp(name + '$') }).closest('li')!;
	fireEvent.click(row.querySelector('[role="combobox"]')!);
	await act(async () => {
		fireEvent.click(await screen.findByRole('option', { name: new RegExp(option) }));
	});
}
/** The rule color of the first data cell in the row showing `text`. */
const tint = (view: { container: HTMLElement }, text: string) =>
	Array.from(view.container.querySelectorAll<HTMLElement>('[data-axc-cell]')).find((cell) => cell.textContent === text)
		?.dataset.color;
test('filter-only fields drive conditions, sorting and color; search drafts commit once', async () => {
	const changes: AnalysisConfig[] = [];
	const searches: string[] = [];
	const view = render(
		<DataAnalysisTable
			config={config}
			rows={[{ id: 1, hidden: 'ok' }]}
			rowKey="id"
			columns={[{ key: 'id' }]}
			fields={[{ name: 'hidden', label: '隐藏字段', conditionable: true, sortable: true, dataType: 'string' }]}
			onConfigChange={(v) => changes.push(v)}
			onSearch={(k) => searches.push(k)}
			searchMode="submit"
		/>,
	);
	assert.equal(tint(view, '1'), 'green');
	press('筛选');
	assert.ok(await screen.findByRole('dialog'));
	press('取消');
	assert.equal(changes.length, 0);
	const search = view.getByRole('textbox', { name: '搜索' });
	fireEvent.change(search, { target: { value: ' coffee ' } });
	assert.equal(changes.length, 0);
	press('搜索');
	assert.equal(changes[0].keyword, 'coffee');
	fireEvent.keyDown(search, { key: 'Enter', charCode: 13, keyCode: 13, which: 13 });
	assert.deepEqual(searches, ['coffee', 'coffee']);
});
test('change-mode search, sort, density, pagination and column settings follow controlled inputs', async () => {
	const updates: AnalysisConfig[] = [];
	const pages: number[] = [];
	const props = {
		rowKey: 'id' as const,
		rows: [{ id: 1, title: 'x', hidden: 'ok' }],
		columns: [{ key: 'id' }, { key: 'title' }],
		fields: [{ name: 'hidden', label: '隐藏字段', conditionable: true, sortable: true, dataType: 'string' as const }],
		onConfigChange: (v: AnalysisConfig) => updates.push(v),
		pagination: {
			currentPage: 1,
			pageSize: 5,
			total: 20,
			onPageChange: (n: number) => pages.push(n),
			onPageSizeChange: () => {},
		},
	};
	const v = render(<DataAnalysisTable {...props} config={config} />);
	fireEvent.change(v.getByRole('textbox', { name: '搜索' }), { target: { value: 'tea' } });
	assert.equal(updates.at(-1)?.keyword, 'tea');
	fireEvent.click(v.getByText('排序字段'));
	fireEvent.click(await screen.findByText('隐藏字段'));
	await act(async () => {
		fireEvent.click(await screen.findByText('升序'));
	});
	assert.deepEqual(updates.at(-1)?.sorters, [{ field: 'hidden', direction: 'asc' }]);
	fireEvent.click(v.getAllByRole('combobox').find((box) => box.textContent?.includes('行高'))!);
	await act(async () => {
		fireEvent.click(await screen.findByText('紧凑'));
	});
	assert.equal(updates.at(-1)?.rowHeight, 'compact');
	assert.equal(v.container.querySelector('.axc-table')?.getAttribute('data-density'), 'normal');
	assert.ok(v.getByText('共 20 条'));
	fireEvent.click(v.getByRole('button', { name: /下一页|Next/i }));
	assert.deepEqual(pages, [2]);
	fireEvent.click(screen.getByRole('button', { name: '列设置' }));
	fireEvent.click(await screen.findByRole('checkbox', { name: 'title' }));
	assert.deepEqual(updates.at(-1)?.columns.visible, ['id', 'title']);
	fireEvent.keyDown(button('移动列 title'), { key: 'ArrowUp' });
	assert.deepEqual(updates.at(-1)?.columns.order, ['title', 'id']);
	fireEvent.keyDown(button('移动列 title'), { key: 'Home' });
	assert.equal(updates.length, 5);
	await pin('title', '固定左侧');
	assert.deepEqual(updates.at(-1)?.columns.fixed, { title: 'left' });
	assert.deepEqual(updates.at(-1)?.columns.widths, { title: 160 });
	v.rerender(<DataAnalysisTable {...props} config={updates.at(-1)!} />);
	await pin('title', '不固定');
	assert.deepEqual(updates.at(-1)?.columns.fixed, { title: undefined });
	await act(async () => press('确定'));
});
test('analysis feature switches hide their controls without changing the configured view', () => {
	const v = render(
		<DataAnalysisTable
			rows={[{ id: 1, hidden: 'ok' }]}
			rowKey="id"
			columns={[{ key: 'id' }]}
			fields={[
				{
					name: 'hidden',
					label: '隐藏字段',
					dataType: 'string',
					conditionable: true,
					sortable: true,
					colorable: true,
					searchable: true,
				},
			]}
			config={config}
			onConfigChange={() => {}}
			onSearch={() => {}}
			enableSearch={false}
			enableAdvancedFilter={false}
			enableSort={false}
			enableRowHeight={false}
			enableColumnSettings={false}
			enableColorRules={false}
		/>,
	);
	assert.equal(v.queryByRole('textbox'), null);
	assert.equal(v.queryByRole('button', { name: '筛选' }), null);
	assert.equal(v.queryByRole('button', { name: '列设置' }), null);
	assert.equal(v.queryByRole('button', { name: '填色规则' }), null);
	assert.equal(v.queryByText('排序字段'), null);
	assert.equal(v.queryByText('行高'), null);
	assert.equal(tint(v, '1'), 'green');
});

test('separate sort controls choose a field and direction through the controlled config', async () => {
	const updates: AnalysisConfig[] = [];
	const v = render(
		<DataAnalysisTable
			rows={[{ id: 1, hidden: 'ok' }]}
			rowKey="id"
			columns={[{ key: 'id' }]}
			fields={[{ name: 'hidden', label: 'Hidden', dataType: 'string', sortable: true }]}
			config={config}
			onConfigChange={(next) => updates.push(next)}
			sortControl="separate"
		/>,
	);
	const field = v.getAllByRole('combobox').find((box) => box.textContent?.includes('排序字段'))!;
	fireEvent.click(field);
	await act(async () => {
		fireEvent.click((await screen.findAllByRole('option')).find((option) => option.textContent === 'Hidden')!);
	});
	assert.deepEqual(updates.at(-1)?.sorters, [{ field: 'hidden', direction: 'asc' }]);
	v.rerender(
		<DataAnalysisTable
			rows={[{ id: 1, hidden: 'ok' }]}
			rowKey="id"
			columns={[{ key: 'id' }]}
			fields={[{ name: 'hidden', label: 'Hidden', dataType: 'string', sortable: true }]}
			config={updates.at(-1)!}
			onConfigChange={(next) => updates.push(next)}
			sortControl="separate"
		/>,
	);
	const direction = v.getAllByRole('combobox').find((box) => box.style.width === '96px')!;
	fireEvent.click(direction);
	await act(async () => {
		fireEvent.click((await screen.findAllByRole('option')).find((option) => option.textContent === '降序')!);
	});
	assert.deepEqual(updates.at(-1)?.sorters, [{ field: 'hidden', direction: 'desc' }]);
});

test('analysis forwards presentation, empty, refresh and row context props', () => {
	const contexts: unknown[] = [];
	const v = render(
		<DataAnalysisTable<{ id: number }>
			rows={[{ id: 1 }]}
			rowKey="id"
			columns={[{ key: 'id' }]}
			fields={[]}
			config={config}
			onConfigChange={() => {}}
			onActionError={() => {}}
			actions={[{ key: 'open', label: 'Open', onClick: () => {} }]}
			actionColumnTitle="Commands"
			emptyDescription="None"
			onRefresh={() => {}}
			refreshLoading
			rowClassName={({ row, rowIndex, selected }) => {
				contexts.push([row.id, rowIndex, selected]);
				return 'analysis-row';
			}}
			rowStyle={() => ({ opacity: 0.5 })}
		/>,
	);
	assert.ok(v.getByRole('columnheader', { name: 'Commands' }));
	assert.ok(v.container.querySelector('.analysis-row'));
	assert.equal((v.container.querySelector('tr[data-axc-row]') as HTMLElement).style.opacity, '0.5');
	assert.deepEqual(contexts[0], [1, 0, false]);
	assert.equal(v.getByRole('button', { name: '刷新' }).hasAttribute('disabled'), true);
	v.rerender(
		<DataAnalysisTable<{ id: number }>
			rows={[]}
			rowKey="id"
			columns={[{ key: 'id' }]}
			fields={[]}
			config={config}
			onConfigChange={() => {}}
			emptyDescription="None"
		/>,
	);
	assert.ok(v.getByText('None'));
});

test('the filter dialog applies the edited condition and an empty root as null', async () => {
	const changes: AnalysisConfig[] = [];
	const query = {
		combinator: 'and' as const,
		not: false,
		rules: [{ field: 'name', operator: '=', value: 'a' }],
	};
	const v = render(
		<DataAnalysisTable
			rows={[{ id: 1, name: 'a' }]}
			rowKey="id"
			columns={[{ key: 'id' }]}
			fields={[{ name: 'name', label: '名称', dataType: 'string', conditionable: true }]}
			config={{ ...config, condition: { query } }}
			onConfigChange={(c) => changes.push(c)}
		/>,
	);
	press('筛选');
	const dialog = await screen.findByRole('dialog');
	fireEvent.change(within(dialog).getByDisplayValue('a'), { target: { value: 'b' } });
	await act(async () => press('确定'));
	assert.deepEqual(changes.at(-1)?.condition, { query: { ...query, rules: [{ ...query.rules[0], value: 'b' }] } });
	v.rerender(
		<DataAnalysisTable
			rows={[{ id: 1, name: 'a' }]}
			rowKey="id"
			columns={[{ key: 'id' }]}
			fields={[{ name: 'name', label: '名称', dataType: 'string', conditionable: true }]}
			config={{ ...config, condition: { query: { ...query, rules: [] } } }}
			onConfigChange={(c) => changes.push(c)}
		/>,
	);
	press('筛选');
	await screen.findByRole('dialog');
	await act(async () => press('确定'));
	assert.equal(changes.at(-1)?.condition, null);
});
test('applying a negated empty condition preserves its meaning', async () => {
	const changes: AnalysisConfig[] = [];
	const query = { combinator: 'and' as const, not: true, rules: [] };
	render(
		<DataAnalysisTable
			rows={[{ id: 1 }]}
			rowKey="id"
			columns={[{ key: 'id' }]}
			fields={[{ name: 'id', label: 'ID', dataType: 'number', conditionable: true }]}
			config={{ ...config, condition: { query } }}
			onConfigChange={(c) => changes.push(c)}
		/>,
	);
	press('筛选');
	await screen.findByRole('dialog');
	await act(async () => press('确定'));
	assert.deepEqual(changes.at(-1)?.condition, { query });
});
test('invalid field catalogs and column lists fail before an empty view renders', () => {
	const props = {
		columns: [],
		rows: [{ id: 1 }],
		rowKey: 'id' as const,
		config: { ...config, columns: { ...config.columns, order: [], visible: [] } },
		onConfigChange: () => {},
	};
	const f = { name: 'v', label: 'V', dataType: 'string' as const };
	const throws = (node: React.ReactNode, message: RegExp) =>
		assert.throws(() => render(node), { name: 'TypeError', message });
	throws(<DataAnalysisTable {...props} fields={[f, f]} />, /field name/);
	throws(<DataAnalysisTable {...props} fields={[{ ...f, dataType: 'enum' }]} />, /options/);
	// @ts-expect-error External field catalog uses an unsupported type.
	throws(<DataAnalysisTable {...props} fields={[{ ...f, dataType: 'map' }]} />, /dataType/);
	throws(
		<DataAnalysisTable
			{...props}
			fields={[{ ...f, dataType: 'enum', conditionable: true, options: [{ value: 1, label: 'one' }] }]}
		/>,
		/conditionField/,
	);
	throws(
		<DataAnalysisTable {...props} fields={[]} config={{ ...config, columns: { ...config.columns, order: ['x'] } }} />,
		/columns.order/,
	);
});
test('enum options and explicit condition fields become filter fields', async () => {
	render(
		<DataAnalysisTable
			rows={[{ id: 1 }]}
			rowKey="id"
			columns={[{ key: 'id' }]}
			fields={[
				{ name: 's', label: '状态', dataType: 'enum', conditionable: true, options: [{ value: 'a', label: '甲' }] },
				{
					name: 'n',
					label: '数量',
					dataType: 'number',
					conditionable: true,
					conditionField: { name: 'n', label: '数量字段', dataType: 'number' },
				},
			]}
			config={{ ...config, colorRules: [] }}
			onConfigChange={() => {}}
		/>,
	);
	press('筛选');
	assert.ok(await screen.findByRole('dialog'));
});
test('an empty saved column selection tracks the catalog; resetting restores default order and preserves pins', async () => {
	const changes: AnalysisConfig[] = [];
	const base = {
		...config,
		columns: {
			visible: [],
			order: [],
			widths: { id: 80, title: 95 },
			fixed: { id: 'left' as const, title: 'right' as const },
		},
	};
	const v = render(
		<DataAnalysisTable
			rows={[{ id: 1, title: 'Example' }]}
			rowKey="id"
			config={base}
			columns={[{ key: 'id', width: 90 }, { key: 'title' }]}
			fields={[]}
			defaultColumnKeys={[]}
			onConfigChange={(c) => changes.push(c)}
		/>,
	);
	assert.ok(v.getByRole('gridcell', { name: 'Example' }));
	fireEvent.click(screen.getByRole('button', { name: '列设置' }));
	fireEvent.click(await screen.findByRole('checkbox', { name: 'id' }));
	assert.deepEqual(changes.at(-1)?.columns.visible, ['title']);
	press('显示全部列');
	assert.deepEqual(changes.at(-1)?.columns.visible, ['id', 'title']);
	press('重置');
	assert.deepEqual(changes.at(-1)?.columns, {
		visible: ['id', 'title'],
		order: ['id', 'title'],
		widths: { title: 95 },
		fixed: { id: 'left', title: 'right' },
	});
});
test('multi-value color rules match individual values even when their column is hidden', () => {
	const props = {
		rows: [
			{ id: 1, tags: ['catalog', 'new'] },
			{ id: 2, tags: ['cat'] },
			{ id: 3, tags: [] },
		],
		rowKey: 'id' as const,
		columns: [{ key: 'id' }],
		fields: [{ name: 'tags', label: '标签', dataType: 'array' as const, colorable: true }],
		onConfigChange: () => {},
	};
	const table = (operator: '=' | '!=' | 'contains') => (
		<DataAnalysisTable
			{...props}
			config={{
				...config,
				colorRules: [
					{
						...config.colorRules[0],
						condition: { combinator: 'and', not: false, rules: [{ field: 'tags', operator, value: 'cat' }] },
					},
				],
			}}
		/>
	);
	const view = render(table('='));
	const colored = () =>
		Array.from(view.container.querySelectorAll<HTMLElement>('[data-axc-cell]'))
			.filter((cell) => cell.dataset.color)
			.map((cell) => cell.textContent);
	assert.deepEqual(colored(), ['2']);
	view.rerender(table('!='));
	assert.deepEqual(colored(), ['1', '3']);
	view.rerender(table('contains'));
	assert.deepEqual(colored(), ['1', '2']);
});
test('the column list reorders hidden columns on drop and keeps their position when shown', async () => {
	const updates: AnalysisConfig[] = [];
	const props = {
		columns: ['a', 'b', 'c', 'd'].map((key) => ({ key })),
		fields: [],
		rows: [{ id: 1 }],
		rowKey: 'id' as const,
		onConfigChange: (next: AnalysisConfig) => updates.push(next),
	};
	const initial = { ...config, columns: { ...config.columns, order: ['a', 'b', 'c', 'd'], visible: ['a', 'd'] } };
	const v = render(<DataAnalysisTable {...props} config={initial} />);
	fireEvent.click(screen.getByRole('button', { name: '列设置' }));
	await screen.findByRole('dialog');
	const grip = (key: string) => button('移动列 ' + key);
	const refresh = () => v.rerender(<DataAnalysisTable {...props} config={updates.at(-1)!} />);
	const transfer = new DataTransfer();
	// Drag image rendering requires a browser.
	transfer.setDragImage = () => {};
	function drag(key: string, target: string, y: number) {
		const row = grip(target).closest('.axc-sortable-item')!;
		row.getBoundingClientRect = () => new DOMRect(0, 0, 100, 40);
		fireEvent.dragStart(grip(key), { dataTransfer: transfer });
		// The DOM test runtime uses Event for DragEvent and discards pointer coordinates.
		for (const type of ['dragover', 'drop']) {
			const event = new MouseEvent(type, { bubbles: true, cancelable: true, clientY: y });
			Object.defineProperty(event, 'dataTransfer', { value: transfer });
			fireEvent(row, event);
		}
		fireEvent.dragEnd(grip(key));
	}
	fireEvent.dragStart(grip('a'), { dataTransfer: transfer });
	fireEvent.dragLeave(grip('a').closest('[role="group"]')!, { relatedTarget: document.body });
	fireEvent.dragEnd(grip('a'));
	fireEvent.dragOver(grip('a').closest('.axc-sortable-item')!);
	fireEvent.drop(grip('a').closest('.axc-sortable-item')!);
	drag('a', 'a', 30);
	assert.equal(updates.length, 0);
	drag('b', 'd', 30);
	assert.equal(updates.length, 1);
	assert.deepEqual(updates[0].columns, { ...initial.columns, order: ['a', 'c', 'd', 'b'] });
	refresh();
	drag('b', 'a', 5);
	assert.deepEqual(updates[1].columns.order, ['b', 'a', 'c', 'd']);
	refresh();
	fireEvent.click(screen.getByRole('checkbox', { name: 'd' }));
	refresh();
	assert.ok(screen.getByRole('checkbox', { name: 'a' }).hasAttribute('disabled'));
	press('显示全部列');
	refresh();
	assert.deepEqual(
		v.getAllByRole('columnheader').map((el) => el.textContent),
		['b', 'a', 'c', 'd'],
	);
	fireEvent.keyDown(grip('b'), { key: 'ArrowUp' });
	assert.equal(updates.length, 4);
});
test('the search scope picks a grouped or top-level searchable field and reaches onSearch', async () => {
	const updates: AnalysisConfig[] = [];
	const searches: [string, string | undefined][] = [];
	const props = {
		rowKey: 'id' as const,
		rows: [{ id: 1, title: 'x', owner: 'y' }],
		columns: [{ key: 'id' }],
		fields: [
			{ name: 'title', label: '标题', dataType: 'string' as const, searchable: true },
			{ name: 'owner', label: '负责人', dataType: 'string' as const, searchable: true, group: '人员' },
			{ name: 'note', label: '备注', dataType: 'string' as const },
		],
		onConfigChange: (next: AnalysisConfig) => updates.push(next),
		onSearch: (keyword: string, field?: string) => searches.push([keyword, field]),
		toolbarStart: <span>开头</span>,
		searchBefore: <span>搜索前</span>,
	};
	const view = render(<DataAnalysisTable {...props} config={config} />);
	assert.ok(view.getByText('开头'));
	assert.ok(view.getByText('搜索前'));
	fireEvent.click(view.getByText('全部字段'));
	assert.equal(screen.queryByText('备注'), null, 'only searchable fields are offered');
	fireEvent.click(await screen.findByText('人员'));
	await act(async () => {
		fireEvent.click(await screen.findByText('负责人'));
	});
	assert.equal(updates.at(-1)?.searchField, 'owner');
	view.rerender(<DataAnalysisTable {...props} config={{ ...config, keyword: 'a', searchField: 'owner' }} />);
	assert.ok(view.getByText('负责人'));
	press('搜索');
	assert.deepEqual(searches, [['a', 'owner']]);
	fireEvent.click(view.getByText('负责人'));
	await act(async () => {
		fireEvent.click(
			await screen.findByText('全部字段', { selector: '.semi-cascader-option-label *, .semi-cascader-option-label' }),
		);
	});
	assert.equal(Object.hasOwn(updates.at(-1)!, 'searchField'), false, 'all fields drops the scope');
	assert.throws(
		() => render(<DataAnalysisTable {...props} config={{ ...config, searchField: 'note' }} />),
		/searchField is not a searchable field: note/,
	);
});
