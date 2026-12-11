import assert from 'node:assert/strict';
import { mock, test } from 'node:test';
import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import type { ChatPrompt } from '../src/index.js';
import { threadText } from '../src/core/locales/thread.js';
import { codes, message, renderThread, settle, withGeometry } from './thread-helpers.js';
withGeometry(200);
const approval = (extra: Partial<Extract<ChatPrompt, { type: 'approval' }>> = {}): ChatPrompt => ({
	id: 'p1',
	type: 'approval',
	title: '允许删除文件吗',
	toolName: 'rm_file',
	args: { path: '/tmp/a' },
	risk: '高风险',
	allowReason: false,
	status: 'pending',
	...extra,
});
const question = (extra: Partial<Extract<ChatPrompt, { type: 'question' }>> = {}): ChatPrompt => ({
	id: 'q1',
	type: 'question',
	question: '选择环境',
	options: ['测试', '生产'],
	allowFreeText: false,
	status: 'pending',
	...extra,
});
const click = (name: string) => fireEvent.click(screen.getByText(name).closest('button')!);
const deferred = () => {
	let resolve!: (value?: unknown) => void;
	let reject!: (error: Error) => void;
	const promise = new Promise((ok, no) => {
		resolve = ok;
		reject = no;
	});
	return { promise, resolve, reject };
};
test('an approval card shows title, tool, risk, arguments and the detail slot after the messages', async () => {
	await renderThread({
		messages: [message('m1')],
		prompts: [approval()],
		renderers: { renderPromptDetail: (prompt) => <div>{'详情 ' + prompt.id}</div> },
		actions: { onRespond: () => undefined },
	});
	assert.ok(screen.getByText('允许删除文件吗'));
	assert.ok(screen.getByText('rm_file'));
	assert.ok(screen.getByText('高风险'));
	assert.ok(screen.getByText('详情 p1'));
	assert.deepEqual(codes(), ['{  "path": "/tmp/a"}']);
	const card = document.querySelector('.axc-chat-prompt')!;
	assert.ok(
		document.querySelector('[data-message-id="m1"]')!.compareDocumentPosition(card) & Node.DOCUMENT_POSITION_FOLLOWING,
	);
});
test('approving and rejecting call onRespond; a reason is sent only when typed and allowed', async () => {
	const calls: unknown[][] = [];
	const view = await renderThread({
		prompts: [approval()],
		actions: { onRespond: (...args: unknown[]) => void calls.push(args) },
	});
	assert.equal(document.querySelector('textarea'), null);
	click(threadText.approve);
	await settle();
	await view.update({ prompts: [approval({ allowReason: true })] });
	click(threadText.reject);
	await settle();
	fireEvent.change(document.querySelector('textarea')!, { target: { value: '  不安全 ' } });
	click(threadText.reject);
	await settle();
	assert.deepEqual(calls, [
		['p1', { approved: true }],
		['p1', { approved: false }],
		['p1', { approved: false, reason: '  不安全 ' }],
	]);
});
test('an approval without arguments or risk shows neither', async () => {
	await renderThread({
		prompts: [approval({ args: undefined, risk: undefined })],
		actions: { onRespond: () => undefined },
	});
	assert.deepEqual(codes(), []);
	assert.ok(!screen.queryByText('高风险'));
});
test('arguments that cannot be stringified show the real error', async () => {
	await renderThread({ prompts: [approval({ args: 1n })], actions: { onRespond: () => undefined } });
	assert.ok(screen.getByText(/BigInt/));
});
test('while the callback runs the clicked button loads and the others wait', async () => {
	const pending = deferred();
	await renderThread({ prompts: [approval()], actions: { onRespond: () => pending.promise } });
	click(threadText.approve);
	await settle();
	assert.ok(screen.getByText(threadText.approve).closest('button')!.className.includes('loading'));
	assert.equal(screen.getByText(threadText.reject).closest('button')!.disabled, true);
	await act(async () => pending.resolve());
	assert.ok(!screen.getByText(threadText.approve).closest('button')!.className.includes('loading'));
	assert.equal(screen.getByText(threadText.reject).closest('button')!.disabled, false);
});
test('a failed callback toasts the error and keeps the card actionable', async () => {
	let attempts = 0;
	await renderThread({
		prompts: [approval()],
		actions: {
			onRespond: async () => {
				attempts += 1;
				if (attempts === 1) throw new Error('服务暂时不可用');
			},
		},
	});
	click(threadText.approve);
	await waitFor(() => assert.ok(screen.getByText('服务暂时不可用')));
	await settle();
	assert.equal(screen.getByText(threadText.approve).closest('button')!.disabled, false);
	click(threadText.approve);
	await settle();
	assert.equal(attempts, 2);
});
test('answered and expired prompts are inert, as are prompts without onRespond', async () => {
	const view = await renderThread({
		prompts: [approval({ status: 'expired' }), question({ status: 'answered' })],
		actions: { onRespond: () => undefined },
	});
	assert.ok(screen.getByText(threadText.expired));
	assert.ok(screen.getByText(threadText.answered));
	const controls = () =>
		[threadText.approve, threadText.reject, '测试', '生产'].filter((name) => screen.queryByText(name));
	assert.deepEqual(controls(), []);
	await view.update({ prompts: [approval(), question()], actions: { onRespond: undefined } });
	assert.deepEqual(controls(), []);
	assert.ok(screen.getByText('选择环境'));
});
test('a question offers its options as buttons', async () => {
	const calls: unknown[][] = [];
	await renderThread({ prompts: [question()], actions: { onRespond: (...args: unknown[]) => void calls.push(args) } });
	assert.equal(document.querySelector('.axc-chat-prompt-free'), null);
	click('生产');
	await settle();
	assert.deepEqual(calls, [['q1', { answer: '生产' }]]);
});
test('free text answers send with the button or Enter, never while composing or empty', async () => {
	const calls: unknown[][] = [];
	await renderThread({
		prompts: [question({ allowFreeText: true })],
		actions: { onRespond: (...args: unknown[]) => void calls.push(args) },
	});
	const input = screen.getByPlaceholderText(threadText.answerPlaceholder);
	assert.equal(screen.getByText(threadText.answerSend).closest('button')!.disabled, true);
	fireEvent.keyDown(input, { key: 'Enter' });
	fireEvent.change(input, { target: { value: '预发布' } });
	fireEvent.compositionStart(input);
	fireEvent.keyDown(input, { key: 'Enter' });
	assert.equal(calls.length, 0);
	fireEvent.compositionEnd(input);
	fireEvent.keyDown(input, { key: 'Enter' });
	await settle();
	click(threadText.answerSend);
	await settle();
	assert.deepEqual(calls, [
		['q1', { answer: '预发布' }],
		['q1', { answer: '预发布' }],
	]);
});
test('a pending free-text answer ignores a second Enter', async () => {
	const pending = deferred();
	let count = 0;
	await renderThread({
		prompts: [question({ allowFreeText: true })],
		actions: {
			onRespond: () => {
				count += 1;
				return pending.promise;
			},
		},
	});
	const input = screen.getByPlaceholderText(threadText.answerPlaceholder);
	fireEvent.change(input, { target: { value: 'x' } });
	fireEvent.keyDown(input, { key: 'Enter' });
	await settle();
	fireEvent.keyDown(input, { key: 'Enter' });
	await act(async () => pending.resolve());
	assert.equal(count, 1);
});
/** The outline drawn over a prompt card, a sibling of the card inside its region. */
const outline = (card: Element) => card.closest('.axc-chat-prompt-region')!.querySelector('.axc-chat-prompt-outline');
/** How much of the outline is drawn: the rect path is 100 long and the dash offset hides the rest. */
const drawn = (card: Element) =>
	100 - Number(outline(card)!.querySelector('rect')!.style.strokeDashoffset.replace('px', ''));
test('a pending prompt is outlined; without expiresAt the outline stays whole and is not a progress bar', async () => {
	await renderThread({ prompts: [question(), approval({ status: 'answered' })] });
	const [pending, answered] = [...document.querySelectorAll('.axc-chat-prompt')];
	assert.equal(outline(pending)!.getAttribute('role'), null);
	assert.equal(outline(pending)!.getAttribute('aria-hidden'), 'true');
	assert.equal(drawn(pending), 100);
	assert.equal(outline(answered), null);
	assert.equal(document.querySelector('[role="progressbar"]'), null);
});
test('with expiresAt the outline recedes with the seconds, changes tone, then the card stops taking answers', async () => {
	let now = Date.parse('2026-01-01T00:00:00Z');
	const clock = mock.method(Date, 'now', () => now);
	const tick = async (ms: number) => {
		now += ms;
		await act(async () => new Promise((resolve) => setTimeout(resolve, 1100)));
	};
	try {
		const calls: unknown[] = [];
		await renderThread({
			prompts: [
				question({ createdAt: '2026-01-01T00:00:00Z', expiresAt: '2026-01-01T00:01:05Z' }),
				approval({ status: 'answered', expiresAt: '2026-01-01T00:01:00Z' }),
			],
			actions: { onRespond: (...args: unknown[]) => void calls.push(args) },
		});
		const [pending, answered] = [...document.querySelectorAll('.axc-chat-prompt')];
		assert.ok(pending.classList.contains('is-pending'));
		assert.ok(!answered.classList.contains('is-pending'));
		assert.equal(outline(answered), null);
		const bar = () => outline(pending)!;
		assert.equal(bar().getAttribute('role'), 'progressbar');
		assert.equal(bar().getAttribute('aria-label'), threadText.countdown);
		assert.equal(Math.round(Number(bar().getAttribute('aria-valuenow'))), 100);
		assert.equal(Math.round(drawn(pending)), 100);
		assert.equal(bar().getAttribute('data-tone'), 'primary');
		assert.ok(screen.getByText('1 分 05 秒'));
		await tick(45_000);
		assert.equal(Math.round(drawn(pending)), 31);
		assert.equal(bar().getAttribute('data-tone'), 'primary');
		await tick(5_000);
		assert.equal(Math.round(drawn(pending)), 23);
		assert.equal(bar().getAttribute('data-tone'), 'warning');
		await tick(10_000);
		assert.ok(screen.getByText('5 秒'));
		assert.equal(Math.round(Number(bar().getAttribute('aria-valuenow'))), 8);
		assert.equal(Math.round(drawn(pending)), 8);
		assert.equal(bar().getAttribute('aria-valuetext'), '5 秒');
		assert.equal(bar().getAttribute('data-tone'), 'danger');
		await tick(5_000);
		assert.ok(!pending.classList.contains('is-pending'));
		assert.equal(outline(pending), null);
		assert.ok(screen.getAllByText(threadText.expired).length >= 1);
		assert.equal(screen.queryByText('测试'), null);
		assert.deepEqual(calls, []);
	} finally {
		clock.mock.restore();
	}
});
test('without createdAt the countdown outline starts whole when the card first renders', async () => {
	await renderThread({ prompts: [question({ expiresAt: new Date(Date.now() + 30_000).toISOString() })] });
	const bar = document.querySelector('.axc-chat-prompt-region [role="progressbar"]')!;
	assert.equal(Math.round(Number(bar.getAttribute('aria-valuenow'))), 100);
	assert.equal(drawn(document.querySelector('.axc-chat-prompt')!), 100);
	assert.ok(screen.getByText('30 秒'));
});
test('approveOptions replace 批准 with one button per scope; the chosen id and a typed reason arrive as the answer', async () => {
	const calls: unknown[] = [];
	await renderThread({
		prompts: [
			approval({
				allowReason: true,
				approveOptions: [
					{ id: 'agent', label: '本 Agent' },
					{ id: 'session', label: '本会话' },
				],
			}),
		],
		actions: { onRespond: (...args: unknown[]) => void calls.push(args) },
	});
	assert.equal(screen.queryByText(threadText.approve), null);
	click('本会话');
	await settle();
	fireEvent.change(screen.getByPlaceholderText(threadText.reasonPlaceholder), { target: { value: '只读操作' } });
	click('本 Agent');
	await settle();
	click(threadText.reject);
	await settle();
	assert.deepEqual(calls, [
		['p1', { approved: true, option: 'session' }],
		['p1', { approved: true, option: 'agent', reason: '只读操作' }],
		['p1', { approved: false, reason: '只读操作' }],
	]);
});
test('a prompt card is a region named by its title', async () => {
	await renderThread({ prompts: [approval(), question()] });
	assert.ok(screen.getByRole('region', { name: '允许删除文件吗' }));
	assert.ok(screen.getByRole('region', { name: '选择环境' }));
	assert.equal(
		document.querySelector<HTMLElement>('[data-prompt-id="q1"]')?.getAttribute('aria-labelledby') !== null,
		true,
	);
});

test('answered prompts stop their countdown work immediately', async () => {
	const expiresAt = new Date(Date.now() + 120_000).toISOString();
	let details = 0;
	const prompt = approval({ expiresAt });
	const view = await renderThread({
		prompts: [prompt],
		renderers: {
			renderPromptDetail: () => {
				details++;
				return null;
			},
		},
	});
	const initial = details;
	await act(async () => new Promise((resolve) => setTimeout(resolve, 1100)));
	assert.ok(details > initial, 'pending prompts update their countdown');
	await view.update({ prompts: [{ ...prompt, status: 'answered' }] });
	const answered = details;
	await act(async () => new Promise((resolve) => setTimeout(resolve, 1100)));
	assert.equal(details, answered, 'answered prompts do not keep rerendering each second');
});
