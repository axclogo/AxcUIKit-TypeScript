import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';
import { useState } from 'react';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import {
	PluginDecisionEditor,
	newPluginPlan,
	type DecisionPlugin,
	type PluginEvaluator,
	type PluginPlan,
} from '../src/index.js';

afterEach(cleanup);
const catalog = { fields: [{ name: 'minimum', label: 'Minimum', dataType: 'number' as const }] };
const postcondition: PluginPlan['postcondition'] = {
	combinator: 'and',
	not: false,
	rules: [{ field: 'plugin.score', operator: '>=', value: 80 }],
};
function setup() {
	const calls: string[] = [];
	const plugin: DecisionPlugin = {
		id: 'test',
		label: 'Test',
		initialConfig: () => ({ endpoint: 'a' }),
		requireTest: true,
		renderEditor: (p) => (
			<input
				aria-label="Endpoint"
				value={String(p.config.endpoint)}
				onChange={(e) => p.onChange({ endpoint: e.target.value })}
			/>
		),
		validate() {
			calls.push('validate');
		},
		async execute() {
			calls.push('execute');
			return { score: 90 };
		},
	};
	const evaluator: PluginEvaluator = {
		conditionFields: () => [],
		pluginFields: () => [],
		reportPlugin: () => {
			throw new TypeError('Not used in this test');
		},
		pluginInput: () => ({}),
		validatePlugin() {
			calls.push('validatePlan');
		},
		projectPluginOutputs: () => ({ score: 90 }),
		evaluatePlugin: () => {
			throw new Error('evaluation must not run');
		},
	};
	const plan: PluginPlan = {
		...newPluginPlan(plugin),
		inputs: { minimum: 'minimum' },
		precondition: { combinator: 'and', not: false, rules: [{ field: 'minimum', operator: '>=', value: 0 }] },
		outputs: [{ key: 'score', path: '$.score', type: 'number' }],
		postcondition,
	};
	return { calls, plugin, evaluator, plan };
}
const button = (name: string) => screen.getByRole('button', { name }) as HTMLButtonElement;

test('configuration-only mode hides every execution entry, needs no samples and never executes', async () => {
	const s = setup();
	const saved: PluginPlan[] = [];
	function Host() {
		const [value, setValue] = useState(s.plan);
		return (
			<PluginDecisionEditor
				value={value}
				onChange={setValue}
				onSave={(plan) => saved.push(plan)}
				catalog={catalog}
				plugins={[s.plugin]}
				evaluator={s.evaluator}
				allowExecution={false}
			/>
		);
	}
	const view = render(<Host />);
	for (const name of ['测试插件', '模拟判断']) assert.equal(screen.queryAllByRole('button', { name }).length, 0, name);
	for (const name of ['样本记录', '结果来源', '样例输出（JSON）'])
		assert.equal(screen.queryAllByText(name).length, 0, name);
	fireEvent.change(screen.getByRole('textbox', { name: 'Endpoint' }), { target: { value: 'b' } });
	fireEvent.change(screen.getByRole('textbox', { name: 'JSONPath' }), { target: { value: '$.result' } });
	fireEvent.click(screen.getByRole('checkbox', { name: '前置条件' }));
	assert.ok(screen.getByRole('combobox', { name: '条件字段' }));
	await act(async () => fireEvent.click(button('保存规则')));
	assert.equal(saved.length, 1);
	assert.equal(saved[0].config.endpoint, 'b');
	assert.deepEqual(s.calls, ['validate', 'validatePlan']);
	assert.equal(s.calls.includes('execute'), false);
	view.rerender(<Host />);
	assert.equal(s.calls.includes('execute'), false);
});

test('configuration-only mode omits its save button without onSave and restores live behavior when enabled', async () => {
	const s = setup();
	const samples = [{ id: 'a', label: 'A', record: { minimum: 80 } }];
	const view = render(
		<PluginDecisionEditor
			value={s.plan}
			onChange={() => {}}
			catalog={catalog}
			plugins={[s.plugin]}
			evaluator={s.evaluator}
			samples={samples}
			allowExecution={false}
		/>,
	);
	assert.equal(screen.queryByRole('button', { name: '保存规则' }), null);
	view.rerender(
		<PluginDecisionEditor
			value={s.plan}
			onChange={() => {}}
			catalog={catalog}
			plugins={[s.plugin]}
			evaluator={s.evaluator}
			samples={samples}
		/>,
	);
	await act(async () => fireEvent.click(button('测试插件')));
	assert.deepEqual(s.calls, ['validate', 'execute']);
});

test('issues for an absent precondition fall back to the focusable plan marker', async () => {
	const s = setup();
	const view = render(
		<PluginDecisionEditor
			value={{ ...s.plan, precondition: null }}
			onChange={() => {}}
			catalog={catalog}
			plugins={[s.plugin]}
			evaluator={s.evaluator}
			allowExecution={false}
			additionalIssues={[{ code: 'host.pre', path: ['precondition', 'rules', 0, 'field'], message: '缺失前置条件' }]}
		/>,
	);
	const marker = view.container.querySelector<HTMLElement>('.axc-plugin-issue-root')!;
	assert.equal(marker.getAttribute('aria-label'), '缺失前置条件');
	assert.equal(marker.tabIndex, 0);
	await act(async () => {
		fireEvent.focus(marker);
		await new Promise((resolve) => setTimeout(resolve, 120));
	});
	assert.match(document.body.textContent!, /缺失前置条件/);
});

test('plan-rooted host issues reach pre/post condition controls and unknown paths reach the plan marker', () => {
	const s = setup();
	const view = render(
		<PluginDecisionEditor
			value={s.plan}
			onChange={() => {}}
			catalog={catalog}
			plugins={[s.plugin]}
			evaluator={s.evaluator}
			allowExecution={false}
			onSave={() => {}}
			additionalIssues={[
				{ code: 'host.pre', path: ['precondition', 'rules', 0, 'field'], message: '前置字段问题' },
				{ code: 'host.post', path: ['postcondition', 'rules', 0, 'value'], message: '后置值问题' },
				{ code: 'host.plan', path: ['config', 'missing'], message: '计划问题' },
			]}
		/>,
	);
	const pre = screen.getAllByRole('combobox', { name: '条件字段' })[0];
	const post = screen.getByRole('textbox', { name: '插件输出 · score条件值' });
	assert.ok(pre.closest('.axc-cell')?.querySelector('[class*="-error"]'));
	assert.ok(post.closest('.axc-cell')?.querySelector('[class*="-error"]'));
	const marker = view.container.querySelector('.axc-plugin-issue-root')!;
	assert.equal(marker.getAttribute('aria-label'), '计划问题');
	assert.equal(button('保存规则').disabled, true);
});
