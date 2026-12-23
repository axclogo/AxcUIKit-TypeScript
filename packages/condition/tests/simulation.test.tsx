import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';
import { useState } from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import {
	ConditionSimulator,
	conditionCatalogForEval,
	type ConditionEvidence,
	type ConditionSample,
	type ConditionSimulation,
	type ConditionSimulationExecutor,
	type ConditionValue,
	type ConditionField,
} from '../src/index.js';
import { cell, choose } from './controls.js';

afterEach(cleanup);

const fields: ConditionField[] = [
	{ name: 'score', label: '分数', dataType: 'number' },
	{ name: 'country', label: '国家' },
	{ name: 'vip', label: '会员', dataType: 'boolean' },
	{ name: 'status', label: '状态', dataType: 'enum', options: [{ value: 'active', label: '启用' }] },
];
const condition: ConditionValue = {
	combinator: 'and',
	not: false,
	rules: [
		{ field: 'score', operator: '>=', value: 80 },
		{
			combinator: 'or',
			not: true,
			rules: [
				{ field: 'country', operator: '=', value: 'US' },
				{ field: 'vip', operator: '=', value: true },
			],
		},
		{ field: 'status', operator: '=', value: 'active' },
	],
};
const samples: ConditionSample[] = [
	{ id: 'one', label: '记录一', record: { score: 90, country: 'US', vip: true, status: 'active' } },
	{ id: 'two', label: '记录二', record: { score: 70, country: 'CN', vip: false, status: 'active' } },
];
const blocked: ConditionSimulation = {
	matched: false,
	trace: {
		kind: 'group',
		path: [],
		combinator: 'and',
		negated: false,
		rawMatched: false,
		matched: false,
		shortCircuitAt: 1,
		children: [
			{ kind: 'rule', path: ['rules', 0], field: 'score', operator: '>=', matched: true },
			{
				kind: 'group',
				path: ['rules', 1],
				combinator: 'or',
				negated: true,
				rawMatched: true,
				matched: false,
				shortCircuitAt: 0,
				children: [
					{ kind: 'rule', path: ['rules', 1, 'rules', 0], field: 'country', operator: '=', matched: true },
					{ kind: 'skipped', path: ['rules', 1, 'rules', 1], reason: 'orShortCircuit' },
				],
			},
			{ kind: 'skipped', path: ['rules', 2], reason: 'andShortCircuit' },
		],
	},
	decisiveRules: [{ path: ['rules', 1, 'rules', 0], matched: true }],
};

function Controlled({
	simulate,
	value = condition,
	onEvidence,
	onResult,
	onError,
}: {
	simulate: ConditionSimulationExecutor;
	value?: ConditionValue;
	onEvidence?: (evidence: ConditionEvidence) => void;
	onResult?: (result: ConditionSimulation, sample: ConditionSample) => void;
	onError?: (error: unknown, sample: ConditionSample) => void;
}) {
	const [selected, setSelected] = useState<string | null>('one');
	return (
		<ConditionSimulator
			fields={fields}
			value={value}
			samples={samples}
			selectedSampleId={selected}
			onSelectedSampleIdChange={setSelected}
			simulate={simulate}
			onEvidence={onEvidence}
			onResult={onResult}
			onError={onError}
		/>
	);
}

test('runs @axclogo/eval with the selected record and shows the decisive rule and exact short-circuit trace', async () => {
	const calls: unknown[][] = [];
	const evidence: ConditionEvidence = {
		snapshotId: 'snapshot',
		kind: 'condition',
		input: {
			operation: 'simulate',
			condition,
			catalog: conditionCatalogForEval({ fields }),
			record: samples[0].record,
			allowEmpty: false,
		},
		outcome: { status: 'succeeded', result: blocked },
	};
	const seenEvidence: ConditionEvidence[] = [];
	const results: Array<[ConditionSimulation, ConditionSample]> = [];
	const simulate: ConditionSimulationExecutor = (...args) => {
		calls.push(args);
		args[4]?.(evidence);
		return blocked;
	};
	render(
		<Controlled
			simulate={simulate}
			onEvidence={(item) => seenEvidence.push(item)}
			onResult={(result, sample) => results.push([result, sample])}
		/>,
	);
	fireEvent.click(screen.getByRole('button', { name: '模拟执行' }));
	assert.equal(calls.length, 1);
	assert.equal(calls[0][0], condition);
	assert.deepEqual(calls[0][1], {
		...conditionCatalogForEval({ fields }),
		maxLevels: undefined,
		allowNot: undefined,
	});
	const evalFields = (calls[0][1] as unknown as { fields: Array<Record<string, unknown>> }).fields;
	assert.equal(Object.hasOwn(evalFields[3], 'options'), false);
	assert.deepEqual(evalFields[3].values, fields[3].options);
	assert.equal(Object.hasOwn(fields[3], 'values'), false);
	assert.equal(calls[0][2], samples[0].record);
	assert.equal(calls[0][3], false);
	assert.deepEqual(seenEvidence, [evidence]);
	assert.deepEqual(results, [[blocked, samples[0]]]);
	assert.ok(screen.getByText('条件未通过'));
	const text = document.body.textContent ?? '';
	assert.match(text, /决定结果的条件/);
	assert.match(text, /国家 · 等于 · 通过/);
	assert.match(text, /都不满足 · 拦截/);
	assert.match(text, /在第 2 个子条件处停止/);
	assert.match(text, /前面的“或”条件已通过，未执行/);
	assert.match(text, /前面的“且”条件已拦截，未执行/);
	await choose(cell('模拟数据'), '记录二');
	assert.equal(screen.queryByText('条件未通过'), null, 'changing the selected record hides the stale result');
	fireEvent.click(screen.getByRole('button', { name: '模拟执行' }));
	assert.equal(calls[1][2], samples[1].record);
});
test('shows successful empty and skipped-group traces without inventing decisive rules', () => {
	const value: ConditionValue = {
		combinator: 'or',
		not: false,
		rules: [condition.rules[0], condition.rules[1]],
	};
	const result: ConditionSimulation = {
		matched: true,
		trace: {
			kind: 'group',
			path: [],
			combinator: 'or',
			negated: false,
			rawMatched: true,
			matched: true,
			children: [
				{ kind: 'rule', path: ['rules', 0], field: 'score', operator: '>=', matched: true },
				{ kind: 'skipped', path: ['rules', 1], reason: 'orShortCircuit' },
			],
		},
		decisiveRules: [],
	};
	render(<Controlled value={value} simulate={() => result} />);
	fireEvent.click(screen.getByRole('button', { name: '模拟执行' }));
	assert.ok(screen.getByText('条件通过'));
	assert.match(document.body.textContent ?? '', /无需执行具体条件即可确定结果/);
	assert.match(document.body.textContent ?? '', /条件组 · 前面的“或”条件已通过，未执行/);
});

test('surfaces evaluator failures and forwards the original thrown value', () => {
	const failures: Array<[unknown, ConditionSample]> = [];
	const structured = { kind: 'recordType', field: 'score', expected: 'number' };
	const { rerender } = render(
		<Controlled
			simulate={() => {
				throw structured;
			}}
			onError={(error, sample) => failures.push([error, sample])}
		/>,
	);
	fireEvent.click(screen.getByRole('button', { name: '模拟执行' }));
	assert.ok(screen.getByText(/"kind":"recordType"/));
	assert.deepEqual(failures, [[structured, samples[0]]]);

	rerender(
		<Controlled
			simulate={() => {
				throw new Error('WASM unavailable');
			}}
		/>,
	);
	fireEvent.click(screen.getByRole('button', { name: '模拟执行' }));
	assert.ok(screen.getByText('模拟执行失败：WASM unavailable'));

	rerender(
		<Controlled
			simulate={() => {
				throw undefined;
			}}
		/>,
	);
	fireEvent.click(screen.getByRole('button', { name: '模拟执行' }));
	assert.ok(screen.getByText('模拟执行失败：undefined'));
});

test('keeps selection controlled, represents missing samples explicitly, and rejects ambiguous ids', () => {
	const simulate = () => blocked;
	const { rerender } = render(
		<ConditionSimulator fields={fields} value={condition} samples={[]} selectedSampleId={null} simulate={simulate} />,
	);
	assert.ok(cell('模拟数据').querySelector('.semi-select-disabled'));
	assert.equal(screen.getByRole('button').hasAttribute('disabled'), true);
	rerender(
		<ConditionSimulator
			fields={fields}
			value={condition}
			samples={samples}
			selectedSampleId="missing"
			onSelectedSampleIdChange={() => {}}
			simulate={simulate}
			disabled
		/>,
	);
	assert.ok(cell('模拟数据').querySelector('.semi-select-disabled'));
	assert.ok(screen.getByText('无效模拟数据：missing'));
	assert.equal(screen.getByRole('button').hasAttribute('disabled'), true);
	// React logs expected render failures; suppress only these assertions, not test warnings globally.
	const original = console.error;
	console.error = () => {};
	try {
		assert.throws(
			() =>
				render(
					<ConditionSimulator
						fields={fields}
						value={condition}
						samples={[samples[0], { ...samples[1], id: 'one' }]}
						selectedSampleId="one"
						simulate={simulate}
					/>,
				),
			/Duplicate condition simulation sample id "one"/,
		);
		assert.throws(
			() =>
				render(
					<ConditionSimulator
						fields={fields}
						value={condition}
						samples={[{ ...samples[0], id: '' }]}
						selectedSampleId={null}
						simulate={simulate}
					/>,
				),
			/ids must not be empty/,
		);
	} finally {
		console.error = original;
	}
});
