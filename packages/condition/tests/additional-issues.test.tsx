import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';
import { cleanup, render } from '@testing-library/react';
import { ConditionAssist, ConditionEditor, type ConditionValue } from '../src/index.js';
import { cell, hover, invalid, rows } from './controls.js';

afterEach(cleanup);
const fields = [
	{
		name: 'left',
		label: '左字段',
		dataType: 'number' as const,
		valueSources: ['value', 'field'] as Array<'value' | 'field'>,
	},
	{
		name: 'right',
		label: '右字段',
		dataType: 'number' as const,
		valueSources: ['value', 'field'] as Array<'value' | 'field'>,
	},
];
const value: ConditionValue = {
	combinator: 'and',
	not: false,
	rules: [{ field: 'left', operator: '>=', value: 'right', valueSource: 'field' }],
};

test('host issues annotate every rule control and the group alongside built-in issues', async () => {
	const view = render(
		<ConditionEditor
			fields={fields}
			value={value}
			onChange={() => {}}
			additionalIssues={[
				{ code: 'host.field', path: ['rules', 0, 'field'], message: '字段不可用' },
				{ code: 'toString', path: ['rules', 0, 'field'] },
				{ code: 'unknownKey', path: ['rules', 0, 'field'] },
				{ code: 'host.operator', path: ['rules', 0, 'operator'], message: '运算符不可用' },
				{ code: 'host.source', path: ['rules', 0, 'valueSource'], message: '来源不可用' },
				{ code: 'fieldRefInvalid', path: ['rules', 0, 'value'] },
				{ code: 'host.value', path: ['rules', 0, 'value'], message: '引用不可用' },
				{ code: 'host.group', path: ['not'], message: '分组不可用' },
			]}
		/>,
	);
	const checks: Array<[string, string]> = [
		['条件字段', '字段不可用'],
		['条件操作符', '运算符不可用'],
		['值来源', '来源不可用'],
		['比较字段', '引用不可用'],
		['条件组逻辑', '分组不可用'],
	];
	for (const [name, message] of checks) {
		const box = cell(name, rows()[0].closest('.axc-group') as HTMLElement);
		assert.equal(invalid(box), true, name);
		await hover(box);
		assert.match(document.body.textContent!, new RegExp(message), name);
		if (name === '条件字段') {
			assert.match(document.body.textContent!, /toString/);
			assert.match(document.body.textContent!, /unknownKey/);
		}
	}
	const valueBox = cell('比较字段', rows()[0]);
	await hover(valueBox);
	assert.match(document.body.textContent!, /请选择类型相同且可用的字段/);
	assert.match(document.body.textContent!, /引用不可用/);
	assert.equal(view.container.querySelector('.axc-condition')?.getAttribute('additionalIssues'), null);
});

test('unknown paths fall back to the nearest visible rule or group without changing the value', async () => {
	const changes: unknown[] = [];
	const view = render(
		<ConditionEditor
			fields={fields}
			value={value}
			onChange={(next) => changes.push(next)}
			additionalIssues={[
				{ code: 'missing.control', path: ['rules', 0, 'missing'], message: '规则上级' },
				{ code: 'missing.rule', path: ['rules', 99, 'field'], message: '分组上级' },
				{ code: 'missing.value', path: ['rules', 0, 'value', 'deep'], message: '值上级' },
			]}
		/>,
	);
	assert.equal(invalid(cell('条件字段', rows()[0])), true);
	assert.equal(invalid(cell('比较字段', rows()[0])), true);
	await hover(cell('条件字段', rows()[0]));
	assert.match(document.body.textContent!, /规则上级/);
	const marker = view.container.querySelector('.axc-group > .axc-group-actions .axc-required')!;
	assert.match(marker.getAttribute('aria-label')!, /分组上级/);
	assert.deepEqual(changes, []);
});

test('ConditionAssist forwards host issues to its editor and not to its candidate preview', () => {
	const view = render(
		<ConditionAssist
			fields={fields}
			value={value}
			onChange={() => {}}
			assist={{ models: [], generate: () => Promise.resolve({}) }}
			additionalIssues={[{ code: 'host', path: ['rules', 0, 'field'], message: '宿主问题' }]}
		/>,
	);
	assert.equal(invalid(cell('条件字段', rows()[0])), true);
	assert.equal(view.container.querySelector('.axc-condition-assist')?.getAttribute('additionalIssues'), null);
});
