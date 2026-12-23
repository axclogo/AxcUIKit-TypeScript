import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';
import { useState } from 'react';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { pick } from './semi.js';
import {
	PluginDecisionEditor,
	newPluginPlan,
	indexDecisionPlugins,
	runPluginDecision,
	pluginConditionFields,
	type DecisionPlugin,
	type PluginEvaluator,
	type PluginPlan,
} from '../src/index.js';

afterEach(cleanup);
const catalog = { fields: [{ name: 'minimum', label: 'Minimum', dataType: 'number' as const }] };
const post = {
	combinator: 'and' as const,
	not: false,
	rules: [{ field: 'plugin.score', operator: '>=', valueSource: 'field' as const, value: 'minimum' }],
};
const trace = {
	matched: true,
	trace: { kind: 'skipped' as const, path: [], reason: 'andShortCircuit' as const },
	decisiveRules: [],
};
function setup() {
	const calls: string[] = [];
	const plugin: DecisionPlugin = {
		id: 'http',
		label: 'HTTP',
		initialConfig: () => ({ url: 'https://example.test' }),
		renderEditor: (p) => (
			<input
				aria-label="Endpoint"
				value={p.config.url as string}
				onChange={(e) => p.onChange({ url: e.target.value })}
			/>
		),
		validate() {
			calls.push('validate');
		},
		async execute() {
			calls.push('execute');
			return { score: 86 };
		},
		requireTest: true,
	};
	const decidedReport = {
		schemaVersion: 1 as const,
		status: 'decided' as const,
		requestId: 'test',
		matched: true,
		outputs: { score: 86 },
		pre: null,
		post: {
			schemaVersion: 1 as const,
			matched: true,
			trace: {
				kind: 'group' as const,
				path: [],
				combinator: 'and' as const,
				negated: false,
				status: 'matched' as const,
				rawMatched: true,
				children: [],
			},
			decisiveRules: [],
		},
	};
	const evaluator: PluginEvaluator = {
		conditionFields: () => ['minimum'],
		pluginFields: () => ['minimum'],
		reportPlugin(_p, _c, _r, reply) {
			calls.push(reply ? 'complete' : 'start');
			if (reply?.status === 'failed') throw new Error('Plugin failed');
			return reply
				? decidedReport
				: {
						schemaVersion: 1,
						status: 'needPlugin',
						requestId: 'test',
						input: { minimum: 80 },
						pre: null,
						post: {
							schemaVersion: 1,
							trace: {
								kind: 'group',
								path: [],
								combinator: 'and',
								negated: false,
								status: 'skipped',
								reason: 'awaitingPlugin',
								children: [],
							},
							decisiveRules: [],
						},
					};
		},
		pluginInput: () => ({ minimum: 80 }),
		validatePlugin(plan) {
			calls.push('save');
			if (!plan.postcondition.rules.length) throw new TypeError('Postcondition is required');
		},
		projectPluginOutputs(_, outputs) {
			if (outputs.some((o) => o.path !== '$.score')) throw new TypeError('Missing output path');
			return { score: 86 };
		},
		evaluatePlugin(_p, _c, _r, reply) {
			calls.push(reply ? 'complete' : 'start');
			if (reply?.status === 'failed') throw new Error('Plugin failed');
			return reply
				? { status: 'decided', requestId: 'test', outputs: { score: 86 }, matched: true, pre: null, post: trace }
				: { status: 'needPlugin', requestId: 'test', input: { minimum: 80 }, pre: null };
		},
	};
	const plan: PluginPlan = {
		...newPluginPlan(plugin),
		inputs: { minimum: 'minimum' },
		outputs: [{ key: 'score', path: '$.score', type: 'number' }],
		postcondition: post,
	};
	return { calls, plugin, evaluator, plan };
}
function button(name: string) {
	return screen.getByRole('button', { name }) as HTMLButtonElement;
}
async function click(name: string) {
	await act(async () => fireEvent.click(button(name)));
}
function mount(set = setup()) {
	const saved: PluginPlan[] = [];
	function Host() {
		const [value, onChange] = useState(set.plan);
		return (
			<PluginDecisionEditor
				value={value}
				onChange={onChange}
				onSave={(v) => saved.push(v)}
				plugins={[set.plugin]}
				evaluator={set.evaluator}
				catalog={catalog}
				samples={[{ id: 'a', label: 'A', record: { minimum: 80 } }]}
			/>
		);
	}
	render(<Host />);
	return { ...set, saved };
}
test('HTTP requires a current successful test; mapping changes reuse response and request changes invalidate it', async () => {
	const s = mount();
	assert.equal(button('保存规则').disabled, true);
	await click('测试插件');
	assert.equal(button('保存规则').disabled, false);
	assert.deepEqual(s.calls, ['validate', 'execute']);
	fireEvent.change(screen.getByRole('textbox', { name: 'JSONPath' }), { target: { value: '$.missing' } });
	assert.equal(button('保存规则').disabled, true);
	assert.ok(screen.getByRole('alert').textContent?.includes('Missing output path'));
	fireEvent.change(screen.getByRole('textbox', { name: 'JSONPath' }), { target: { value: '$.score' } });
	await click('保存规则');
	assert.equal(s.saved.length, 1);
	assert.equal(s.calls.filter((c) => c === 'execute').length, 1);
	fireEvent.change(screen.getByRole('textbox', { name: 'Endpoint' }), { target: { value: 'https://other.test' } });
	assert.equal(button('保存规则').disabled, true);
});
test('simulation supports controlled sample output without calling plugin; real failures are visible', async () => {
	const s = mount();
	await pick('结果来源', '使用样例输出');
	fireEvent.change(screen.getByRole('textbox', { name: '样例输出（JSON）' }), {
		target: { value: '{"score":86}' },
	});
	await click('模拟判断');
	assert.ok(screen.getByRole('heading', { name: '命中 · 使用样例输出' }));
	assert.ok(!s.calls.includes('execute'));
	fireEvent.change(screen.getByRole('textbox', { name: '样例输出（JSON）' }), { target: { value: '{' } });
	await click('模拟判断');
	assert.ok(screen.getByRole('alert'));
});
test('cancellation discards late plugin replies and switching configuration clears test state', async () => {
	const s = setup();
	let complete!: (v: { score: number }) => void;
	let signal!: AbortSignal;
	s.plugin.execute = (call) => {
		signal = call.signal;
		return new Promise((resolve) => {
			complete = resolve;
		});
	};
	mount(s);
	await click('测试插件');
	assert.equal(button('测试插件').disabled, true);
	await click('取消');
	assert.equal(signal.aborted, true);
	await act(async () => complete({ score: 86 }));
	assert.equal(button('保存规则').disabled, true);
	await click('测试插件');
	fireEvent.change(screen.getByRole('textbox', { name: 'Endpoint' }), { target: { value: 'https://changed.test' } });
	assert.equal(signal.aborted, true);
	await act(async () => complete({ score: 86 }));
	assert.equal(button('保存规则').disabled, true);
});
test('enabled but unavailable plugins remain selectable and explain missing integration', async () => {
	const s = setup();
	s.plugin.unavailable = '未接入执行接口';
	mount(s);
	assert.equal(button('测试插件').disabled, true);
	assert.equal(button('模拟判断').disabled, true);
	assert.equal(button('保存规则').disabled, true);
	assert.equal(screen.getByRole('alert').textContent, s.plugin.unavailable);
	await pick('结果来源', '使用样例输出');
	assert.equal(button('模拟判断').disabled, false);
});
test('runtime preserves plugin failure cause and respects precondition short circuit', async () => {
	const s = setup(),
		failure = new Error('network offline');
	s.plugin.execute = async () => {
		throw failure;
	};
	const options = {
		...s,
		catalog,
		record: { minimum: 80 },
		plugins: indexDecisionPlugins([s.plugin]),
		signal: new AbortController().signal,
	};
	await assert.rejects(
		runPluginDecision(options),
		(e) => e instanceof AggregateError && e.cause === failure && e.errors[0] === failure,
	);
	s.evaluator.evaluatePlugin = () => ({ status: 'skipped', pre: { ...trace, matched: false } });
	assert.equal((await runPluginDecision(options)).status, 'skipped');
	assert.throws(() => indexDecisionPlugins([s.plugin, s.plugin]), TypeError);
	assert.deepEqual(
		pluginConditionFields(catalog.fields, { ...s.plan, plugin: 'ai' }).map((f) => f.name),
		['minimum', 'plugin.text', 'plugin.score'],
	);
});

test('replacing an executor clears a previous decision trace', async () => {
	const s = setup();
	const props = {
		value: s.plan,
		onChange: () => {},
		plugins: [s.plugin],
		evaluator: s.evaluator,
		catalog,
		samples: [{ id: 'a', label: 'A', record: { minimum: 80 } }],
	};
	const view = render(<PluginDecisionEditor {...props} />);
	await click('模拟判断');
	assert.ok(screen.getByRole('heading', { name: '命中 · 实际调用' }));
	view.rerender(<PluginDecisionEditor {...props} plugins={[{ ...s.plugin }]} />);
	assert.equal(screen.queryByRole('heading', { name: '命中 · 实际调用' }), null);
});

test('sample evidence is tagged and callback failures remain observable', async () => {
	const s = setup();
	const original = s.evaluator.evaluatePlugin;
	s.evaluator.evaluatePlugin = (plan, catalog, record, reply, evidence) => {
		const result = original(plan, catalog, record, reply);
		evidence?.({
			kind: 'plugin',
			snapshotId: 'one',
			input: JSON.parse(JSON.stringify({ plan, catalog, record, reply: reply ?? null })),
			outcome: { status: 'succeeded', result },
		});
		return result;
	};
	const sources: string[] = [];
	const options = {
		...s,
		catalog,
		record: { minimum: 80 },
		plugins: indexDecisionPlugins([s.plugin]),
		signal: new AbortController().signal,
		sampleOutput: { value: { score: 86 } },
	};
	await runPluginDecision({ ...options, onEvidence: (e) => sources.push(e.resultSource) });
	assert.deepEqual(sources, ['sample', 'sample']);
	const failure = new Error('snapshot store failed');
	await assert.rejects(
		runPluginDecision({
			...options,
			onEvidence: () => {
				throw failure;
			},
		}),
		(e) => e === failure,
	);
});
test('plugins receive every eligible record field without manual input bindings', async () => {
	const s = setup();
	const bindings: Record<string, string>[] = [];
	s.evaluator.pluginInput = (inputs) => {
		bindings.push(inputs);
		return { minimum: 80 };
	};
	const fields = [
		{ name: 'minimum', label: 'Minimum', dataType: 'number' as const },
		{ name: 'title', label: 'Title' },
		{ name: 'total-amount', label: 'Total', dataType: 'number' as const },
		{ name: 'secret', label: 'Secret', disabled: true },
	];
	const saved: PluginPlan[] = [];
	const changes: PluginPlan[] = [];
	render(
		<PluginDecisionEditor
			value={{ ...s.plan, inputs: {} }}
			onChange={(next) => changes.push(next)}
			onSave={(next) => saved.push(next)}
			plugins={[s.plugin]}
			evaluator={s.evaluator}
			catalog={{ fields }}
			samples={[{ id: 'a', label: 'A', record: { minimum: 80, title: 'x', 'total-amount': 1, secret: 's' } }]}
		/>,
	);
	assert.equal(screen.queryByRole('textbox', { name: '参数名' }), null);
	assert.ok(screen.getByText('input.minimum'));
	assert.ok(screen.getByText('input.title'));
	await click('测试插件');
	assert.deepEqual(bindings, [{ minimum: 'minimum', title: 'title' }]);
	await click('保存规则');
	assert.deepEqual(saved[0].inputs, { minimum: 'minimum', title: 'title' });
	fireEvent.change(screen.getByRole('textbox', { name: 'Endpoint' }), { target: { value: 'https://next.test' } });
	assert.deepEqual(changes.at(-1)?.inputs, { minimum: 'minimum', title: 'title' });
});
test('editing outputs flags invalid keys in place, and the precondition and mode controls drive the plan', async () => {
	const s = setup();
	const other: DecisionPlugin = { ...s.plugin, id: 'other', label: '其他' };
	const changes: PluginPlan[] = [];
	function Host() {
		const [value, setValue] = useState(s.plan);
		return (
			<PluginDecisionEditor
				value={value}
				onChange={(next) => {
					changes.push(next);
					setValue(next);
				}}
				plugins={[s.plugin, other]}
				evaluator={s.evaluator}
				catalog={catalog}
				samples={[{ id: 'a', label: 'A', record: { minimum: 80 } }]}
			/>
		);
	}
	render(<Host />);
	fireEvent.click(screen.getByRole('button', { name: '添加 · 插件输出' }));
	assert.equal(changes.at(-1)?.outputs.length, 2);
	assert.equal(screen.getAllByRole('textbox', { name: '输出名' }).length, 2);
	assert.ok(document.querySelector('.semi-input-wrapper-error'));
	assert.equal(button('模拟判断').disabled, true);
	fireEvent.click(screen.getByRole('button', { name: '移除 · 2' }));
	assert.equal(document.querySelector('.semi-input-wrapper-error'), null);
	assert.equal(button('模拟判断').disabled, false);
	fireEvent.click(screen.getByRole('checkbox', { name: '前置条件' }));
	assert.notEqual(changes.at(-1)?.precondition, null);
	fireEvent.click(screen.getByRole('checkbox', { name: '前置条件' }));
	assert.equal(changes.at(-1)?.precondition, null);
	await pick('判断模式', '其他');
	assert.equal(changes.at(-1)?.plugin, 'other');
});
test('an unknown plugin id is reported and stays selectable', () => {
	const s = setup();
	render(
		<PluginDecisionEditor
			value={{ ...s.plan, plugin: 'gone' }}
			onChange={() => {}}
			plugins={[s.plugin]}
			evaluator={s.evaluator}
			catalog={catalog}
			samples={[]}
		/>,
	);
	assert.equal(screen.getByRole('alert').textContent, '插件未开放 · gone');
});
test('embedded views follow Semi theme mode', async () => {
	document.body.setAttribute('theme-mode', 'dark');
	try {
		const s = setup();
		render(
			<PluginDecisionEditor
				value={s.plan}
				onChange={() => {}}
				plugins={[s.plugin]}
				evaluator={s.evaluator}
				catalog={catalog}
				samples={[{ id: 'a', label: 'A', record: { minimum: 80 } }]}
			/>,
		);
		await click('测试插件');
		await act(async () => {
			await new Promise((resolve) => setTimeout(resolve, 50));
		});
		assert.ok(document.querySelector('.cm-editor'));
		await act(async () => document.body.removeAttribute('theme-mode'));
		assert.ok(document.querySelector('.cm-editor'));
	} finally {
		document.body.removeAttribute('theme-mode');
	}
});
