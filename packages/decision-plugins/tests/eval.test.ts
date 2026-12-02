import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { ConditionField } from '@axclogo/uikit/condition';
import { evaluator } from '../../../tests/setup/eval.js';
import { newPluginPlan, registerDecisionPlugins, runPluginDecision } from '../src/runtime.js';
import type { DecisionPlugin, PluginEvaluator, PluginPlan } from '../src/types.js';
// The published Eval build is the evaluator the editor and runtime are written against.
const real: PluginEvaluator = evaluator;
const plugin: DecisionPlugin = {
	id: 'http',
	label: 'HTTP',
	initialConfig: () => ({ url: 'https://example.test' }),
	renderEditor: () => null,
	validate() {},
	async execute(call) {
		return { score: call.input.title === 'Hello World' ? 7 : 3 };
	},
};
const fields: ConditionField[] = [{ name: 'title', label: '标题' }];
const plan = (precondition: PluginPlan['precondition']): PluginPlan => ({
	...newPluginPlan(plugin),
	inputs: { title: 'title' },
	outputs: [{ key: 'score', path: '$.score', type: 'number' }],
	precondition,
	postcondition: { combinator: 'and', not: false, rules: [{ field: 'plugin.score', operator: '>', value: 5 }] },
});
const run = (value: PluginPlan, title: string) =>
	runPluginDecision({
		plan: value,
		catalog: { fields },
		record: { title },
		plugins: registerDecisionPlugins([plugin]),
		evaluator: real,
		signal: new AbortController().signal,
	});
test('the real Eval runs a string containsAny precondition, the plugin and the postcondition', async () => {
	const gated = plan({
		combinator: 'and',
		not: false,
		rules: [{ field: 'title', operator: 'containsAny', value: ['zzz', 'WORLD'] }],
	});
	real.validatePlugin(gated, { fields });
	const hit = await run(gated, 'Hello World');
	assert.equal(hit.status, 'decided');
	assert.equal(hit.status === 'decided' && hit.matched, true);
	assert.equal((await run(gated, 'nothing here')).status, 'skipped');
});
test('without a precondition the postcondition decides on the mapped plugin output', async () => {
	const open = plan(null);
	const low = await run(open, 'other');
	assert.equal(low.status, 'decided');
	assert.equal(low.status === 'decided' && low.matched, false);
});
test('Eval rejects a plan whose output name is not an identifier', () => {
	assert.throws(() =>
		real.validatePlugin({ ...plan(null), outputs: [{ key: 'bad key', path: '$.score', type: 'number' }] }, { fields }),
	);
});
