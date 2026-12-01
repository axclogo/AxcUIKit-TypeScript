import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import {
	AxcConditionAssist,
	type AxcAssistRequest,
	type AxcAssistTransport,
	type AxcConditionValue,
} from '../src/index.js';
import { cell, chooseCascade, input } from './controls.js';

afterEach(cleanup);

const fields = [{ name: 'title', label: '标题' }];
const models = [{ id: 'assistant', label: '助手' }];
const group = (value = 'old'): AxcConditionValue => ({
	combinator: 'or',
	not: false,
	rules: [{ field: 'title', operator: 'contains', value }],
});

/** A transport whose answer the test controls; records every request and signal. */
function deferred() {
	const calls: Array<{
		request: AxcAssistRequest;
		signal: AbortSignal;
		resolve: (v: unknown) => void;
		reject: (e: unknown) => void;
	}> = [];
	const transport: AxcAssistTransport = {
		models,
		generate: (request, signal) =>
			new Promise((resolve, reject) => {
				calls.push({ request, signal, resolve, reject });
			}),
	};
	return { transport, calls };
}

const button = (name: string | RegExp) => screen.getByRole('button', { name });
async function ask(open = /AI 辅助生成条件$/) {
	fireEvent.click(button(open));
	assert.equal(button('生成候选').hasAttribute('disabled'), true, 'needs a model and a requirement');
	await chooseCascade(cell('辅助生成模型'), '助手');
	fireEvent.change(input(cell('AI 辅助需求')), { target: { value: 'alpha' } });
	await act(async () => fireEvent.click(button('生成候选')));
}
const answer = async (resolve: (v: unknown) => void, value: unknown) => act(async () => resolve(value));

test('candidate is previewed and only written back when applied', async () => {
	const { transport, calls } = deferred();
	const changes: AxcConditionValue[] = [];
	render(<AxcConditionAssist fields={fields} value={group()} onChange={(v) => changes.push(v)} assist={transport} />);
	await ask();
	assert.equal(calls[0].request.model, 'assistant');
	assert.ok(calls[0].request.prompt.includes('用户需求：alpha'));
	assert.equal(screen.getByText('正在生成候选配置…').textContent, '正在生成候选配置…');
	await answer(calls[0].resolve, { explanation: 'Only alpha', value: group('alpha') });
	assert.ok(screen.getByText('Only alpha'));
	assert.equal(changes.length, 0);
	fireEvent.click(button('应用候选'));
	assert.deepEqual(changes, [group('alpha')]);
	assert.equal(screen.queryByRole('button', { name: '应用候选' }), null);
});

test('Cancelling aborts the signal and ignores the late result', async () => {
	const { transport, calls } = deferred();
	render(<AxcConditionAssist fields={fields} value={group()} onChange={() => {}} assist={transport} />);
	await ask();
	fireEvent.click(button('取消等待'));
	assert.equal(calls[0].signal.aborted, true);
	await answer(calls[0].resolve, { explanation: 'late', value: group('late') });
	assert.equal(screen.queryByText('late'), null);
	assert.equal(screen.queryByRole('button', { name: '应用候选' }), null);
});

test('a request or candidate becomes stale when the value changes, and on unmount', async () => {
	const { transport, calls } = deferred();
	const view = render(<AxcConditionAssist fields={fields} value={group()} onChange={() => {}} assist={transport} />);
	await ask();
	view.rerender(<AxcConditionAssist fields={fields} value={group('edited')} onChange={() => {}} assist={transport} />);
	assert.equal(calls[0].signal.aborted, true);
	await answer(calls[0].resolve, { explanation: 'stale', value: group('stale') });
	assert.equal(screen.queryByText('stale'), null);
	await act(async () => fireEvent.click(button('生成候选')));
	await answer(calls[1].resolve, { explanation: 'fresh', value: group('fresh') });
	assert.ok(screen.getByText('fresh'));
	view.rerender(<AxcConditionAssist fields={fields} value={group('again')} onChange={() => {}} assist={transport} />);
	assert.equal(screen.queryByText('fresh'), null, 'unapplied candidate dropped');
	await act(async () => fireEvent.click(button('生成候选')));
	view.unmount();
	assert.equal(calls[2].signal.aborted, true);
});

test('invalid model output shows coded issues and cannot be applied', async () => {
	const { transport, calls } = deferred();
	const changes: unknown[] = [];
	render(<AxcConditionAssist fields={fields} value={group()} onChange={(v) => changes.push(v)} assist={transport} />);
	await ask();
	await answer(calls[0].resolve, {
		explanation: 'x',
		value: { ...group(), rules: [{ field: 'nope', operator: '=', value: 'a' }] },
	});
	assert.ok(screen.getByText(/模型返回的候选不符合协议，请重试或更换模型。/));
	assert.ok(screen.getByText(/字段“nope”不存在或已停用/));
	assert.equal(screen.queryByRole('button', { name: '应用候选' }), null);
	await act(async () => fireEvent.click(button('生成候选')));
	await answer(calls[1].resolve, '```json {"explanation":"x"} ```');
	assert.ok(screen.getByText(/必须是对象/), 'strings are not unwrapped');
	assert.equal(changes.length, 0);
});

test('transport failures show the host message', async () => {
	const { transport, calls } = deferred();
	render(<AxcConditionAssist fields={fields} value={group()} onChange={() => {}} assist={transport} />);
	await ask();
	await act(async () => calls[0].reject(new Error('quota exceeded')));
	assert.ok(screen.getByText('生成失败：quota exceeded'));
});

test('editing the candidate into an invalid state disables applying', async () => {
	const { transport, calls } = deferred();
	render(<AxcConditionAssist fields={fields} value={group()} onChange={() => {}} assist={transport} />);
	await ask();
	await answer(calls[0].resolve, { explanation: 'e', value: group('ok') });
	const preview = screen.getByText('候选配置（尚未应用）').closest('.axc-panel') as HTMLElement;
	fireEvent.click(within(preview).getByRole('button', { name: '删除条件' }));
	assert.equal(button('应用候选').hasAttribute('disabled'), true);
});
test('readOnly hides the assistant; no onChange disables it', () => {
	const { transport } = deferred();
	render(<AxcConditionAssist fields={fields} value={group()} readOnly onChange={() => {}} assist={transport} />);
	assert.equal(screen.queryByRole('button', { name: /AI 辅助生成条件$/ }), null);
	cleanup();
	render(<AxcConditionAssist fields={fields} value={group()} assist={transport} />);
	assert.equal(button(/AI 辅助生成条件$/).hasAttribute('disabled'), true);
});

test('the model cascader goes provider → model; the request carries the opaque id and a Chinese prompt', async () => {
	const { transport, calls } = deferred();
	const listed = [{ id: 'provider/model-id', label: '模型', provider: '供应商' }];
	render(
		<AxcConditionAssist
			fields={fields}
			value={group()}
			onChange={() => {}}
			assist={{ ...transport, models: listed }}
		/>,
	);
	fireEvent.click(button(/AI 辅助生成条件$/));
	await chooseCascade(cell('辅助生成模型'), '供应商', '模型');
	fireEvent.change(input(cell('AI 辅助需求')), { target: { value: '示例' } });
	await act(async () => fireEvent.click(button('生成候选')));
	assert.equal(calls[0].request.model, 'provider/model-id');
	assert.ok(calls[0].request.prompt.includes('用户需求：示例'));
	await answer(calls[0].resolve, { explanation: 'Only alpha', value: group('alpha') });
});
test('replacing the assist transport aborts pending work and discards its result', async () => {
	const first = deferred(),
		second = deferred();
	const view = render(
		<AxcConditionAssist fields={fields} value={group()} onChange={() => {}} assist={first.transport} />,
	);
	await ask();
	view.rerender(<AxcConditionAssist fields={fields} value={group()} onChange={() => {}} assist={second.transport} />);
	assert.equal(first.calls[0].signal.aborted, true);
	await answer(first.calls[0].resolve, { explanation: 'stale transport', value: group('stale') });
	assert.equal(screen.queryByText('stale transport'), null);
});
