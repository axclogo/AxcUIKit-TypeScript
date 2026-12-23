import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';
import { useState } from 'react';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { ConditionEditor, type ConditionValue, type ConditionField } from '../src/index.js';
import { cell, choose, pick, hover, input, invalid, leave, rows } from './controls.js';
process.env.TZ = 'Asia/Shanghai';
afterEach(cleanup);
const fields: ConditionField[] = [
	{ name: 'title', label: '标题' },
	{ name: 'body', label: '内容' },
	{ name: 'count', label: '数量', dataType: 'number' },
	{ name: 'on', label: '启用', dataType: 'boolean' },
	{ name: 'at', label: '发布时间', dataType: 'datetime' },
	{ name: 'day', label: '日期', dataType: 'date' },
	{ name: 'a', label: '甲', dataType: 'number', valueSources: ['field'] },
	{ name: 'b', label: '乙', dataType: 'number' },
	{ name: 'meta', label: '元数据', dataType: 'object' },
	{ name: 'nums', label: '编号', dataType: 'number', operators: [{ name: 'in', valueShape: 'list' }] },
	{
		name: 'tag',
		label: '标签',
		dataType: 'enum',
		options: [
			{ value: 'x', label: '选项一' },
			{ value: 'y', label: '选项二' },
		],
	},
];
const group = (...rules: ConditionValue['rules']): ConditionValue => ({ combinator: 'or', not: false, rules });
/** A host that stores whatever the editor emits; `clone` simulates hosts that copy values (e.g. via JSON). */
function Host({
	initial,
	log,
	clone = false,
	maxLevels,
}: {
	initial: ConditionValue;
	log?: ConditionValue[];
	clone?: boolean;
	maxLevels?: number;
}) {
	const [value, setValue] = useState(initial);
	return (
		<ConditionEditor
			fields={fields}
			maxLevels={maxLevels}
			value={value}
			onChange={(next) => {
				log?.push(next);
				setValue(clone ? structuredClone(next) : next);
			}}
		/>
	);
}
/** The word box of a list rule. A typed but uncommitted word is state that belongs to its row. */
const draft = (row: HTMLElement) => input(cell('标题条件值', row));
const last = (log: ConditionValue[], index = 0) => log.at(-1)!.rules[index] as { value: unknown };
test('regression #3: deleting a middle row does not hand its local state to the next row', () => {
	render(
		<Host
			initial={group(
				{ field: 'title', operator: 'in', value: [] },
				{ field: 'title', operator: 'in', value: [] },
				{ field: 'title', operator: 'in', value: [] },
			)}
		/>,
	);
	fireEvent.change(draft(rows()[1]), { target: { value: 'typed in row 2' } });
	fireEvent.change(draft(rows()[2]), { target: { value: 'typed in row 3' } });
	fireEvent.click(within(rows()[1]).getByRole('button', { name: '删除条件' }));
	assert.equal(rows().length, 2);
	assert.equal(draft(rows()[0]).value, '');
	assert.equal(draft(rows()[1]).value, 'typed in row 3', 'row 3 keeps its own state');
});
test('stable keys: nested groups keep their state; hosts that clone values get a reset, never a leak', () => {
	render(
		<Host
			initial={group(
				group({ field: 'title', operator: 'in', value: [] }),
				group({ field: 'title', operator: 'in', value: [] }),
			)}
		/>,
	);
	fireEvent.change(draft(rows()[1]), { target: { value: 'kept' } });
	fireEvent.click(screen.getAllByRole('button', { name: '删除条件组' })[0]);
	assert.equal(draft(rows()[0]).value, 'kept');
	cleanup();
	render(
		<Host
			clone
			initial={group({ field: 'title', operator: 'in', value: [] }, { field: 'title', operator: 'in', value: [] })}
		/>,
	);
	fireEvent.change(draft(rows()[0]), { target: { value: 'deleted row' } });
	fireEvent.click(within(rows()[0]).getByRole('button', { name: '删除条件' }));
	assert.equal(draft(rows()[0]).value, '');
	// Same length after an in-place edit keeps keys even when the host clones.
	fireEvent.change(draft(rows()[0]), { target: { value: 'still here' } });
	fireEvent.keyDown(draft(rows()[0]), { key: 'Enter', keyCode: 13 });
	assert.equal(within(rows()[0]).getAllByText('still here').length > 0, true);
});
test('regression #5: changing an operator to contains never merges rows', async () => {
	const log: ConditionValue[] = [];
	render(
		<Host
			log={log}
			initial={group(
				{ field: 'title', operator: 'contains', value: 'a' },
				{ field: 'title', operator: '=', value: 'b' },
			)}
		/>,
	);
	assert.equal(rows().length, 2);
	await choose(cell('条件操作符', rows()[1]), '包含');
	assert.equal(rows().length, 2);
	assert.deepEqual(log.at(-1)!.rules, [
		{ field: 'title', operator: 'contains', value: 'a' },
		{ field: 'title', operator: 'contains', value: '' },
	]);
});
test('a rule is one line of field, operator, value and delete, with no extra text row', async () => {
	render(<Host initial={group({ field: 'count', operator: 'between', value: [3, 1] })} />);
	const row = rows()[0];
	assert.deepEqual(
		[...row.children].map((child) => child.className.split(' ')[0]),
		['axc-required', 'axc-field', 'axc-operator', 'axc-value', 'semi-button'],
	);
	assert.equal(row.querySelector('[role="alert"]'), null);
});
test('a missing value shows a red star on the left and explains itself in a tooltip', async () => {
	render(
		<Host
			initial={group({ field: 'title', operator: '=', value: 'ok' }, { field: 'title', operator: '=', value: '' })}
		/>,
	);
	assert.equal(rows()[0].querySelector('.axc-required'), null);
	assert.equal(rows()[1].firstElementChild?.textContent, '*');
	assert.equal(invalid(rows()[0]), false);
	assert.equal(invalid(cell('条件字段', rows()[1])), false);
	const box = cell('标题条件值', rows()[1]);
	assert.equal(invalid(box), true);
	assert.equal(screen.queryByText('必填'), null);
	await hover(box);
	assert.ok(screen.getByText('必填'));
	await leave(box);
	assert.equal(screen.queryByText('必填'), null);
});
test('issues mark the control they belong to; group issues stay in the toolbar line', async () => {
	render(
		<Host
			initial={group(
				{ field: 'count', operator: 'between', value: [3, 1] },
				{ field: 'gone', operator: '=', value: 'x' },
				{ field: 'count', operator: 'nope', value: 1 },
				group(),
			)}
		/>,
	);
	const [range, unknownField, unknownOperator] = rows();
	assert.equal(invalid(cell('数量条件值 下限', range)), true);
	assert.equal(invalid(cell('数量条件值 上限', range)), true);
	assert.equal(invalid(cell('条件字段', unknownField)), true);
	assert.ok(within(unknownField).getByText('无效字段：gone'));
	assert.equal(invalid(cell('条件操作符', unknownOperator)), true);
	await hover(cell('数量条件值 上限', range));
	assert.ok(screen.getByText('下限不能大于上限'));
	await leave(cell('数量条件值 上限', range));
	const nested = document.querySelector('.axc-subgroup .axc-group') as HTMLElement;
	assert.equal(nested.querySelectorAll('.axc-rule').length, 0, 'the message adds no row');
	assert.equal(within(nested).queryByText('至少添加一项'), null, 'the message is not printed in the group');
	await hover(nested.querySelector<HTMLElement>('.axc-required')!);
	assert.ok(screen.getByText('至少添加一项'));
	cleanup();
	render(<ConditionEditor fields={fields} allowEmpty value={group()} onChange={() => {}} />);
	assert.equal(screen.queryByText('至少添加一项'), null);
});
test('group-level issues: combinator, depth and negation', async () => {
	const bad = { combinator: 'xor', not: true, rules: [{ combinator: 'and', not: false, rules: [] }] };
	render(
		<ConditionEditor
			fields={fields}
			maxLevels={1}
			allowNot={false}
			value={bad as unknown as ConditionValue}
			onChange={() => {}}
		/>,
	);
	assert.equal(invalid(cell('条件组逻辑')), true);
	await hover(cell('条件组逻辑'));
	assert.ok(screen.getByText(/此处不支持条件组取反/));
});
test('a negated group under allowNot: false still shows its real option, marked invalid', async () => {
	render(
		<ConditionEditor
			fields={fields}
			allowNot={false}
			value={{ combinator: 'or', not: true, rules: [{ field: 'title', operator: '=', value: 'x' }] }}
			onChange={() => {}}
		/>,
	);
	const box = cell('条件组逻辑');
	assert.equal(box.querySelector('.axc-logic-trigger')?.getAttribute('title'), '都不满足');
	assert.equal(invalid(box), true);
	await hover(box);
	assert.ok(screen.getByText('此处不支持条件组取反'));
	assert.equal(document.querySelector('.axc-required'), null, 'the issue marks the Select, not a separate asterisk');
});
test('a number box keeps the text being typed while it still means the stored number', () => {
	render(<Host initial={group({ field: 'count', operator: '=', value: '' })} />);
	const box = input(cell('数量条件值'));
	assert.equal(box.getAttribute('inputmode'), 'decimal');
	for (const text of ['1', '1.', '1.5', '1.50'])
		assert.equal((fireEvent.change(box, { target: { value: text } }), box.value), text);
});
test('regression #8: number drafts are parsed strictly', () => {
	const log: ConditionValue[] = [];
	render(<Host log={log} initial={group({ field: 'count', operator: '=', value: '' })} />);
	const box = cell('数量条件值');
	const emitted = (text: string) => (fireEvent.change(input(box), { target: { value: text } }), last(log).value);
	assert.equal(emitted('abc'), 'abc');
	assert.equal(invalid(box), true);
	assert.equal(emitted('1e3'), 1000);
	assert.equal(emitted('-0.5'), -0.5);
	assert.equal(emitted('0'), 0);
	assert.equal(invalid(box), false);
	assert.equal(emitted(''), '');
	assert.equal(invalid(box), true);
});
test('field and operator changes produce typed drafts', async () => {
	const log: ConditionValue[] = [];
	render(<Host log={log} initial={group({ field: 'title', operator: '=', value: 'x' })} />);
	const row = () => rows()[0];
	await choose(cell('条件字段', row()), '启用');
	assert.deepEqual(log.at(-1)!.rules[0], { field: 'on', operator: '=', value: false });
	await choose(cell('启用条件值', row()), '是');
	assert.equal(last(log).value, true);
	await choose(cell('条件字段', row()), '数量');
	await choose(cell('条件操作符', row()), '介于');
	assert.deepEqual(log.at(-1)!.rules[0], { field: 'count', operator: 'between', value: ['', ''] });
	fireEvent.change(input(cell('数量条件值 下限', row())), { target: { value: '2' } });
	fireEvent.change(input(cell('数量条件值 上限', row())), { target: { value: '9' } });
	assert.deepEqual(last(log).value, [2, 9]);
	await choose(cell('条件操作符', row()), '为空');
	assert.deepEqual(log.at(-1)!.rules[0], { field: 'count', operator: 'null', value: null });
	assert.equal(screen.queryByLabelText('数量条件值'), null, 'no value control without a value');
});
test('the field list filters as you type', async () => {
	const log: ConditionValue[] = [];
	render(<Host log={log} initial={group({ field: 'title', operator: '=', value: 'x' })} />);
	const box = cell('条件字段');
	fireEvent.click(box.querySelector('[role="combobox"]')!);
	fireEvent.change(input(box), { target: { value: '内容' } });
	const options = [...document.querySelectorAll('.semi-select-option-text')].map((node) => node.textContent);
	assert.deepEqual(options, ['内容']);
	await pick('内容');
	assert.equal(log.at(-1)!.rules[0] && (log.at(-1)!.rules[0] as { field: string }).field, 'body');
});
test('dates and datetimes come from the picker; datetimes are stored as UTC ISO strings', async () => {
	const log: ConditionValue[] = [];
	render(
		<Host
			log={log}
			initial={group(
				{ field: 'day', operator: '=', value: '2026-11-18' },
				{ field: 'at', operator: '=', value: '2026-11-18T02:00:00.000Z' },
				{ field: 'at', operator: '=', value: 'garbage' },
			)}
		/>,
	);
	assert.equal(input(cell('日期条件值')).value, '2026-11-18');
	assert.equal(input(cell('发布时间条件值', rows()[1])).value, '2026-11-18 10:00:00', 'shown in local time');
	assert.equal(input(cell('发布时间条件值', rows()[2])).value, '');
	const pick = (box: HTMLElement) => {
		fireEvent.click(input(box));
		const day = [...document.querySelectorAll('.semi-datepicker-day')].find(
			(node) => node.textContent === '20' && !/prev|next/.test(node.className),
		)!;
		fireEvent.click(day);
	};
	pick(cell('日期条件值'));
	assert.equal(last(log).value, '2026-11-20');
	pick(cell('发布时间条件值', rows()[1]));
	assert.equal(log.at(-1)!.rules[1] && (log.at(-1)!.rules[1] as { value: unknown }).value, '2026-11-20T02:00:00.000Z');
	const clear = rows()[0].querySelector('.semi-datepicker-input-clearbtn, .semi-input-clearbtn');
	if (clear) fireEvent.click(clear);
});
test('reference-only fields keep the reference across operator changes', async () => {
	const log: ConditionValue[] = [];
	render(<Host log={log} initial={group({ field: 'a', operator: '=', value: 'b', valueSource: 'field' })} />);
	assert.equal(screen.queryByLabelText('值来源'), null);
	await choose(cell('条件操作符'), '大于');
	assert.deepEqual(log.at(-1)!.rules[0], { field: 'a', operator: '>', value: 'b', valueSource: 'field' });
	await choose(cell('条件操作符'), '为空');
	await choose(cell('条件操作符'), '等于');
	assert.deepEqual(log.at(-1)!.rules[0], { field: 'a', operator: '=', value: '', valueSource: 'field' });
});
test('a field that allows both sources switches between a fixed value and another field', async () => {
	const both: ConditionField[] = [
		{ name: 'a', label: '甲', dataType: 'number', valueSources: ['value', 'field'] },
		{ name: 'b', label: '乙', dataType: 'number' },
		{ name: 'c', label: '丙', dataType: 'number', disabled: true },
		{ name: 's', label: '文本' },
	];
	const log: ConditionValue[] = [];
	function Both() {
		const [value, setValue] = useState(group({ field: 'a', operator: '=', value: 3 }));
		return <ConditionEditor fields={both} value={value} onChange={(next) => (log.push(next), setValue(next))} />;
	}
	render(<Both />);
	await choose(cell('值来源'), '引用字段');
	assert.deepEqual(log.at(-1)!.rules[0], { field: 'a', operator: '=', value: '', valueSource: 'field' });
	assert.equal(invalid(cell('比较字段')), true);
	fireEvent.click(cell('比较字段').querySelector('.semi-select')!);
	assert.deepEqual(
		[...document.querySelectorAll('.semi-select-option-text')].map((node) => node.textContent),
		['甲', '乙'],
		'only enabled fields of the same type',
	);
	await pick('乙');
	assert.deepEqual(last(log), { field: 'a', operator: '=', value: 'b', valueSource: 'field' });
	await choose(cell('值来源'), '固定值');
	assert.deepEqual(last(log), { field: 'a', operator: '=', value: '' });
});
test('enum, boolean and multi-choice values use the matching control', async () => {
	const log: ConditionValue[] = [];
	render(
		<Host
			log={log}
			initial={group(
				{ field: 'tag', operator: '=', value: '' },
				{ field: 'tag', operator: 'in', value: ['x'] },
				{ field: 'on', operator: '=', value: true },
			)}
		/>,
	);
	await choose(cell('标签条件值', rows()[0]), '选项二');
	assert.equal(last(log).value, 'y');
	await choose(cell('标签条件值', rows()[1]), '选项二');
	assert.deepEqual(last(log, 1).value, ['x', 'y']);
	await choose(cell('启用条件值'), '否');
	assert.equal(last(log, 2).value, false);
});
test('readOnly and disabled lock every control', () => {
	const value = group(
		{ field: 'title', operator: 'in', value: ['x'] },
		{ field: 'at', operator: '=', value: '' },
		group({ field: 'body', operator: '=', value: 'y' }),
	);
	const locked = () =>
		[...document.querySelectorAll<HTMLElement>('input, button, textarea, .semi-select, [role="combobox"]')].every(
			(node) =>
				(node as HTMLInputElement).disabled ||
				node.getAttribute('aria-disabled') === 'true' ||
				node.classList.contains('semi-select-disabled'),
		);
	render(<ConditionEditor fields={fields} value={value} readOnly onChange={() => assert.fail('no writes')} />);
	assert.equal(screen.queryByRole('button'), null, 'readOnly hides add/remove');
	assert.ok(locked());
	cleanup();
	render(<ConditionEditor fields={fields} value={value} disabled onChange={() => assert.fail('no writes')} />);
	assert.ok(screen.getAllByRole('button').length > 0, 'disabled keeps the layout');
	assert.ok(locked());
});
test('allowNot: false offers only the two plain group logics in every group', async () => {
	render(
		<ConditionEditor
			fields={fields}
			allowNot={false}
			value={group(group({ field: 'title', operator: '=', value: 'x' }))}
			onChange={() => {}}
		/>,
	);
	assert.equal(screen.getAllByRole('combobox', { name: '条件组逻辑' }).length, 2);
	fireEvent.click(cell('条件组逻辑').querySelector('[role="combobox"]')!);
	assert.deepEqual(
		screen.getAllByRole('option').map((option) => option.textContent),
		['全部满足', '任一满足'],
	);
});
test('add rule and add group (hidden at maxLevels)', async () => {
	const log: ConditionValue[] = [];
	render(<Host log={log} maxLevels={2} initial={group({ field: 'title', operator: '=', value: 'x' })} />);
	fireEvent.click(screen.getByRole('button', { name: /添加条件$/ }));
	assert.deepEqual(log.at(-1)!.rules[1], { field: 'title', operator: '=', value: '' });
	fireEvent.click(screen.getByRole('button', { name: /添加条件组$/ }));
	assert.equal(
		screen.getAllByRole('button', { name: /添加条件组$/ }).length,
		1,
		'only the root offers a group; depth 2 of 2 hides the button',
	);
	assert.equal(screen.getAllByRole('button', { name: /添加条件$/ }).length, 2, 'the nested group can still add rules');
});
test('one Select picks the group logic: each option sets combinator and not', async () => {
	const log: ConditionValue[] = [];
	render(<Host log={log} initial={group({ field: 'title', operator: '=', value: 'x' })} />);
	const box = cell('条件组逻辑');
	assert.equal(box.querySelector('.axc-logic-trigger')?.getAttribute('title'), '任一满足');
	fireEvent.click(box.querySelector('[role="combobox"]')!);
	assert.deepEqual(
		screen.getAllByRole('option').map((option) => option.textContent),
		['全部满足', '任一满足', '不全满足', '都不满足'],
	);
	await pick('全部满足');
	for (const [label, combinator, not] of [
		['不全满足', 'and', true],
		['都不满足', 'or', true],
		['任一满足', 'or', false],
		['全部满足', 'and', false],
	] as const) {
		await choose(cell('条件组逻辑'), label);
		assert.deepEqual([log.at(-1)!.combinator, log.at(-1)!.not], [combinator, not], label);
		assert.equal(cell('条件组逻辑').querySelector('.axc-logic-trigger')?.getAttribute('title'), label);
		assert.equal(cell('条件组逻辑').querySelector('.axc-logic-trigger')?.textContent, label.slice(0, 2));
	}
});
test('adding a rule is disabled when every field is disabled', () => {
	render(
		<ConditionEditor
			fields={[{ name: 'x', label: 'X', disabled: true }]}
			value={group()}
			allowEmpty
			onChange={() => {}}
		/>,
	);
	assert.equal(screen.getByRole('button', { name: /添加条件$/ }).hasAttribute('disabled'), true);
});
test('word lists: Enter commits, blanks and duplicates drop, multi-line paste adds one word per line, tags can be removed', () => {
	const log: ConditionValue[] = [];
	render(
		<Host
			log={log}
			initial={group({ field: 'title', operator: 'in', value: ['a'] }, { field: 'nums', operator: 'in', value: [] })}
		/>,
	);
	const box = cell('标题条件值');
	const typed = input(box);
	fireEvent.change(typed, { target: { value: 'b, c' } });
	fireEvent.keyDown(typed, { key: 'Enter', keyCode: 13 });
	assert.deepEqual(last(log).value, ['a', 'b, c']);
	fireEvent.change(typed, { target: { value: 'a' } });
	fireEvent.keyDown(typed, { key: 'Enter', keyCode: 13 });
	assert.equal(log.length, 1, 'a duplicate is not added');
	fireEvent.paste(typed, { clipboardData: { getData: () => 'd e\n\na\r\nf' } });
	assert.deepEqual(last(log).value, ['a', 'b, c', 'd e', 'f']);
	fireEvent.paste(typed, { clipboardData: { getData: () => 'single line' } });
	assert.equal(log.length, 2, 'single-line paste is left to the input');
	fireEvent.click(box.querySelector('.semi-tag-close')!);
	assert.deepEqual(last(log).value, ['b, c', 'd e', 'f']);
	const numbers = input(cell('编号条件值'));
	fireEvent.change(numbers, { target: { value: '7' } });
	fireEvent.keyDown(numbers, { key: 'Enter', keyCode: 13 });
	fireEvent.change(numbers, { target: { value: 'x' } });
	fireEvent.keyDown(numbers, { key: 'Enter', keyCode: 13 });
	assert.deepEqual(last(log, 1).value, [7, 'x'], 'text that is not a number stays text so validation can report it');
});
test('a broken catalog fails loudly instead of rendering something half-working', () => {
	const bad = [
		{ name: 'n', label: 'N', dataType: 'number', options: [{ value: '1', label: '1' }] },
	] as unknown as ConditionField[];
	const original = console.error;
	console.error = () => {};
	try {
		assert.throws(() => render(<ConditionEditor fields={bad} value={group()} onChange={() => {}} />), TypeError);
	} finally {
		console.error = original;
	}
});
test('nested groups hang off the parent bracket; negation adds no styling', async () => {
	const view = render(<Host initial={{ combinator: 'and', not: false, rules: [group()] }} />);
	await choose(cell('条件组逻辑'), '都不满足');
	const groups = view.container.querySelectorAll('.axc-group');
	assert.equal(groups[0].hasAttribute('data-not'), false);
	assert.equal(groups[0].className, 'axc-group');
	assert.equal(groups[1].parentElement?.className, 'axc-branch axc-subgroup');
	assert.equal(groups[1].closest('.axc-group-items')?.parentElement?.parentElement, groups[0]);
});
test('an empty group is one row with its logic and actions; the bracket appears with the first child', () => {
	const view = render(<Host initial={group(group())} />);
	const nested = view.container.querySelector<HTMLElement>('.axc-subgroup > .axc-group')!;
	const row = nested.querySelector<HTMLElement>(':scope > .axc-group-empty')!;
	assert.equal(nested.querySelector('.axc-group-tree'), null);
	assert.ok(within(row).getByRole('combobox', { name: '条件组逻辑' }));
	assert.ok(row.querySelector('.axc-required'), 'the empty-group marker stays in the row');
	fireEvent.click(within(row).getByRole('button', { name: /添加条件$/ }));
	const filled = view.container.querySelector<HTMLElement>('.axc-subgroup > .axc-group')!;
	assert.equal(filled.querySelector(':scope > .axc-group-empty'), null);
	assert.ok(filled.querySelector(':scope > .axc-group-tree .axc-branch .axc-rule'));
	cleanup();
	render(<ConditionEditor fields={fields} allowEmpty readOnly value={group()} onChange={() => {}} />);
	assert.ok(screen.getByRole('combobox', { name: '条件组逻辑' }), 'a read-only empty root still shows its logic');
	assert.equal(screen.queryByRole('button'), null);
});
test('the logic marker shows locked and invalid states without a raw protocol value', () => {
	const marker = () => document.querySelector<HTMLElement>('.axc-logic-trigger')!;
	render(
		<ConditionEditor
			fields={fields}
			readOnly
			value={group({ field: 'title', operator: '=', value: 'x' })}
			onChange={() => {}}
		/>,
	);
	assert.equal(marker().classList.contains('axc-logic-locked'), true);
	assert.equal(marker().textContent, '任一');
	assert.equal(marker().title, '任一满足');
	cleanup();
	const bad = { combinator: 'xor', not: false, rules: [{ field: 'title', operator: '=', value: 'x' }] };
	render(<ConditionEditor fields={fields} value={bad as unknown as ConditionValue} onChange={() => {}} />);
	assert.equal(marker().textContent, '无效');
	assert.equal(marker().title, '无效组逻辑：{"combinator":"xor","not":false}');
	assert.equal(marker().classList.contains('axc-logic-locked'), false);
});
test('every editor control is named after its role in the rule', () => {
	render(
		<Host
			initial={group(
				{ field: 'title', operator: 'contains', value: '示例' },
				{ field: 'count', operator: 'between', value: [1, 10] },
				{ field: 'on', operator: '=', value: true },
				{ field: 'tag', operator: '=', value: 'x' },
			)}
		/>,
	);
	assert.equal(screen.getAllByRole('combobox', { name: '条件字段' }).length, 4);
	assert.equal(screen.getAllByRole('combobox', { name: '条件操作符' }).length, 4);
	assert.ok(screen.getByRole('combobox', { name: '条件组逻辑' }));
	assert.ok(screen.getByRole('textbox', { name: '标题条件值' }));
	assert.ok(screen.getByRole('textbox', { name: '数量条件值 下限' }));
	assert.ok(screen.getByRole('textbox', { name: '数量条件值 上限' }));
	assert.ok(screen.getByRole('combobox', { name: '启用条件值' }));
	assert.ok(screen.getByRole('combobox', { name: '标签条件值' }));
	// Semi's own fallback name for a select with a value is "selected"; the label must win over it.
	assert.equal(screen.queryAllByRole('combobox', { name: 'selected' }).length, 0);
	assert.equal(screen.queryAllByRole('combobox', { name: '' }).length, 0);
});
