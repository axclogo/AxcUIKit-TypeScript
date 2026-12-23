import assert from 'node:assert/strict';
import test from 'node:test';
import { evaluator } from '../../../tests/setup/eval.js';
import { conditionCatalogForEval, type ConditionSimulation, type ConditionValue } from '../src/core/index.js';
import { conditionSimulationNodes } from '../src/internal/simulation-view.js';

const fields = [
	{
		name: 'score',
		label: '分数',
		dataType: 'number' as const,
		valueSources: ['value', 'field'] as Array<'value' | 'field'>,
	},
	{
		name: 'threshold',
		label: '阈值',
		dataType: 'number' as const,
		valueSources: ['value', 'field'] as Array<'value' | 'field'>,
	},
	{ name: 'country', label: '国家' },
	{ name: 'status', label: '状态' },
];
const value: ConditionValue = {
	combinator: 'and',
	not: false,
	rules: [
		{ field: 'score', operator: '>=', value: 80 },
		{ field: 'country', operator: '=', value: 'US' },
	],
};
const run = (condition: ConditionValue, record: Record<string, unknown>) =>
	evaluator.simulateCondition(condition, conditionCatalogForEval({ fields }), record, false) as ConditionSimulation;
const valid = run(value, { score: 90, country: 'US' });
const group = (result: ConditionSimulation) => {
	if (result.trace.kind !== 'group') throw new Error('expected group');
	return result.trace;
};

test('indexes real Eval results and rejects every structural mismatch with TypeError', () => {
	assert.equal(conditionSimulationNodes(value, valid).size, 3);
	const cases: Array<[string, (result: ConditionSimulation) => void]> = [
		[
			'missing path',
			(result) => {
				result.trace.path = ['rules', 9];
			},
		],
		[
			'wrong root result',
			(result) => {
				result.matched = !result.matched;
			},
		],
		[
			'group logic',
			(result) => {
				group(result).combinator = 'or';
			},
		],
		[
			'negation metadata',
			(result) => {
				group(result).negated = true;
			},
		],
		[
			'negation result',
			(result) => {
				group(result).rawMatched = false;
			},
		],
		[
			'group result',
			(result) => {
				group(result).rawMatched = false;
				group(result).matched = false;
			},
		],
		[
			'short-circuit position',
			(result) => {
				group(result).shortCircuitAt = 99;
			},
		],
		[
			'missing child',
			(result) => {
				group(result).children.pop();
			},
		],
		[
			'child order',
			(result) => {
				group(result).children.reverse();
			},
		],
		[
			'skip reason',
			(result) => {
				group(result).shortCircuitAt = 0;
				group(result).children[1] = { kind: 'skipped', path: ['rules', 1], reason: 'orShortCircuit' };
			},
		],
		[
			'rule metadata',
			(result) => {
				const child = group(result).children[0];
				if (child.kind === 'rule') child.field = 'threshold';
			},
		],
		[
			'rule path names group',
			(result) => {
				result.decisiveRules = [{ path: [], matched: true }];
			},
		],
		[
			'missing decisive path',
			(result) => {
				result.decisiveRules = [{ path: ['rules', 8], matched: true }];
			},
		],
		[
			'decisive result',
			(result) => {
				result.decisiveRules[0].matched = !result.decisiveRules[0].matched;
			},
		],
		[
			'root skipped',
			(result) => {
				result.trace = { kind: 'skipped', path: [], reason: 'andShortCircuit' };
			},
		],
	];
	for (const [name, mutate] of cases) {
		const result = structuredClone(valid);
		mutate(result);
		assert.throws(() => conditionSimulationNodes(value, result), TypeError, name);
	}
	const duplicate = structuredClone(valid);
	duplicate.decisiveRules = [duplicate.decisiveRules[0], duplicate.decisiveRules[0]];
	assert.throws(() => conditionSimulationNodes(value, duplicate), TypeError);
	const reordered = structuredClone(valid);
	reordered.decisiveRules.reverse();
	assert.throws(() => conditionSimulationNodes(value, reordered), TypeError);
	const stopped = run(value, { score: 70, country: 'CN' });
	const wrongStop = structuredClone(stopped);
	group(wrongStop).shortCircuitAt = 1;
	assert.throws(() => conditionSimulationNodes(value, wrongStop), TypeError);
	const nonDecisive = structuredClone(stopped);
	nonDecisive.decisiveRules = [{ path: ['rules', 1], matched: true }];
	assert.throws(() => conditionSimulationNodes(value, nonDecisive), TypeError);
});

test('real Eval short-circuit, negation, field-reference and null traces match their conditions', () => {
	const shortCircuit = run(value, { score: 70, country: 'CN' });
	assert.equal(group(shortCircuit).shortCircuitAt, 0);
	assert.equal(group(shortCircuit).children[1].kind, 'skipped');
	conditionSimulationNodes(value, shortCircuit);
	const orValue: ConditionValue = {
		combinator: 'or',
		not: false,
		rules: [
			{ field: 'country', operator: '=', value: 'US' },
			{ field: 'score', operator: '>=', value: 80 },
		],
	};
	const orResult = run(orValue, { country: 'US', score: 0 });
	assert.equal(group(orResult).children[1].kind, 'skipped');
	conditionSimulationNodes(orValue, orResult);
	const notValue: ConditionValue = {
		combinator: 'or',
		not: true,
		rules: [
			{ field: 'country', operator: '=', value: 'US' },
			{ field: 'score', operator: '>=', value: 80 },
		],
	};
	const notResult = run(notValue, { country: 'US', score: 0 });
	assert.equal(group(notResult).rawMatched, true);
	assert.equal(group(notResult).matched, false);
	conditionSimulationNodes(notValue, notResult);
	const reference: ConditionValue = {
		combinator: 'and',
		not: false,
		rules: [{ field: 'score', operator: '>=', value: 'threshold', valueSource: 'field' }],
	};
	conditionSimulationNodes(reference, run(reference, { score: 90, threshold: 80 }));
	const nullValue: ConditionValue = {
		combinator: 'and',
		not: false,
		rules: [{ field: 'status', operator: 'null', value: null }],
	};
	conditionSimulationNodes(nullValue, run(nullValue, { status: null }));
	const nested: ConditionValue = {
		combinator: 'and',
		not: false,
		rules: [{ combinator: 'or', not: false, rules: [{ field: 'country', operator: '=', value: 'US' }] }],
	};
	const nestedResult = run(nested, { country: 'US' });
	conditionSimulationNodes(nested, nestedResult);
	const mismatch = structuredClone(nestedResult);
	Object.assign(group(mismatch).children[0], { kind: 'rule', field: 'country', operator: '=' });
	assert.throws(() => conditionSimulationNodes(nested, mismatch), TypeError);
});
