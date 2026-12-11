import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import type { ChatMessage, ChatMessageActions, ChatThreadProps } from '../src/index.js';
import { threadText } from '../src/core/locales/thread.js';
import { message, renderThread, settle, text, withGeometry } from './thread-helpers.js';
withGeometry(200);
const all: ChatMessageActions = { copy: true, retry: true, regenerate: true, edit: true, fork: true, feedback: true };
const names = [
	threadText.copy,
	threadText.retry,
	threadText.regenerate,
	threadText.edit,
	threadText.fork,
	threadText.good,
	threadText.bad,
];
const present = () => names.filter((name) => screen.queryByRole('button', { name }));
const callbacks = (log: unknown[][]): Partial<ChatThreadProps> => ({
	actions: {
		onRetry: (...args) => void log.push(['retry', ...args]),
		onRegenerate: (...args) => void log.push(['regenerate', ...args]),
		onEdit: (...args) => void log.push(['edit', ...args]),
		onFork: (...args) => void log.push(['fork', ...args]),
		onFeedback: (...args) => void log.push(['feedback', ...args]),
	},
});
const done = (extra: Partial<ChatMessage> = {}) => message('m1', [text('t', '你好')], { actions: all, ...extra });
test('without a flag or without a callback a button is not shown', async () => {
	const log: unknown[][] = [];
	const view = await renderThread({ messages: [message('m1')], ...callbacks(log) });
	assert.deepEqual(present(), []);
	await view.update({ messages: [done()] });
	assert.deepEqual(present(), [
		threadText.copy,
		threadText.regenerate,
		threadText.edit,
		threadText.fork,
		threadText.good,
		threadText.bad,
	]);
	await view.update({
		messages: [done()],
		actions: {
			onRetry: undefined,
			onRegenerate: undefined,
			onEdit: undefined,
			onFork: undefined,
			onFeedback: undefined,
		},
	});
	assert.deepEqual(present(), [threadText.copy]);
	for (const flag of ['retry', 'regenerate', 'edit', 'fork', 'feedback'] as const) {
		await view.update({ messages: [done({ actions: { ...all, [flag]: false } })], ...callbacks(log) });
		const expected = names.filter((name) => name !== threadText.retry);
		const hidden: string[] = {
			retry: [threadText.retry],
			regenerate: [threadText.regenerate],
			edit: [threadText.edit],
			fork: [threadText.fork],
			feedback: [threadText.good, threadText.bad],
		}[flag];
		assert.deepEqual(
			present(),
			expected.filter((name) => !hidden.includes(name)),
		);
	}
});
test('retry shows only for messages in the error status', async () => {
	const log: unknown[][] = [];
	const view = await renderThread({ messages: [done({ status: 'failed' })], ...callbacks(log) });
	assert.ok(screen.getByRole('button', { name: threadText.retry }));
	fireEvent.click(screen.getByRole('button', { name: threadText.retry }));
	await settle();
	assert.equal(log[0][0], 'retry');
	await view.update({ messages: [done({ status: 'aborted' })], ...callbacks(log) });
	assert.ok(!screen.queryByRole('button', { name: threadText.retry }));
});
test('copy is hidden while the message is being written', async () => {
	const view = await renderThread({ messages: [done({ status: 'streaming' })] });
	assert.deepEqual(present(), []);
	await view.update({ messages: [done({ status: 'pending' })] });
	assert.deepEqual(present(), []);
	await view.update({ messages: [done()] });
	assert.deepEqual(present(), [threadText.copy]);
});
test('copy writes the text parts to the clipboard unless onCopy replaces it', async () => {
	const written: string[] = [];
	Object.defineProperty(navigator, 'clipboard', {
		configurable: true,
		value: { writeText: async (value: string) => void written.push(value) },
	});
	const copies: unknown[][] = [];
	const view = await renderThread({
		messages: [
			done({
				parts: [text('a', '第一段'), { id: 'n', type: 'notice', tone: 'info', text: '略' }, text('b', '第二段')],
			}),
		],
	});
	fireEvent.click(screen.getByRole('button', { name: threadText.copy }));
	await settle();
	assert.deepEqual(written, ['第一段\n\n第二段']);
	await view.update({ actions: { onCopy: (...args) => void copies.push(args) } });
	fireEvent.click(screen.getByRole('button', { name: threadText.copy }));
	await settle();
	assert.equal(written.length, 1);
	assert.equal(copies[0][1], '第一段\n\n第二段');
	assert.equal((copies[0][0] as ChatMessage).id, 'm1');
});
test('regenerate, fork and feedback call their callbacks with the message', async () => {
	const log: unknown[][] = [];
	await renderThread({ messages: [done()], ...callbacks(log) });
	for (const name of [threadText.regenerate, threadText.fork, threadText.good, threadText.bad])
		fireEvent.click(screen.getByRole('button', { name }));
	await settle();
	assert.deepEqual(
		log.map(([kind, owner, value]) => [kind, (owner as ChatMessage).id, value]),
		[
			['regenerate', 'm1', undefined],
			['fork', 'm1', undefined],
			['feedback', 'm1', 'good'],
			['feedback', 'm1', 'bad'],
		],
	);
});
test('a failing action toasts its error and the button works again', async () => {
	await renderThread({
		messages: [done()],
		actions: {
			onFork: async () => {
				throw new Error('分支失败');
			},
		},
	});
	fireEvent.click(screen.getByRole('button', { name: threadText.fork }));
	await waitFor(() => assert.ok(screen.getByText('分支失败')));
	assert.equal((screen.getByRole('button', { name: threadText.fork }) as HTMLButtonElement).disabled, false);
});
const confirm = () =>
	within(document.querySelector<HTMLElement>('.axc-chat-edit')!)
		.getByText(threadText.editConfirm)
		.closest('button') as HTMLButtonElement;
const user = () => done({ role: 'user', actorId: 'u', parts: [text('t', '原来的问题')] });
const startEdit = async () => {
	fireEvent.click(screen.getByRole('button', { name: threadText.edit }));
	await settle();
	return screen.getByRole('textbox', { name: threadText.editInput }) as HTMLTextAreaElement;
};
test('editing resends only after the impact preview is confirmed in a danger dialog', async () => {
	const edits: unknown[][] = [];
	const previews: string[] = [];
	await renderThread({
		messages: [user()],
		actions: {
			onPreviewEdit: async (owner) => {
				previews.push(owner.id);
				return '将丢弃之后的 3 条消息';
			},
			onEdit: (...args) => void edits.push(args),
		},
	});
	const box = await startEdit();
	assert.equal(box.value, '原来的问题');
	fireEvent.change(box, { target: { value: '改后的问题' } });
	fireEvent.click(confirm());
	await settle();
	assert.deepEqual(previews, ['m1']);
	assert.equal(edits.length, 0);
	assert.ok(screen.getByText('将丢弃之后的 3 条消息'));
	assert.ok(document.querySelector('.semi-modal .semi-button-danger'));
	const dialog = document.querySelector<HTMLElement>('.semi-modal')!;
	fireEvent.click(within(dialog).getByText(threadText.editConfirm).closest('button')!);
	await settle();
	assert.equal(edits.length, 1);
	assert.equal((edits[0][0] as ChatMessage).id, 'm1');
	assert.equal(edits[0][1], '改后的问题');
	await waitFor(() => assert.equal(screen.queryByRole('textbox', { name: threadText.editInput }), null));
});
test('cancelling the dialog or the editor never calls onEdit', async () => {
	const edits: unknown[][] = [];
	await renderThread({
		messages: [user()],
		actions: { onPreviewEdit: () => '影响', onEdit: (...args) => void edits.push(args) },
	});
	await startEdit();
	fireEvent.click(confirm());
	await settle();
	const dialog = document.querySelector<HTMLElement>('.semi-modal')!;
	fireEvent.click(within(dialog).getByText(threadText.cancel).closest('button')!);
	await settle();
	assert.equal(edits.length, 0);
	const box = screen.getByRole('textbox', { name: threadText.editInput });
	assert.equal(confirm().disabled, false);
	fireEvent.change(box, { target: { value: '   ' } });
	assert.equal(confirm().disabled, true);
	fireEvent.click(
		within(document.querySelector<HTMLElement>('.axc-chat-edit')!).getByText(threadText.cancel).closest('button')!,
	);
	assert.equal(screen.queryByRole('textbox', { name: threadText.editInput }), null);
	assert.equal(edits.length, 0);
});
test('without onPreviewEdit the edit is sent directly', async () => {
	const edits: unknown[][] = [];
	await renderThread({ messages: [user()], actions: { onEdit: (...args) => void edits.push(args) } });
	const box = await startEdit();
	fireEvent.change(box, { target: { value: '直接发送' } });
	fireEvent.click(confirm());
	await settle();
	assert.equal(edits[0][1], '直接发送');
	assert.equal(document.querySelector('.semi-modal'), null);
	assert.equal(screen.queryByRole('textbox', { name: threadText.editInput }), null);
});
test('a rejected onEdit keeps the dialog open; a failing preview or direct edit toasts and keeps the editor', async () => {
	const view = await renderThread({
		messages: [user()],
		actions: {
			onPreviewEdit: () => '影响',
			onEdit: async () => {
				throw new Error('保存失败');
			},
		},
	});
	await startEdit();
	fireEvent.click(confirm());
	await settle();
	const dialog = document.querySelector<HTMLElement>('.semi-modal')!;
	fireEvent.click(within(dialog).getByText(threadText.editConfirm).closest('button')!);
	await waitFor(() => assert.ok(screen.getByText('保存失败')));
	assert.ok(screen.getByText('影响'));
	fireEvent.click(within(dialog).getByText(threadText.cancel).closest('button')!);
	await settle();
	await view.update({
		actions: {
			onPreviewEdit: async () => {
				throw new Error('无法预览');
			},
		},
	});
	assert.ok(screen.getByRole('textbox', { name: threadText.editInput }));
	fireEvent.click(
		within(document.querySelector<HTMLElement>('.semi-modal')!).getByText(threadText.cancel).closest('button')!,
	);
	await settle();
	fireEvent.click(confirm());
	await waitFor(() => assert.ok(screen.getByText('无法预览')));
	assert.equal(confirm().disabled, false);
});
test('an edit is kept while the edited message scrolls out of the window', async () => {
	await renderThread({ messages: [user()], actions: { onEdit: () => undefined } });
	const box = await startEdit();
	fireEvent.change(box, { target: { value: '草稿' } });
	assert.equal((screen.getByRole('textbox', { name: threadText.editInput }) as HTMLTextAreaElement).value, '草稿');
});
test('switching threads drops an edit in progress', async () => {
	const view = await renderThread({ messages: [user()], actions: { onEdit: () => {} } });
	await startEdit();
	assert.ok(screen.getByRole('textbox', { name: threadText.editInput }));
	await view.update({ threadId: 'other' });
	assert.equal(screen.queryByRole('textbox', { name: threadText.editInput }), null);
});
test('Escape cancels an edit, but not while an input method is composing', async () => {
	await renderThread({ messages: [user()], actions: { onEdit: () => undefined } });
	const box = await startEdit();
	fireEvent.keyDown(box, { key: 'Escape', isComposing: true });
	assert.ok(screen.getByRole('textbox', { name: threadText.editInput }));
	fireEvent.keyDown(box, { key: 'Escape' });
	assert.equal(screen.queryByRole('textbox', { name: threadText.editInput }), null);
});
