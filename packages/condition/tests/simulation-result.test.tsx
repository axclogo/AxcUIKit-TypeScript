import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { evaluator } from '../../../tests/setup/eval.js';
import {
	ConditionSimulationResult,
	ConditionSimulator,
	conditionCatalogForEval,
	type ConditionField,
	type ConditionSimulation,
	type ConditionValue,
} from '../src/index.js';

afterEach(cleanup);
const fields: ConditionField[] = [
	{ name: 'score', label: '分数', dataType: 'number', valueSources: ['value', 'field'] },
	{ name: 'threshold', label: '阈值', dataType: 'number', valueSources: ['value', 'field'] },
	{ name: 'country', label: '国家' },
	{ name: 'status', label: '状态' },
];
const value: ConditionValue = {
	combinator: 'and',
	not: false,
	rules: [
		{ field: 'score', operator: '>=', value: 'threshold', valueSource: 'field' },
		{ field: 'country', operator: '=', value: 'US' },
		{ field: 'status', operator: 'null', value: null },
	],
};
const record = { score: 90, threshold: 80, country: 'US', status: null };
const result = evaluator.simulateCondition(
	value,
	conditionCatalogForEval({ fields }),
	record,
	false,
) as ConditionSimulation;

test('read-only results use real Eval traces and show fixed, referenced and empty record values', () => {
	const view = render(<ConditionSimulationResult fields={fields} value={value} result={result} record={record} />);
	const text = view.container.textContent!;
	assert.match(text, /左值：90 · 右值：80/);
	assert.match(text, /左值："US" · 右值："US"/);
	assert.match(text, /左值：null · 右值：null/);
	assert.match(text, /决定结果的条件/);
	assert.match(text, /执行轨迹/);
	assert.equal(view.container.querySelectorAll('button,input,select').length, 0);
	assert.equal(view.container.querySelector('.axc-result') !== null, true);
});

test('read-only results without a record show rules only and match the simulator result body', () => {
	const view = render(<ConditionSimulationResult fields={fields} value={value} result={result} />);
	assert.doesNotMatch(view.container.textContent!, /左值|右值/);
	const simulator = render(
		<ConditionSimulator
			fields={fields}
			value={value}
			samples={[{ id: 'one', label: '记录', record }]}
			selectedSampleId="one"
			simulate={evaluator.simulateCondition}
		/>,
	);
	fireEvent.click(screen.getByRole('button', { name: '模拟执行' }));
	assert.equal(
		view.container.querySelector('.axc-result')?.textContent,
		simulator.container.querySelector('.axc-result')?.textContent,
	);
});

test('negated groups show raw and final results and short-circuited rules stay unexecuted', () => {
	const condition: ConditionValue = {
		combinator: 'or',
		not: true,
		rules: [
			{ field: 'country', operator: '=', value: 'US' },
			{ field: 'score', operator: '>=', value: 80 },
		],
	};
	const simulation = evaluator.simulateCondition(
		condition,
		conditionCatalogForEval({ fields }),
		record,
		false,
	) as ConditionSimulation;
	const view = render(
		<ConditionSimulationResult fields={fields} value={condition} result={simulation} record={record} />,
	);
	assert.match(view.container.textContent!, /取反前：通过 · 取反后：拦截/);
	assert.match(view.container.textContent!, /未执行/);
	const withoutRecord = render(<ConditionSimulationResult fields={fields} value={condition} result={simulation} />);
	assert.match(withoutRecord.container.textContent!, /取反前：通过 · 取反后：拦截/);
	assert.doesNotMatch(withoutRecord.container.textContent!, /左值|右值/);
});

test('a result whose path does not exist throws TypeError instead of rendering a partial trace', () => {
	const mismatch = structuredClone(result);
	mismatch.trace.path = ['rules', 99];
	assert.throws(() => render(<ConditionSimulationResult fields={fields} value={value} result={mismatch} />), TypeError);
});
