import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';
import { useState } from 'react';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { DataAnalysisTable, type AnalysisConfig, type DataAnalysisField } from '../src/index.js';

afterEach(cleanup);
const rows = [
	{ id: 1, meta: { title: 'First' }, count: 0, enabled: false, code: 2, date: '2026-01-02', at: '2026-01-02T10:15' },
	{ id: 2, meta: { title: 'Second' }, count: 1, enabled: true, code: 3, date: '2026-02-02', at: '2026-02-02T10:15' },
];
const fields: DataAnalysisField[] = [
	{ name: 'title', label: 'Title', dataType: 'string', options: [], colorable: true },
	{ name: 'count', label: 'Count', dataType: 'number', options: [], colorable: true },
	{ name: 'enabled', label: 'Enabled', dataType: 'boolean', colorable: true },
	{ name: 'code', label: 'Code', dataType: 'enum', options: [{ value: 2, label: 'Open' }], colorable: true },
	{ name: 'date', label: 'Date', dataType: 'date', options: [], colorable: true },
	{ name: 'at', label: 'Time', dataType: 'datetime', colorable: true },
];
const initial: AnalysisConfig = {
	keyword: '',
	condition: null,
	sorters: [],
	columns: { order: [], visible: ['id'], widths: {}, fixed: {} },
	density: 'normal',
	colorRules: [],
};
function setup() {
	const updates: AnalysisConfig[] = [];
	function Table() {
		const [config, setConfig] = useState(initial);
		return (
			<DataAnalysisTable
				rows={rows}
				rowKey="id"
				columns={[{ key: 'id' }, { key: 'title', dataIndex: ['meta', 'title'] }]}
				fields={fields}
				config={config}
				onConfigChange={(c) => {
					updates.push(c);
					setConfig(c);
				}}
			/>
		);
	}
	const view = render(<Table />);
	const click = (name: string | RegExp) =>
		fireEvent.click(screen.getByText(name, { selector: 'button, button *' }).closest('button')!);
	/** Tinted rows as [row text, color]. */
	const marked = () =>
		Array.from(view.container.querySelectorAll('tr[data-axc-row]'))
			.map((tr) => {
				const cell = tr.querySelector<HTMLElement>('[data-axc-cell]')!;
				return [tr.textContent, cell.dataset.color];
			})
			.filter(([, color]) => color);
	const dialog = () => screen.getByRole('dialog');
	const selects = () => within(dialog()).getAllByRole('combobox');
	/** Choose `option` in the n-th Select of the rule form: 0 field, 1 operator, 2 value (enum), last color. */
	async function pick(index: number, option: string) {
		await act(async () => {
			fireEvent.click(index < 0 ? selects().at(index)! : selects()[index]);
		});
		await act(async () => {
			await screen.findAllByRole('option');
			fireEvent.click(screen.getAllByRole('option').find((o) => o.textContent === option)!);
		});
	}
	fireEvent.click(screen.getByRole('button', { name: '填色规则' }));
	// Each control of the rule form is named after what it sets.
	for (const name of ['字段', '运算符', '颜色']) assert.ok(within(dialog()).getByRole('combobox', { name }));
	return { view, click, marked, updates, dialog, pick, selects };
}
test('add a rule on a hidden nested field, see rows tinted, then delete it', async () => {
	const { view, click, marked, updates, dialog, pick } = setup();
	assert.ok(within(dialog()).getByText('暂无规则'));
	await pick(0, 'Title');
	fireEvent.change(within(dialog()).getByRole('textbox'), { target: { value: 'First' } });
	await pick(-1, '成功');
	click('添加');
	assert.ok(within(dialog()).getByText('Title 等于 First 成功'));
	click('确定');
	// The dialog finishes its confirm before the user can open it again.
	await act(async () => {});
	assert.deepEqual(marked(), [['1', 'success']]);
	assert.equal(updates[0].colorRules[0].name, 'Title 等于 First 成功');
	assert.equal(view.container.querySelectorAll('tr[data-axc-row]').length, 2);
	fireEvent.click(screen.getByRole('button', { name: '填色规则' }));
	fireEvent.click(screen.getByLabelText(/删除 Title/));
	click('确定');
	await act(async () => {});
	assert.deepEqual(marked(), []);
});
test('cancel discards edits; typed values and operators follow the field, first match wins', async () => {
	const { click, marked, updates, dialog, pick, selects } = setup();
	const add = async (field: string, input: { text: string } | { option: string }, color: string) => {
		await pick(0, field);
		if ('text' in input) fireEvent.change(within(dialog()).getByRole('textbox'), { target: { value: input.text } });
		else await pick(2, input.option);
		await pick(-1, color);
		click('添加');
	};
	await pick(0, 'Count');
	await act(async () => fireEvent.click(selects()[1]));
	assert.deepEqual(
		screen.getAllByRole('option').map((o) => o.textContent),
		['等于', '不等于'],
	);
	await act(async () => fireEvent.click(screen.getAllByRole('option')[0]));
	await add('Count', { text: '0' }, '警告');
	await add('Enabled', { option: '否' }, '主要');
	await add('Code', { option: 'Open' }, '主要');
	await add('Date', { text: '2026-01-02' }, '主要');
	click('确定');
	const values = updates.at(-1)!.colorRules.map((r) => {
		const rule = r.condition.rules[0];
		return 'rules' in rule ? undefined : rule.value;
	});
	assert.deepEqual(values, [0, false, 2, '2026-01-02']);
	assert.deepEqual(marked(), [['1', 'warning']]);
	fireEvent.click(screen.getByRole('button', { name: '填色规则' }));
	fireEvent.click(screen.getByLabelText(/删除 Count/));
	click('取消');
	assert.equal(updates.length, 1);
	assert.deepEqual(marked(), [['1', 'warning']]);
});
test('host palette colors tint rows and appear in the rule editor', async () => {
	const custom: AnalysisConfig = {
		...initial,
		colorRules: [
			{
				id: 'custom',
				name: 'Custom',
				condition: { combinator: 'and', not: false, rules: [{ field: 'title', operator: '=', value: 'First' }] },
				color: 'violet',
			},
		],
	};
	const v = render(
		<DataAnalysisTable
			rows={rows}
			rowKey="id"
			columns={[{ key: 'id' }, { key: 'title', dataIndex: ['meta', 'title'] }]}
			fields={fields}
			config={custom}
			onConfigChange={() => {}}
			colorPalette={[{ value: 'violet', label: '紫色', color: 'var(--semi-color-primary)' }]}
		/>,
	);
	const cell = Array.from(v.container.querySelectorAll<HTMLElement>('[data-axc-cell]')).find(
		(item) => item.dataset.color === 'violet',
	)!;
	assert.ok(cell);
	fireEvent.click(v.getByRole('button', { name: '填色规则' }));
	const swatch = screen.getByRole('dialog').querySelector<HTMLElement>('.axc-table-swatch')!;
	assert.equal(swatch.style.background, 'var(--semi-color-primary)');
	fireEvent.click(screen.getByRole('button', { name: '取消' }));
});

test('a host color matcher can normalize business values without changing rule storage', () => {
	const custom: AnalysisConfig = {
		...initial,
		colorRules: [
			{ id: 'business', name: 'Business', condition: { combinator: 'and', not: false, rules: [] }, color: 'primary' },
		],
	};
	const v = render(
		<DataAnalysisTable
			rows={rows}
			rowKey="id"
			columns={[{ key: 'id' }]}
			fields={fields}
			config={custom}
			onConfigChange={() => {}}
			matchColorRule={(row, rule) => row.id === 2 && rule.id === 'business'}
		/>,
	);
	const marked = Array.from(v.container.querySelectorAll<HTMLElement>('[data-axc-cell]'))
		.filter((cell) => cell.dataset.color)
		.map((cell) => [cell.textContent, cell.dataset.color]);
	assert.deepEqual(marked, [['2', 'primary']]);
});

test('color palettes reject duplicate names and rules reject unknown colors', () => {
	const props = {
		rows,
		rowKey: 'id' as const,
		columns: [{ key: 'id' }],
		fields,
		config: initial,
		onConfigChange: () => {},
	};
	assert.throws(
		() => render(<DataAnalysisTable {...props} colorPalette={[{ value: 'danger', label: 'Danger' }]} />),
		/duplicate analysis color/,
	);
	assert.throws(
		() =>
			render(
				<DataAnalysisTable
					{...props}
					config={{
						...initial,
						colorRules: [
							{ id: 'x', name: 'X', condition: { combinator: 'and', not: false, rules: [] }, color: 'unknown' },
						],
					}}
				/>,
			),
		/Unknown analysis color/,
	);
});

test('a number rule needs a numeric value before it can be added', async () => {
	const { click, dialog, pick } = setup();
	await pick(0, 'Count');
	fireEvent.change(within(dialog()).getByRole('textbox'), { target: { value: 'abc' } });
	assert.equal(screen.getByRole('button', { name: /添加/ }).hasAttribute('disabled'), true);
	fireEvent.change(within(dialog()).getByRole('textbox'), { target: { value: '3' } });
	assert.equal(screen.getByRole('button', { name: /添加/ }).hasAttribute('disabled'), false);
	click('取消');
});
