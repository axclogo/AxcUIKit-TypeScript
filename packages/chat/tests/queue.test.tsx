import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { Toast } from '@douyinfe/semi-ui';
import { ChatQueue, type ChatQueueActions, type ChatQueueItem } from '../src/index.js';
import { queueText } from '../src/core/locales/composer.js';
afterEach(() => {
	cleanup();
	Toast.destroyAll();
});
const flush = async () => {
	for (let i = 0; i < 5; i += 1) await act(async () => Promise.resolve());
};
const items: ChatQueueItem[] = [
	{ id: 'a', text: '第一条', mode: 'queue', status: 'pending' },
	{ id: 'b', text: '第二条', mode: 'queue', status: 'running' },
	{ id: 'c', text: '第三条', mode: 'queue', status: 'failed', error: '额度不足' },
	{ id: 'd', text: '插话一', mode: 'insert', status: 'accepted' },
	{
		id: 'e',
		text: '带附件',
		mode: 'queue',
		status: 'pending',
		attachments: [{ id: 'x', name: 'x', contentType: 'a/b', url: '/x' }],
	},
];
const row = (text: string) =>
	screen
		.getAllByText(text)
		.map((element) => element.closest('.axc-chat-queue-row'))
		.find(Boolean) as HTMLElement;
/** Renders the queue and expands the popover that holds the full list. */
function renderQueue(element: React.ReactElement) {
	const view = render(element);
	fireEvent.click(screen.getByRole('button', { name: queueText.expand }));
	return view;
}
const button = (text: string, name: string) => within(row(text)).queryByRole('button', { name });
const all: () => ChatQueueActions & { calls: unknown[][] } = () => {
	const calls: unknown[][] = [];
	const record =
		(name: string) =>
		(...args: unknown[]) =>
			void calls.push([name, ...args]);
	return {
		calls,
		reorder: record('reorder'),
		edit: record('edit'),
		remove: record('remove'),
		retry: record('retry'),
		steer: record('steer'),
	};
};
test('no callbacks means no controls and an empty queue renders nothing', () => {
	const view = renderQueue(<ChatQueue items={items} actions={{}} />);
	assert.deepEqual(
		screen.queryAllByRole('button').map((b) => b.getAttribute('aria-label')),
		[queueText.collapse],
	);
	assert.ok(screen.getAllByText('第一条').length > 0);
	view.rerender(<ChatQueue items={[]} actions={{}} />);
	assert.equal(view.container.querySelectorAll('section').length, 0);
});
test('queue and insert items sit in two labelled groups', () => {
	renderQueue(<ChatQueue items={items} actions={{}} />);
	const queue = screen.getByRole('region', { name: queueText.queueGroup });
	const insert = screen.getByRole('region', { name: queueText.insertGroup });
	assert.ok(within(queue).getByText('第一条'));
	assert.ok(!within(queue).queryByText('插话一'));
	assert.ok(within(insert).getByText('插话一'));
	cleanup();
	renderQueue(<ChatQueue items={items.filter((item) => item.mode === 'queue')} actions={{}} />);
	assert.ok(!screen.queryByRole('region', { name: queueText.insertGroup }));
});
test('each control appears only with its callback', () => {
	for (const key of ['reorder', 'edit', 'remove', 'retry', 'steer'] as const) {
		cleanup();
		const actions = all();
		renderQueue(<ChatQueue items={items} actions={{ [key]: actions[key] }} />);
		const present = (text: string, name: string) => Boolean(button(text, name));
		assert.equal(present('第一条', queueText.moveUp) || present('第二条', queueText.moveUp), key === 'reorder');
		assert.equal(present('第一条', queueText.edit), key === 'edit');
		assert.equal(present('第一条', queueText.remove), key === 'remove');
		assert.equal(present('第三条', queueText.retry), key === 'retry');
		assert.equal(present('第一条', queueText.steer), key === 'steer');
		assert.equal(
			screen.queryAllByRole('button', { name: new RegExp('^' + queueText.move) }).length > 0,
			key === 'reorder',
		);
	}
});
test('retry only shows on failed items and steer only on queued items', () => {
	renderQueue(<ChatQueue items={items} actions={{ retry: () => 0, steer: () => 0 }} />);
	assert.ok(button('第三条', queueText.retry));
	assert.ok(!button('第一条', queueText.retry));
	assert.ok(!button('插话一', queueText.steer));
	assert.ok(!button('第二条', queueText.steer));
});
test('move up, move down and set as next reorder through the callback', async () => {
	const actions = all();
	renderQueue(<ChatQueue items={items.filter((item) => item.status !== 'running')} actions={actions} />);
	fireEvent.click(button('第三条', queueText.moveUp) as HTMLElement);
	fireEvent.click(button('第三条', queueText.moveDown) as HTMLElement);
	fireEvent.click(button('带附件', queueText.setNext) as HTMLElement);
	await flush();
	assert.deepEqual(
		actions.calls,
		[
			['reorder', ['c', 'a', 'e']],
			['reorder', ['a', 'e', 'c']],
			['reorder', ['e', 'a', 'c']],
		],
		JSON.stringify(actions.calls),
	);
	assert.equal((button('第一条', queueText.moveUp) as HTMLButtonElement).disabled, true);
	assert.equal((button('第一条', queueText.setNext) as HTMLButtonElement).disabled, true);
	assert.equal((button('带附件', queueText.moveDown) as HTMLButtonElement).disabled, true);
	const insert = screen.getByRole('region', { name: queueText.insertGroup });
	assert.equal((within(insert).getByRole('button', { name: queueText.moveUp }) as HTMLButtonElement).disabled, true);
});
test('keyboard on the handle reorders within the group', async () => {
	const actions = all();
	renderQueue(<ChatQueue items={items.filter((item) => item.status !== 'running')} actions={actions} />);
	fireEvent.keyDown(screen.getByRole('button', { name: queueText.move + ' 第一条' }), { key: 'ArrowDown' });
	await flush();
	assert.deepEqual(actions.calls, [['reorder', ['c', 'a', 'e']]]);
});
test('a rejected reorder shows an error toast', async () => {
	renderQueue(
		<ChatQueue
			items={items}
			actions={{
				reorder: async () => {
					throw new Error('排序失败了');
				},
			}}
		/>,
	);
	fireEvent.click(button('第三条', queueText.moveUp) as HTMLElement);
	await flush();
	await waitFor(() => assert.ok(screen.getByText('排序失败了')));
});
test('a non-Error rejection is toasted as text', async () => {
	renderQueue(
		<ChatQueue
			items={items}
			actions={{
				retry: () => {
					throw 'plain';
				},
			}}
		/>,
	);
	fireEvent.click(button('第三条', queueText.retry) as HTMLElement);
	await flush();
	await waitFor(() => assert.ok(screen.getByText('plain')));
});
test('failed items show the error in a tooltip and retry calls back', async () => {
	const actions = all();
	renderQueue(<ChatQueue items={items} actions={actions} />);
	fireEvent.mouseEnter(screen.getByText(queueText.status.failed).closest('span') as HTMLElement);
	await waitFor(() => assert.ok(screen.getByText('额度不足')));
	fireEvent.click(button('第三条', queueText.retry) as HTMLElement);
	await flush();
	assert.deepEqual(actions.calls, [['retry', 'c']]);
});
test('statuses and attachment counts show as tags', () => {
	renderQueue(<ChatQueue items={items} actions={{}} />);
	assert.ok(screen.getByText(queueText.status.running));
	assert.ok(screen.getByText(queueText.status.accepted));
	assert.ok(screen.getByText('1' + queueText.attachments));
	assert.equal(screen.queryAllByText(queueText.status.pending).length, 0);
});
test('custom statuses use host labels and only explicitly declared capabilities', async () => {
	const aborted: ChatQueueItem = {
		id: 'aborted',
		text: '被中止的任务',
		mode: 'queue',
		status: 'aborted',
		statusLabel: '已中止',
		capabilities: { retry: true, edit: false },
	};
	const actions = all();
	renderQueue(<ChatQueue items={[aborted]} actions={actions} />);
	assert.ok(screen.getByText('已中止'));
	assert.ok(button(aborted.text, queueText.retry));
	for (const name of [queueText.edit, queueText.remove, queueText.recall, queueText.steer, queueText.moveUp])
		assert.equal(button(aborted.text, name), null, name);
	assert.equal(screen.queryByRole('button', { name: queueText.move + ' ' + aborted.text }), null);
	fireEvent.click(button(aborted.text, queueText.retry) as HTMLElement);
	await flush();
	assert.deepEqual(actions.calls, [['retry', aborted.id]]);
});
test('undeclared custom statuses stay read-only and show their raw status when no label is supplied', () => {
	const custom: ChatQueueItem = { id: 'custom', text: '自定义状态', mode: 'queue', status: 'paused' };
	renderQueue(<ChatQueue items={[custom]} actions={all()} />);
	assert.ok(screen.getByText('paused'));
	assert.equal(within(row(custom.text)).queryAllByRole('button').length, 0);
	assert.equal(screen.queryByRole('button', { name: queueText.move + ' ' + custom.text }), null);
});
test('explicit false capabilities suppress legacy actions and a pending statusLabel remains visible', () => {
	const locked: ChatQueueItem = {
		id: 'locked',
		text: '宿主锁定的消息',
		mode: 'queue',
		status: 'pending',
		statusLabel: '等待宿主恢复',
		capabilities: { reorder: false, edit: false, remove: false, retry: false, steer: false, recall: false },
	};
	renderQueue(<ChatQueue items={[locked]} actions={all()} />);
	assert.ok(screen.getByText('等待宿主恢复'));
	assert.equal(within(row(locked.text)).queryAllByRole('button').length, 0);
	assert.equal(screen.queryByRole('button', { name: queueText.move + ' ' + locked.text }), null);
});
test('running items never expose item actions, even when every capability and callback is present', () => {
	const running: ChatQueueItem = {
		id: 'running',
		text: '正在执行',
		mode: 'queue',
		status: 'running',
		capabilities: { reorder: true, edit: true, remove: true, retry: true, steer: true, recall: true },
	};
	renderQueue(<ChatQueue items={[running]} actions={all()} />);
	assert.equal(within(row(running.text)).queryAllByRole('button').length, 0);
	assert.equal(screen.queryByRole('button', { name: queueText.move + ' ' + running.text }), null);
	assert.deepEqual(
		screen.getAllByRole('button').map((node) => node.getAttribute('aria-label')),
		[queueText.collapse],
	);
});
test('quick actions use the next item capabilities and a rejected custom retry reports the original error', async () => {
	const aborted: ChatQueueItem = {
		id: 'aborted',
		text: '自定义重试',
		mode: 'queue',
		status: 'aborted',
		statusLabel: '已中止',
		capabilities: { retry: true },
	};
	let calls = 0;
	render(
		<ChatQueue
			items={[aborted]}
			actions={{
				retry: () => {
					calls++;
					return Promise.reject(new Error('重试未获授权'));
				},
			}}
		/>,
	);
	fireEvent.click(screen.getByRole('button', { name: new RegExp(queueText.retry) }));
	await flush();
	await waitFor(() => assert.ok(screen.getByText('重试未获授权')));
	assert.equal(calls, 1);
});
test('steer is disabled with an explanation for items with attachments', async () => {
	const actions = all();
	renderQueue(<ChatQueue items={items} actions={actions} />);
	const blocked = button('带附件', queueText.steer) as HTMLButtonElement;
	assert.equal(blocked.disabled, true);
	fireEvent.mouseEnter(blocked.closest('span') as HTMLElement);
	await waitFor(() => assert.ok(screen.getByText(queueText.steerBlocked)));
	fireEvent.click(button('第一条', queueText.steer) as HTMLElement);
	await flush();
	assert.deepEqual(actions.calls, [['steer', 'a']]);
});
test('remove asks for confirmation first', async () => {
	const actions = all();
	renderQueue(<ChatQueue items={items} actions={actions} />);
	fireEvent.click(button('第一条', queueText.remove) as HTMLElement);
	await waitFor(() => assert.ok(screen.getByText(queueText.removeConfirm)));
	assert.equal(actions.calls.length, 0);
	fireEvent.click(screen.getByRole('button', { name: '确定' }));
	await flush();
	assert.deepEqual(actions.calls, [['remove', 'a']]);
});
const startEdit = (text: string) => fireEvent.click(button(text, queueText.edit) as HTMLElement);
const field = () => screen.getByRole('textbox') as HTMLInputElement;
test('inline edit saves with Enter or the save button and cancels with Escape or the cancel button', async () => {
	const actions = all();
	renderQueue(<ChatQueue items={items} actions={actions} />);
	startEdit('第一条');
	fireEvent.change(field(), { target: { value: '改过的' } });
	fireEvent.keyDown(field(), { key: 'Enter' });
	await flush();
	assert.deepEqual(actions.calls, [['edit', 'a', '改过的']]);
	assert.ok(!screen.queryByRole('textbox'));
	startEdit('第一条');
	fireEvent.change(field(), { target: { value: '又改' } });
	fireEvent.click(screen.getByRole('button', { name: queueText.save }));
	await flush();
	assert.equal(actions.calls.length, 2);
	startEdit('第一条');
	fireEvent.keyDown(field(), { key: 'Escape' });
	assert.ok(!screen.queryByRole('textbox'));
	startEdit('第一条');
	fireEvent.click(screen.getByRole('button', { name: queueText.cancel }));
	assert.ok(!screen.queryByRole('textbox'));
	assert.equal(actions.calls.length, 2);
});
test('an unchanged edit just closes', async () => {
	const actions = all();
	renderQueue(<ChatQueue items={items} actions={actions} />);
	startEdit('第一条');
	fireEvent.keyDown(field(), { key: 'Enter' });
	await flush();
	assert.equal(actions.calls.length, 0);
	assert.ok(!screen.queryByRole('textbox'));
});
test('edit Enter is IME safe and an empty text cannot be saved', async () => {
	const actions = all();
	renderQueue(<ChatQueue items={items} actions={actions} />);
	startEdit('第一条');
	fireEvent.change(field(), { target: { value: '拼音' } });
	fireEvent.compositionStart(field());
	fireEvent.keyDown(field(), { key: 'Enter' });
	fireEvent.compositionEnd(field());
	fireEvent.keyDown(field(), { key: 'Enter', isComposing: true });
	fireEvent.keyDown(field(), { key: 'Enter', keyCode: 229 });
	await flush();
	assert.equal(actions.calls.length, 0);
	fireEvent.change(field(), { target: { value: '  ' } });
	assert.equal((screen.getByRole('button', { name: queueText.save }) as HTMLButtonElement).disabled, true);
	fireEvent.keyDown(field(), { key: 'Enter' });
	await flush();
	assert.equal(actions.calls.length, 0);
});
test('an item with attachments may have its text emptied', async () => {
	const actions = all();
	renderQueue(<ChatQueue items={items} actions={actions} />);
	startEdit('带附件');
	fireEvent.change(field(), { target: { value: '' } });
	fireEvent.keyDown(field(), { key: 'Enter' });
	await flush();
	assert.deepEqual(actions.calls, [['edit', 'e', '']]);
});
test('a rejected edit keeps the field open with the error toasted', async () => {
	let fail = true;
	const edits: string[] = [];
	renderQueue(
		<ChatQueue
			items={items}
			actions={{
				edit: async (_, text) => {
					edits.push(text);
					if (fail) throw new Error('保存失败了');
				},
			}}
		/>,
	);
	startEdit('第一条');
	fireEvent.change(field(), { target: { value: 'x' } });
	fireEvent.keyDown(field(), { key: 'Enter' });
	await flush();
	await waitFor(() => assert.ok(screen.getByText('保存失败了')));
	assert.equal(field().value, 'x');
	assert.equal(field().disabled, false);
	fail = false;
	fireEvent.keyDown(field(), { key: 'Enter' });
	await flush();
	assert.deepEqual(edits, ['x', 'x']);
	assert.ok(!screen.queryByRole('textbox'));
});
test('the strip summarizes the queue and offers quick actions for the next item', async () => {
	const actions = all();
	render(<ChatQueue items={items} actions={actions} />);
	assert.ok(screen.getByText(queueText.summary(4, 1)));
	fireEvent.click(screen.getByRole('button', { name: queueText.steer }));
	await flush();
	assert.deepEqual(actions.calls, [['steer', 'a']]);
	cleanup();
	render(<ChatQueue items={[items[2]]} actions={actions} />);
	fireEvent.click(screen.getByRole('button', { name: new RegExp(queueText.retry) }));
	await flush();
	assert.deepEqual(actions.calls.at(-1), ['retry', 'c']);
	cleanup();
	render(<ChatQueue items={[items[4]]} actions={actions} />);
	assert.ok(!screen.queryByRole('button', { name: queueText.steer }));
});

test('the queue strip is not an extra tab stop around its actionable buttons', () => {
	render(<ChatQueue items={items} actions={all()} />);
	assert.equal(document.querySelector<HTMLElement>('.axc-chat-queue')!.tabIndex, -1);
	assert.equal(screen.getByRole('button', { name: queueText.expand }).tabIndex, 0);
});

test('recall is a separate pending-item action, keeps the full attachment payload and suppresses repeated pending clicks', async () => {
	const item = { ...items[0], attachments: [{ id: 'a', name: 'a.txt', contentType: 'text/plain', url: '/a.txt' }] };
	const seen: ChatQueueItem[] = [];
	let finish!: () => void;
	render(
		<ChatQueue
			items={[item, items[1]]}
			actions={{
				recall: (value) => {
					seen.push(value);
					return new Promise<void>((resolve) => {
						finish = resolve;
					});
				},
				edit: () => {},
			}}
		/>,
	);
	fireEvent.click(screen.getByRole('button', { name: queueText.expand }));
	await flush();
	assert.equal(screen.getAllByRole('button', { name: queueText.recall }).length, 1);
	const recall = screen.getByRole('button', { name: queueText.recall });
	await act(async () => fireEvent.click(recall));
	await act(async () => fireEvent.click(recall));
	assert.deepEqual(seen, [item]);
	await act(async () => finish());
	assert.ok(screen.getAllByRole('button', { name: queueText.edit }).length > 0);
	assert.ok(screen.getAllByText(item.text).length > 0, 'UIKit does not mutate the host queue');
});
