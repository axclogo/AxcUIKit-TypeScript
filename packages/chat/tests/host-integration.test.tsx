import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createRef } from 'react';
import { act, fireEvent, screen, within } from '@testing-library/react';
import type { ChatComposerHandle, ChatPart, ChatPrompt } from '../src/index.js';
import { ChatValidationError, parseChatMessages } from '../src/core/index.js';
import { actors, message, renderThread, settle, text, tool, withGeometry } from './thread-helpers.js';
withGeometry(100);
test('composer label and placeholder are forwarded; external drafts stay with their thread', async () => {
	const ref = createRef<ChatComposerHandle>();
	const view = await renderThread({
		composer: { onSend: async () => undefined, handleRef: ref, placeholder: '继续对话', inputLabel: '对话草稿' },
	});
	const box = () => screen.getByRole('textbox', { name: '对话草稿' }) as HTMLTextAreaElement;
	assert.equal(box().placeholder, '继续对话');
	act(() => ref.current!.setText('第一条'));
	await view.update({ threadId: 't2' });
	assert.equal(box().value, '');
	act(() => ref.current!.setText('第二条'));
	await view.update({ threadId: 't1' });
	assert.equal(box().value, '第一条');
	await view.update({ composer: { inputLabel: undefined } });
	assert.ok(screen.getByRole('textbox', { name: '消息' }));
	const wrapper = screen.getByRole('textbox').parentElement!;
	assert.equal(wrapper.classList.contains('axc-chat-composer-input'), true);
});
test('Escape cancels inline editing but composing Escape and legacy IME keys do not', async () => {
	let edits = 0;
	await renderThread({
		messages: [message('m', [text('p', '原文')], { actions: { edit: true } })],
		actions: {
			onEdit: () => {
				edits++;
			},
		},
	});
	fireEvent.click(screen.getByRole('button', { name: '编辑' }));
	const box = screen.getByRole('textbox');
	fireEvent.change(box, { target: { value: '修改' } });
	fireEvent.keyDown(box, { key: 'a' });
	fireEvent.compositionStart(box);
	fireEvent.keyDown(box, { key: 'Escape' });
	assert.ok(screen.getByRole('textbox'));
	fireEvent.compositionEnd(box);
	fireEvent.keyDown(box, { key: 'Escape', isComposing: true });
	assert.ok(screen.getByRole('textbox'));
	fireEvent.keyDown(box, { key: 'Escape', keyCode: 229 });
	assert.ok(screen.getByRole('textbox'));
	fireEvent.keyDown(box, { key: 'Escape' });
	await settle();
	assert.equal(screen.queryByRole('textbox'), null);
	assert.equal(edits, 0);
});
test('name visibility defaults to visible, inherits the actor and allows a message override', async () => {
	const view = await renderThread({ messages: [message('m')] });
	assert.ok(screen.getByText('助手甲'));
	await view.update({ actors: actors.map((a) => ({ ...a, showName: false })) });
	assert.equal(screen.queryByText('助手甲'), null);
	await view.update({
		actors: actors.map((a) => ({ ...a, showName: false })),
		messages: [message('m', [], { showName: true })],
	});
	assert.ok(screen.getByText('助手甲'));
	const hidden = message('m', [], { showName: false });
	await view.update({ messages: [hidden] });
	assert.equal(screen.queryByText('助手甲'), null);
	assert.equal(parseChatMessages([hidden])[0], hidden);
	assert.throws(
		() => parseChatMessages([{ ...hidden, showName: 'no' }]),
		(error: unknown) =>
			error instanceof ChatValidationError &&
			error.issues.length === 1 &&
			error.issues[0].code === 'type' &&
			Array.isArray(error.issues[0].path),
	);
});
test('all rendered part roots have ids, including grouped tools, and tool labels expose original names', async () => {
	const parts: ChatPart[] = [
		text('text', '文字'),
		{ id: 'reason', type: 'reasoning', text: '想法', status: 'done' },
		tool('one', 'done'),
		tool('two', 'done'),
		{ id: 'artifact', type: 'artifact', artifact: { id: 'a', title: '文件', kind: 'file' } },
		{ id: 'notice', type: 'notice', tone: 'info', text: '提示' },
		{ id: 'error', type: 'error', message: '错误', retryable: false },
		{ id: 'custom', type: 'custom', kind: 'host', data: null },
	];
	await renderThread({
		messages: [message('m', parts)],
		renderers: { renderPart: () => <span>自定义</span>, toolLabel: () => '显示工具' },
	});
	fireEvent.click(screen.getByRole('button', { name: /2.*工具|工具.*2/ }));
	await settle();
	for (const part of parts) assert.equal(document.querySelectorAll(`[data-part-id="${part.id}"]`).length, 1);
	fireEvent.mouseEnter(screen.getAllByText('显示工具')[0]);
	await settle();
	assert.ok(screen.getByRole('tooltip').textContent?.includes('tool_one'));
});
test('named confirmation regions return the host-defined choice and wait while a response is pending', async () => {
	const prompt: ChatPrompt = {
		id: 'p',
		type: 'choice',
		title: '运行权限',
		status: 'pending',
		options: [
			{ id: 'deny', label: '拒绝执行' },
			{ id: 'agent', label: '允许本 Agent' },
			{ id: 'session', label: '允许本会话' },
		],
	};
	const calls: unknown[] = [];
	let resolve!: () => void;
	const view = await renderThread({
		prompts: [prompt],
		actions: {
			onRespond: (...args) => {
				calls.push(args);
				return new Promise<void>((r) => {
					resolve = r;
				});
			},
		},
	});
	const region = screen.getByRole('region', { name: '运行权限' });
	fireEvent.click(within(region).getByRole('button', { name: '允许本 Agent' }));
	await settle();
	assert.ok(within(region).getByRole('button', { name: '拒绝执行' }).hasAttribute('disabled'));
	await act(async () => resolve());
	assert.deepEqual(calls, [['p', { choice: 'agent' }]]);
	await view.update({ prompts: [{ ...prompt, status: 'answered' }] });
	assert.equal(within(region).queryByRole('button'), null);
});
test('collapsed tool groups preserve original names on surfaced tool labels', async () => {
	await renderThread({
		messages: [message('m', [tool('running', 'running'), tool('done', 'done')])],
		renderers: { toolLabel: () => '调用工具' },
	});
	fireEvent.mouseEnter(screen.getByText('调用工具').closest('span')!);
	await settle();
	assert.ok(screen.getByRole('tooltip').textContent?.includes('tool_running'));
});
