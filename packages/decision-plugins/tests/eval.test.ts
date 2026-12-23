import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { ConditionField } from '@axclogo/uikit/condition';
import { evaluator } from '../../../tests/setup/eval.js';
import { newPluginPlan, indexDecisionPlugins, runPluginDecision, runPluginReport } from '../src/runtime.js';
import { createPluginEvaluator } from '../src/eval.js';
import type { DecisionPlugin, PluginPlan } from '../src/types.js';
// The complete local Eval package is the evaluator the editor and runtime are written against.
const real = createPluginEvaluator(evaluator);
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
		plugins: indexDecisionPlugins([plugin]),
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

test('output paths accept only the supported JSONPath subset and preserve falsy values', () => {
	const output = (path: string) => [{ key: 'value', path, type: 'number' as const }];
	assert.deepEqual(real.projectPluginOutputs('p', output('$'), 0), { value: 0 });
	assert.deepEqual(real.projectPluginOutputs('p', output('$.score'), { score: 0 }), { value: 0 });
	assert.deepEqual(
		real.projectPluginOutputs(
			'p',
			output('$[12]'),
			Array.from({ length: 13 }, (_, index) => (index === 12 ? 0 : 1)),
		),
		{ value: 0 },
	);
	assert.deepEqual(real.projectPluginOutputs('p', [{ key: 'value', path: '$', type: 'boolean' }], false), {
		value: false,
	});
	assert.deepEqual(real.projectPluginOutputs('p', [{ key: 'value', path: '$', type: 'string' }], ''), { value: '' });
	for (const path of ['$.*', '$..score', '$["score"]', '$[-1]', '$[01]'])
		assert.throws(() =>
			real.validatePlugin({ ...plan(null), outputs: [{ key: 'value', path, type: 'number' }] }, { fields }),
		);
});

test('field queries include both plugin phases, input bindings and field-reference targets in order', () => {
	const catalog = {
		fields: [
			fields[0],
			{ name: 'minimum', label: 'Minimum', dataType: 'number' as const },
			{ name: 'active', label: 'Active', dataType: 'boolean' as const },
		],
	};
	const value: PluginPlan = {
		...plan({ combinator: 'and', not: false, rules: [{ field: 'minimum', operator: '>=', value: 0 }] }),
		inputs: { title: 'title', active: 'active' },
		postcondition: {
			combinator: 'and',
			not: false,
			rules: [
				{ field: 'plugin.score', operator: '>=', valueSource: 'field', value: 'minimum' },
				{ field: 'title', operator: 'notNull', value: null },
			],
		},
	};
	assert.deepEqual(real.conditionFields(value.precondition!, catalog, false), ['minimum']);
	assert.deepEqual(real.pluginFields(value, catalog), ['minimum', 'active', 'title']);
	assert.throws(() => real.pluginFields({ ...value, inputs: { title: 'missing' } }, catalog));
});

test('AI reports keep raw non-JSON text, project valid JSON and reject missing outputs', async () => {
	const ai: DecisionPlugin = {
		id: 'ai',
		label: 'AI',
		initialConfig: () => ({}),
		renderEditor: () => null,
		validate() {},
		async execute() {
			return 'hello world';
		},
	};
	const value: PluginPlan = {
		...newPluginPlan(ai),
		inputs: {},
		outputs: [{ key: 'score', path: '$.score', type: 'number' }],
		postcondition: {
			combinator: 'and',
			not: false,
			rules: [{ field: 'plugin.text', operator: 'contains', value: 'hello' }],
		},
	};
	const run = (text: string) =>
		runPluginReport({
			plan: value,
			catalog: { fields: [] },
			record: {},
			plugins: indexDecisionPlugins([{ ...ai, execute: async () => text }]),
			evaluator: real,
			signal: new AbortController().signal,
		});
	const raw = await run('hello world');
	assert.equal(raw.status, 'decided');
	assert.equal(raw.status === 'decided' && raw.matched, true);
	assert.deepEqual(raw.status === 'decided' ? raw.outputs : null, { text: 'hello world' });
	const json = await run('{"score":90}');
	assert.deepEqual(json.status === 'decided' ? json.outputs : null, { text: '{"score":90}', score: 90 });
	await assert.rejects(run('{"text":"hello"}'));
});

test('plugin execution failures stay structured and are not converted to a negative match', async () => {
	const cause = new Error('plugin exploded');
	await assert.rejects(
		runPluginReport({
			plan: plan(null),
			catalog: { fields },
			record: { title: 'Hello' },
			plugins: indexDecisionPlugins([
				{
					...plugin,
					execute: async () => {
						throw cause;
					},
				},
			]),
			evaluator: real,
			signal: new AbortController().signal,
		}),
		(error) => error instanceof AggregateError && error.cause === cause,
	);
});

test('evidence failure after a plugin reply propagates without retrying the plugin side effect', async () => {
	let executions = 0;
	const cause = new Error('snapshot store failed');
	await assert.rejects(
		runPluginReport({
			plan: plan(null),
			catalog: { fields },
			record: { title: 'Hello' },
			plugins: indexDecisionPlugins([
				{
					...plugin,
					execute: async () => {
						executions++;
						return { score: 90 };
					},
				},
			]),
			evaluator: real,
			signal: new AbortController().signal,
			onEvidence: () => {
				throw cause;
			},
		}),
		(error) => error === cause,
	);
	assert.equal(executions, 0);
	let afterReply = 0;
	await assert.rejects(
		runPluginReport({
			plan: plan(null),
			catalog: { fields },
			record: { title: 'Hello' },
			plugins: indexDecisionPlugins([
				{
					...plugin,
					execute: async () => {
						afterReply++;
						return { score: 90 };
					},
				},
			]),
			evaluator: real,
			signal: new AbortController().signal,
			onEvidence: (evidence) => {
				if (evidence.input && typeof evidence.input === 'object' && 'reply' in evidence.input && evidence.input.reply)
					throw cause;
			},
		}),
		(error) => error === cause,
	);
	assert.equal(afterReply, 1);
});

test('reportPlugin validates request correlation and emits succeeded/failed report evidence', () => {
	const value = plan(null);
	const catalog = { fields };
	const record = { title: 'Hello' };
	const snapshots: Parameters<NonNullable<Parameters<typeof real.reportPlugin>[4]>>[0][] = [];
	const need = real.reportPlugin(value, catalog, record, undefined, (evidence) => snapshots.push(evidence));
	assert.equal(need.status, 'needPlugin');
	assert.equal(snapshots[0].kind, 'plugin');
	const input = snapshots[0].input;
	if (input === null || typeof input !== 'object' || Array.isArray(input))
		throw new TypeError('Expected evidence input object');
	assert.equal(input.operation, 'report');
	assert.equal(snapshots[0].outcome.status, 'succeeded');
	let mismatch: unknown;
	try {
		real.reportPlugin(value, catalog, record, { status: 'ok', requestId: 'wrong', result: { score: 90 } });
	} catch (error) {
		mismatch = error;
	}
	assert.equal((mismatch as { kind: string }).kind, 'decisionInvalid');
	assert.equal((mismatch as { issues: Array<{ code: string }> }).issues[0].code, 'requestMismatch');
	const failures: unknown[] = [];
	assert.throws(() =>
		real.reportPlugin(
			{ ...value, outputs: [{ key: 'bad key', path: '$.score', type: 'number' }] },
			catalog,
			record,
			undefined,
			(evidence) => failures.push(evidence),
		),
	);
	assert.equal(failures.length, 1);
	const failure = failures[0] as { outcome: { status: string; error: { kind: string } } };
	assert.equal(failure.outcome.status, 'failed');
	assert.equal(failure.outcome.error.kind, 'decisionInvalid');
	const cause = new Error('evidence failed');
	assert.throws(
		() =>
			real.reportPlugin(value, catalog, record, undefined, () => {
				throw cause;
			}),
		(error) => error === cause,
	);
});
