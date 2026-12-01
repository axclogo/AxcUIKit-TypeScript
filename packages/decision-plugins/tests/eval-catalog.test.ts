import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import type { ConditionField } from '@axclogo/uikit/condition';
import { newPluginPlan, registerDecisionPlugins, runPluginDecision } from '../src/runtime.js';
import type { DecisionPlugin, PluginEvaluator, PluginPlan } from '../src/types.js';
const wasm = new URL('../../../demo/dist/eval/axc_eval_wasm_bg.wasm', import.meta.url);
test(
	'runPluginDecision lets the real Eval run a string containsAny precondition',
	{ skip: !existsSync(wasm) },
	async () => {
		const evalApi = (await import(
			new URL('../../../demo/dist/eval/axc_eval_wasm.js', import.meta.url).href
		)) as PluginEvaluator & {
			initSync: (input: { module: Buffer }) => unknown;
		};
		evalApi.initSync({ module: readFileSync(wasm) });
		const plugin: DecisionPlugin = {
			id: 'http',
			label: 'HTTP',
			initialConfig: () => ({ url: 'https://example.test' }),
			renderEditor: () => null,
			validate() {},
			async execute() {
				return { score: 7 };
			},
		};
		const fields: ConditionField[] = [{ name: 'title', label: 'Title' }];
		const plan: PluginPlan = {
			...newPluginPlan(plugin),
			inputs: { title: 'title' },
			outputs: [{ key: 'score', path: '$.score', type: 'number' }],
			precondition: {
				combinator: 'and',
				not: false,
				rules: [{ field: 'title', operator: 'containsAny', value: ['zzz', 'WORLD'] }],
			},
			postcondition: { combinator: 'and', not: false, rules: [{ field: 'plugin.score', operator: '>', value: 5 }] },
		};
		const run = (title: string) =>
			runPluginDecision({
				plan,
				catalog: { fields },
				record: { title },
				plugins: registerDecisionPlugins([plugin]),
				evaluator: evalApi,
				signal: new AbortController().signal,
			});
		const hit = await run('Hello World');
		assert.equal(hit.status, 'decided');
		assert.equal(hit.status === 'decided' && hit.matched, true);
		assert.equal((await run('nothing here')).status, 'skipped');
	},
);
