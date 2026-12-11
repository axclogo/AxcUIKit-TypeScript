import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';
import { act, cleanup, fireEvent, render, within } from '@testing-library/react';
import { pick } from './semi.js';
import { Button } from '@douyinfe/semi-ui';
import { builtinDecisionPlugins } from '../src/ui/presets.js';
import type { PluginInvocation, ResourceService } from '../src/types.js';
import type { JsonObject } from '@axclogo/uikit/json-editor';

afterEach(cleanup);
const kinds = ['ai', 'model', 'script'] as const;
const resources = [
	{ id: 'classifier', version: '1', label: 'Classifier' },
	{ id: 'classifier', version: '2', label: 'Classifier' },
];
const config: JsonObject = { id: 'classifier', version: '1', prompt: 'Keep the original words.' };
const call: PluginInvocation = { config, input: { title: 'Example', count: 0 }, signal: new AbortController().signal };
function preset(kind: (typeof kinds)[number], service?: ResourceService) {
	return builtinDecisionPlugins({ [kind]: service }).find((plugin) => plugin.id === kind)!;
}

test('resource plugins distinguish missing catalog, missing invoker and empty catalog', async () => {
	for (const kind of kinds) {
		const missing = preset(kind);
		assert.equal(missing.unavailable, '未接入资源目录');
		assert.throws(() => missing.validate(config), /未接入资源目录/);
		await assert.rejects(missing.execute(call), /未接入资源目录/);
		const noInvoker = preset(kind, { resources });
		assert.equal(noInvoker.unavailable, '未接入执行接口');
		await assert.rejects(noInvoker.execute(call), /未接入执行接口/);
		const empty = preset(kind, { resources: [], invoke: async () => 'result' });
		assert.equal(empty.unavailable, undefined);
		assert.throws(() => empty.validate(config), /请选择可用的模型或脚本/);
	}
});

test('resource invokers receive exact selection, input, configuration and cancellation signal', async () => {
	for (const kind of kinds) {
		let calls = 0;
		const result = kind === 'ai' ? ' score: 0 ' : { score: 0, active: false };
		const plugin = preset(kind, {
			resources,
			async invoke(resource, invocation) {
				calls++;
				assert.deepEqual(resource, { id: 'classifier', version: '1' });
				assert.equal(invocation, call);
				return result;
			},
		});
		plugin.validate(config);
		assert.equal(await plugin.execute(call), result);
		assert.equal(calls, 1);
		const failure = new Error('Host model failed');
		const broken = preset(kind, {
			resources,
			invoke: async () => {
				throw failure;
			},
		});
		await assert.rejects(broken.execute(call), (error) => error === failure);
	}
});

test('AI preserves raw text and rejects a parsed JSON substitute', async () => {
	const plugin = preset('ai', { resources, invoke: async () => '{"score":0}' });
	assert.equal(await plugin.execute(call), '{"score":0}');
	await assert.rejects(preset('ai', { resources, invoke: async () => ({ score: 0 }) }).execute(call), /raw AI text/);
	assert.throws(() => plugin.validate({ ...config, prompt: '' }), /prompt/);
	assert.throws(() => plugin.validate({ ...config, version: 'missing' }), /请选择可用的模型或脚本/);
});

function selectOf(root: HTMLElement, name: string) {
	return within(root).getByRole('combobox', { name });
}
test('catalog refresh keeps the selected version, prompt and mounted editor while host actions stay usable', async () => {
	let current = { ...config };
	let uploads = 0;
	const actions = <Button onClick={() => uploads++}>上传资源</Button>;
	const props = () => ({
		config: current,
		onChange: (next: JsonObject) => {
			current = next;
		},
		inputs: {},
		outputs: [],
	});
	const initial = preset('ai', { resources, actions, invoke: async () => '' });
	const view = render(initial.renderEditor(props()));
	assert.equal(selectOf(view.container, '模型或脚本').textContent, 'Classifier · 1');
	await pick('模型或脚本', 'Classifier · 2', view.container);
	assert.deepEqual(current, { ...config, version: '2' });
	view.rerender(initial.renderEditor(props()));
	const prompt = view.getByRole('textbox', { name: '提示词' }) as HTMLTextAreaElement;
	fireEvent.change(prompt, { target: { value: 'New prompt' } });
	act(() => prompt.focus());
	fireEvent.click(view.getByRole('button', { name: '上传资源' }));
	assert.equal(uploads, 1);
	const refreshed = preset('ai', {
		resources: [resources[1], resources[0], { id: 'new', version: '1', label: 'Uploaded' }],
		actions,
		invoke: async () => '',
	});
	view.rerender(refreshed.renderEditor(props()));
	assert.equal(view.getByRole('textbox', { name: '提示词' }), prompt);
	assert.equal(document.activeElement, prompt);
	assert.equal(prompt.value, 'New prompt');
	assert.equal(selectOf(view.container, '模型或脚本').textContent, 'Classifier · 2');
	await pick('模型或脚本', 'Uploaded · 1', view.container);
	assert.deepEqual(current, { id: 'new', version: '1', prompt: 'New prompt' });
});
test('missing and empty catalogs preserve existing configuration and show their own placeholders', () => {
	for (const kind of kinds) {
		let changes = 0;
		const props = { config, onChange: () => changes++, inputs: {}, outputs: [] };
		const text = (plugin: ReturnType<typeof preset>, next = props) => {
			const view = render(plugin.renderEditor(next));
			const select = selectOf(view.container, '模型或脚本');
			const state = { text: select.textContent, disabled: select.getAttribute('aria-disabled') };
			view.unmount();
			return state;
		};
		const missing = preset(kind);
		assert.deepEqual(text(missing), { text: 'classifier · 1', disabled: 'true' });
		assert.equal(text(missing, { ...props, config: missing.initialConfig() }).text, '未接入资源目录');
		const empty = preset(kind, { resources: [] });
		assert.equal(text(empty, { ...props, config: empty.initialConfig() }).text, '暂无可选资源');
		const ready = preset(kind, { resources });
		assert.deepEqual(text(ready, { ...props, config: ready.initialConfig() }), {
			text: '请选择可用的模型或脚本',
			disabled: 'false',
		});
		assert.equal(text(ready, { ...props, config: { ...config, version: 'retired' } }).text, 'classifier · retired');
		assert.equal(changes, 0);
	}
	const plugin = builtinDecisionPlugins()[0];
	assert.equal(plugin.unavailable, '未接入资源目录');
});
test('HTTP controls preserve configuration while editing explicit query and header bindings', async () => {
	const plugin = builtinDecisionPlugins().find((p) => p.id === 'http')!;
	let current = plugin.initialConfig();
	const props = () => ({
		config: current,
		onChange: (next: JsonObject) => {
			current = next;
		},
		inputs: { amount: '$.amount' },
		outputs: [],
	});
	const view = render(plugin.renderEditor(props()));
	await pick('方法', 'POST', view.container);
	view.rerender(plugin.renderEditor(props()));
	fireEvent.change(view.getByRole('textbox', { name: 'URL' }), { target: { value: 'https://example.test' } });
	view.rerender(plugin.renderEditor(props()));
	// An empty body is no body; adding one opens the JSON editor on an empty object.
	fireEvent.click(view.getByRole('button', { name: '添加 · JSON 请求体' }));
	assert.equal(current.body, '{}');
	view.rerender(plugin.renderEditor(props()));
	const body = within(view.getByRole('group', { name: 'JSON 请求体' }));
	fireEvent.click(await body.findByRole('button', { name: '添加 · 参数' }));
	fireEvent.change(body.getByRole('textbox', { name: '参数名' }), { target: { value: 'ok' } });
	view.rerender(plugin.renderEditor(props()));
	assert.equal(current.body, '{\n  "ok": ""\n}');
	fireEvent.change(body.getByRole('textbox', { name: 'ok' }), { target: { value: 'yes' } });
	view.rerender(plugin.renderEditor(props()));
	assert.equal(current.body, '{\n  "ok": "yes"\n}');
	const query = () => within(view.getByRole('group', { name: '查询参数' }));
	fireEvent.click(view.getByRole('button', { name: '添加 · 查询参数' }));
	view.rerender(plugin.renderEditor(props()));
	fireEvent.change(query().getByRole('textbox', { name: '参数名' }), { target: { value: 'total' } });
	view.rerender(plugin.renderEditor(props()));
	fireEvent.change(query().getByRole('textbox', { name: '值' }), { target: { value: 'literal' } });
	view.rerender(plugin.renderEditor(props()));
	await pick('取值方式', '记录字段', view.container);
	view.rerender(plugin.renderEditor(props()));
	assert.equal(query().queryByRole('textbox', { name: '值' }), null);
	assert.equal(selectOf(view.container, '值').textContent, '记录字段');
	await pick('值', 'amount', view.container);
	view.rerender(plugin.renderEditor(props()));
	fireEvent.click(view.getByRole('button', { name: '添加 · 请求头' }));
	view.rerender(plugin.renderEditor(props()));
	assert.deepEqual(current, {
		method: 'POST',
		url: 'https://example.test',
		body: '{\n  "ok": "yes"\n}',
		query: [{ key: 'total', source: 'input', value: 'amount' }],
		headers: [{ key: '', source: 'literal', value: '' }],
	});
	plugin.validate({ ...current, headers: [] });
	fireEvent.click(view.getByRole('button', { name: '移除 · total' }));
	assert.deepEqual(current.query, []);
	view.rerender(plugin.renderEditor(props()));
	fireEvent.click(view.getByRole('button', { name: '移除 · JSON 请求体' }));
	assert.equal(current.body, '');
	view.rerender(plugin.renderEditor(props()));
	assert.equal(view.queryByRole('group', { name: 'JSON 请求体' }), null);
	assert.ok(view.getByRole('button', { name: '添加 · JSON 请求体' }));
});
test('a stored JSON body opens in the JSON editor: source edits are kept as typed and invalid text shows its issue', async () => {
	const plugin = builtinDecisionPlugins().find((p) => p.id === 'http')!;
	let current: JsonObject = {
		...plugin.initialConfig(),
		method: 'POST',
		url: 'https://example.test',
		body: '{"user":{"$input":"amount"}}',
	};
	const props = () => ({
		config: current,
		onChange: (next: JsonObject) => {
			current = next;
		},
		inputs: { amount: 'amount' },
		outputs: [],
	});
	const view = render(plugin.renderEditor(props()));
	const body = within(view.getByRole('group', { name: 'JSON 请求体' }));
	assert.ok(await body.findByRole('button', { name: '收起 · user' }));
	assert.equal(body.getByRole<HTMLInputElement>('textbox', { name: '$input' }).value, 'amount');
	// Switching to source formats the stored text once.
	await act(async () => fireEvent.click(body.getByRole('radio', { name: 'JSON' })));
	assert.equal(current.body, '{\n  "user": {\n    "$input": "amount"\n  }\n}');
	view.unmount();
	current = { ...current, body: '{' };
	const invalid = render(plugin.renderEditor(props()));
	const alert = await within(invalid.getByRole('group', { name: 'JSON 请求体' })).findByRole('alert');
	assert.equal(alert.textContent, '请输入有效的 JSON');
	assert.throws(() => plugin.validate(current), SyntaxError);
});
