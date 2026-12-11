import assert from 'node:assert/strict';
import { createRef } from 'react';
import { test } from 'node:test';
import { act, fireEvent, screen } from '@testing-library/react';
import {
	actors,
	markdownReady,
	message,
	renderThread,
	scroller,
	settle,
	text,
	withGeometry,
} from './thread-helpers.js';
import { threadText } from '../src/core/locales/thread.js';
import { queueText } from '../src/core/locales/composer.js';
import type { ChatComposerHandle } from '../src/index.js';
const geometry = withGeometry();
const many = (count: number, from = 0) => Array.from({ length: count }, (_, i) => message('m' + (from + i)));
const bottom = () => scroller().scrollHeight - 600;
const ids = () => [...document.querySelectorAll<HTMLElement>('[data-message-id]')].map((el) => el.dataset.messageId);
test('renders messages with actor name, avatar initial and the log role', async () => {
	await renderThread({ messages: [message('m1'), message('m2', undefined, { actorId: 'b' })] });
	const log = screen.getByRole('log');
	assert.equal(log.getAttribute('aria-live'), 'polite');
	assert.equal(log.getAttribute('aria-label'), threadText.messageList);
	await markdownReady('内容 m1');
	assert.ok(screen.getByText('助手甲'));
	assert.ok(screen.getByText('审阅乙'));
	const avatars = document.querySelectorAll('.semi-avatar');
	assert.equal(avatars.length, 2);
	assert.equal((avatars[0] as HTMLElement).style.backgroundColor, 'rebeccapurple');
	assert.equal(avatars[0].textContent, '助');
	assert.ok(avatars[1].querySelector('img'));
});
test('system messages have their own style and no avatar', async () => {
	await renderThread({
		messages: [message('s1', [text('s1-t', '会话已压缩')], { role: 'system', actorId: 'nobody' })],
	});
	await markdownReady('会话已压缩');
	assert.ok(document.querySelector('.axc-chat-message-system .axc-chat-system'));
	assert.equal(document.querySelectorAll('.semi-avatar').length, 0);
});
test('a message of an unknown actor is a TypeError', async () => {
	await assert.rejects(
		async () => {
			const original = console.error;
			console.error = () => undefined;
			try {
				await renderThread({ messages: [message('m1', undefined, { actorId: 'ghost' })] });
			} finally {
				console.error = original;
			}
		},
		(error: Error) => error instanceof TypeError && /unknown actor "ghost"/.test(error.message),
	);
});
test('empty thread shows the Semi empty state or the empty slot', async () => {
	const view = await renderThread();
	assert.ok(document.querySelector('.semi-empty'));
	assert.ok(screen.getByText(threadText.empty));
	await view.update({ slots: { empty: <div>自定义空状态</div> } });
	assert.ok(screen.getByText('自定义空状态'));
	assert.ok(!document.querySelector('.semi-empty'));
});
test('header and composerTop slots render around the list', async () => {
	await renderThread({
		messages: many(1),
		slots: { header: <div>顶部</div>, composerTop: <div>输入上方</div> },
		composer: { onSend: async () => undefined },
	});
	assert.ok(screen.getByText('顶部'));
	assert.ok(screen.getByText('输入上方'));
	assert.ok(screen.getByRole('button', { name: '发送' }));
});
test('without onSend there is no composer; the queue shows above the composer', async () => {
	const view = await renderThread({ messages: many(1) });
	assert.ok(!document.querySelector('.axc-chat-composer'));
	await view.update({
		composer: { onSend: async () => undefined },
		queue: {
			items: [{ id: 'q1', text: '排队的消息', mode: 'queue', status: 'pending' }],
			actions: { remove: () => undefined },
		},
	});
	const queue = screen.getByText('排队的消息');
	const composer = document.querySelector('.axc-chat-composer')!;
	assert.ok(queue.compareDocumentPosition(composer) & Node.DOCUMENT_POSITION_FOLLOWING);
	fireEvent.click(screen.getByRole('button', { name: queueText.expand }));
	assert.ok(screen.getByRole('button', { name: '删除' }));
	await view.update({ composer: { onSend: async () => undefined }, queue: { items: [] } });
	assert.ok(!screen.queryByText('排队的消息'));
});
test('thousands of messages render only a window', async () => {
	await renderThread({ messages: many(3000) });
	assert.ok(ids().length > 0 && ids().length < 40, 'rendered ' + ids().length);
	assert.equal(ids().at(-1), 'm2999');
	await geometry().scrollTo(scroller(), 120000);
	assert.ok(ids().length < 40);
	assert.ok(ids().includes('m1000'));
});
test('follow keeps the bottom, stops when scrolled up and 回到底部 returns', async () => {
	const view = await renderThread({ messages: many(30) });
	const el = scroller();
	assert.equal(geometry().top(el), bottom());
	assert.ok(!screen.queryByText('回到底部'));
	await view.update({ messages: many(32) });
	assert.equal(geometry().top(el), bottom());
	await geometry().scrollTo(el, 500);
	await view.update({ messages: many(34) });
	assert.equal(geometry().top(el), 500);
	const back = screen.getByText('回到底部').closest('button')!;
	fireEvent.click(back);
	await settle();
	assert.equal(geometry().top(el), bottom());
	assert.ok(!screen.queryByText('回到底部'));
});
test('scroll position is restored per thread id', async () => {
	const view = await renderThread({ threadId: 'a', messages: many(30) });
	await geometry().scrollTo(scroller(), 700);
	await view.update({ threadId: 'b', messages: many(10, 100) });
	assert.ok(ids().includes('m109'));
	await view.update({ threadId: 'a', messages: many(30) });
	assert.equal(geometry().top(scroller()), 700);
	assert.ok(ids().includes('m7'));
});
test('React keys are the ids: existing rows keep their DOM nodes when messages are inserted', async () => {
	const view = await renderThread({ messages: [message('x1'), message('x2')] });
	const before = document.querySelector('[data-message-id="x2"]');
	await view.update({ messages: [message('x0'), message('x1'), message('x2'), message('x3')] });
	assert.equal(document.querySelector('[data-message-id="x2"]'), before);
	assert.deepEqual(ids(), ['x0', 'x1', 'x2', 'x3']);
});
test('custom parts need renderPart', async () => {
	const custom = message('c1', [{ id: 'p', type: 'custom', kind: 'chart', data: { n: 1 } }]);
	const quiet = async (run: () => Promise<unknown>) => {
		const original = console.error;
		console.error = () => undefined;
		try {
			return await run();
		} finally {
			console.error = original;
		}
	};
	await assert.rejects(
		() => quiet(() => renderThread({ messages: [custom] })),
		(error: Error) => error instanceof TypeError && /renderPart/.test(error.message),
	);
	await renderThread({
		messages: [custom],
		renderers: {
			renderPart: (part, owner) => <div>{`图表 ${part.kind} ${JSON.stringify(part.data)} ${owner.id}`}</div>,
		},
	});
	assert.ok(screen.getByText('图表 chart {"n":1} c1'));
	assert.deepEqual(actors.length, 3);
	await act(async () => undefined);
});
test('ChatThread passes composer.handleRef and slots.composerTools to its composer', async () => {
	const ref = createRef<ChatComposerHandle>();
	await renderThread({
		composer: { handleRef: ref, running: false, sendModes: ['send'], onSend: async () => undefined },
		slots: { composerTools: <span>模型选择</span> },
	});
	act(() => ref.current!.setText('你好'));
	assert.equal((screen.getByRole('textbox') as HTMLTextAreaElement).value, '你好');
	assert.ok(screen.getByText('模型选择').closest('.axc-chat-composer-tools'));
});
