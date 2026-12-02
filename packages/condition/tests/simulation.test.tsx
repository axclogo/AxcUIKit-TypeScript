import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';
import { useState } from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import {
	AxcConditionSimulator,
	evaluationCatalog,
	type AxcConditionEvidence,
	type AxcConditionSample,
	type AxcConditionSimulation,
	type AxcConditionSimulationExecutor,
	type AxcConditionValue,
	type ConditionField,
} from '../src/index.js';
import { cell, choose } from './controls.js';

afterEach(cleanup);

const fields: ConditionField[] = [
	{ name: 'score', label: '分数', dataType: 'number' },
	{ name: 'country', label: '国家' },
	{ name: 'vip', label: '会员', dataType: 'boolean' },
	{ name: 'status', label: '状态', dataType: 'enum', values: [{ value: 'active', label: '启用' }] },
];
const condition: AxcConditionValue = {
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
const samples: AxcConditionSample[] = [
	{ id: 'one', label: '记录一', record: { score: 90, country: 'US', vip: true, status: 'active' } },
	{ id: 'two', label: '记录二', record: { score: 70, country: 'CN', vip: false, status: 'active' } },
];
const blocked: AxcConditionSimulation = {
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
	simulate: AxcConditionSimulationExecutor;
	value?: AxcConditionValue;
	onEvidence?: (evidence: AxcConditionEvidence) => void;
	onResult?: (result: AxcConditionSimulation, sample: AxcConditionSample) => void;
	onError?: (error: unknown, sample: AxcConditionSample) => void;
}) {
	const [selected, setSelected] = useState<string | null>('one');
	return (
		<AxcConditionSimulator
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
	const evidence: AxcConditionEvidence = {
		snapshotId: 'snapshot',
		kind: 'condition',
		input: { operation: 'simulate' },
		outcome: { status: 'succeeded', result: blocked },
	};
	const seenEvidence: AxcConditionEvidence[] = [];
	const results: Array<[AxcConditionSimulation, AxcConditionSample]> = [];
	const simulate: AxcConditionSimulationExecutor = (...args) => {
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
	assert.deepEqual(calls[0][1], evaluationCatalog({ fields, maxLevels: undefined, allowNot: undefined }));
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
	const value: AxcConditionValue = {
		combinator: 'or',
		not: false,
		rules: [condition.rules[0], condition.rules[1]],
	};
	const result: AxcConditionSimulation = {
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
	const failures: Array<[unknown, AxcConditionSample]> = [];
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
		<AxcConditionSimulator
			fields={fields}
			value={condition}
			samples={[]}
			selectedSampleId={null}
			simulate={simulate}
		/>,
	);
	assert.ok(cell('模拟数据').querySelector('.semi-select-disabled'));
	assert.equal(screen.getByRole('button').hasAttribute('disabled'), true);
	rerender(
		<AxcConditionSimulator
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
	assert.throws(
		() =>
			render(
				<AxcConditionSimulator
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
				<AxcConditionSimulator
					fields={fields}
					value={condition}
					samples={[{ ...samples[0], id: '' }]}
					selectedSampleId={null}
					simulate={simulate}
				/>,
			),
		/ids must not be empty/,
	);
});
