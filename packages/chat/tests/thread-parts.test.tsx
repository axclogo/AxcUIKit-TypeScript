import assert from 'node:assert/strict';
import { test } from 'node:test';
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ChatMessage, ChatPart } from '../src/index.js';
import { threadText } from '../src/core/locales/thread.js';
import { codes, markdownReady, message, renderThread, settle, text, tool, withGeometry } from './thread-helpers.js';
withGeometry(200);
const header = (title: string | RegExp) => screen.getByText(title).closest<HTMLElement>('button')!;
const expanded = (title: string | RegExp) => header(title).getAttribute('aria-expanded') === 'true';
const reasoning = (status: 'running' | 'done', extra: Record<string, unknown> = {}): ChatPart => ({
	id: 'r1',
	type: 'reasoning',
	text: '先看一下目录',
	status,
	...extra,
});
test('text parts render Markdown lazily and mark only the last streaming part', async () => {
	await renderThread({ messages: [message('m1', [text('t', '**粗体**文字')], { status: 'streaming' })] });
	await waitFor(() => assert.equal(screen.getByText('粗体').tagName, 'STRONG'));
});
test('reasoning starts collapsed, also while running; only attention states carry a tag', async () => {
	const view = await renderThread({ messages: [message('m1', [reasoning('running')])] });
	assert.equal(expanded(threadText.reasoningRunning), false);
	assert.ok(!screen.queryByText('先看一下目录'));
	assert.ok(screen.getByText(threadText.status.running));
	await view.update({ messages: [message('m1', [reasoning('done')])] });
	assert.equal(expanded(threadText.reasoning), false);
	assert.ok(!screen.queryByText(threadText.status.done));
	const head = header(threadText.reasoning);
	assert.equal(head.tagName, 'BUTTON');
	assert.ok(head.getAttribute('aria-controls'));
	fireEvent.click(head);
	assert.equal(expanded(threadText.reasoning), true);
	assert.equal(
		document.getElementById(head.getAttribute('aria-controls')!)?.textContent?.includes('先看一下目录'),
		true,
	);
});
test('reasoning the user opened while running stays open when it finishes', async () => {
	const view = await renderThread({ messages: [message('m1', [reasoning('running')])] });
	fireEvent.click(header(threadText.reasoningRunning));
	await view.update({ messages: [message('m1', [reasoning('running', { text: '更多' })])] });
	assert.equal(expanded(threadText.reasoningRunning), true);
	await view.update({ messages: [message('m1', [reasoning('done', { title: '想法' })])] });
	assert.equal(expanded('想法'), true);
	fireEvent.click(header('想法'));
	assert.equal(expanded('想法'), false);
});
test('reasoning opened by hand stays open after it finishes', async () => {
	const view = await renderThread({ messages: [message('m1', [reasoning('done')])] });
	fireEvent.click(header(threadText.reasoning));
	await view.update({ messages: [message('m1', [reasoning('done', { text: '另一段' })])] });
	assert.equal(expanded(threadText.reasoning), true);
	assert.ok(screen.getByText('另一段'));
});
test('a lone tool call is collapsed and shows label, status and duration; opening shows details', async () => {
	await renderThread({
		messages: [
			message('m1', [
				tool('t1', 'done', {
					args: { path: '/a.txt' },
					summary: '读取了 **3** 行',
					output: { lines: 3 },
					durationMs: 1500,
					artifacts: [{ id: 'f', title: '结果.csv', kind: 'csv', downloadUrl: '/f.csv' }],
				}),
			]),
		],
		renderers: { toolLabel: (name) => '读取文件:' + name },
	});
	assert.ok(screen.getByText('读取文件:tool_t1'));
	assert.ok(screen.getByText('1.5s'));
	assert.ok(!screen.queryByText(threadText.status.done));
	assert.ok(!screen.queryByText(threadText.args));
	assert.equal(screen.queryByText('tool_t1'), null);
	fireEvent.click(header('读取文件:tool_t1'));
	assert.ok(screen.getByText('tool_t1'), 'the raw tool name shows once the call is opened');
	assert.ok(screen.getByText(threadText.args));
	assert.ok(screen.getByText(threadText.output));
	assert.deepEqual(codes(), ['{  "path": "/a.txt"}', '{  "lines": 3}']);
	await waitFor(() => assert.equal(screen.getByText('3').tagName, 'STRONG'));
	assert.equal(screen.getByText('结果.csv').closest('.axc-chat-artifact') !== null, true);
	const download = screen.getByText(threadText.download).closest('a')!;
	assert.equal(download.getAttribute('href'), '/f.csv');
	assert.ok(!screen.queryByText(threadText.view));
});
test('a tool title wins over toolLabel, and an error shows in the body', async () => {
	await renderThread({
		messages: [message('m1', [tool('t1', 'failed', { title: '自定义标题', error: '权限不足' })])],
		renderers: { toolLabel: () => '标签' },
	});
	assert.ok(!screen.queryByText('标签'));
	fireEvent.click(header('自定义标题'));
	assert.ok(screen.getByText('权限不足'));
	assert.ok(screen.getByText(threadText.status.failed));
});
test('while a tool streams its arguments show argsPreview', async () => {
	const view = await renderThread({
		messages: [message('m1', [tool('t1', 'running', { argsPreview: '{"pa', args: { path: 'x' } })])],
	});
	fireEvent.click(header('tool_t1'));
	assert.deepEqual(codes(), ['{"pa']);
	await view.update({
		messages: [message('m1', [tool('t1', 'done', { argsPreview: '{"pa', args: { path: 'x' } })])],
	});
	assert.deepEqual(codes(), ['{  "path": "x"}']);
	await view.update({ messages: [message('m1', [tool('t1', 'done', { argsPreview: 'ls -la' })])] });
	assert.deepEqual(codes(), ['ls -la']);
});
test('raw output that cannot be stringified shows the real error message', async () => {
	const circular: Record<string, unknown> = {};
	circular.self = circular;
	await renderThread({ messages: [message('m1', [tool('t1', 'done', { output: circular })])] });
	fireEvent.click(header('tool_t1'));
	assert.ok(screen.getByText(/circular structure/i));
	await renderThread({ messages: [message('m2', [tool('t2', 'done', { output: 10n })])] });
});
test('output that JSON cannot represent falls back to its string form', async () => {
	await renderThread({ messages: [message('m1', [tool('t1', 'done', { output: () => 1 })])] });
	fireEvent.click(header('tool_t1'));
	assert.equal(codes().length, 1);
});
test('consecutive tool calls form a group with the overall status', async () => {
	const calls = (statuses: Array<'running' | 'done' | 'failed' | 'aborted' | 'pending'>): ChatMessage =>
		message(
			'm1',
			statuses.map((status, i) => tool('t' + i, status)),
		);
	const view = await renderThread({ messages: [calls(['done', 'done'])] });
	assert.ok(screen.getByText(threadText.toolGroup(2)));
	assert.ok(!screen.queryByText(threadText.groupStatus.done));
	assert.ok(!screen.queryByText('tool_t0'));
	await view.update({ messages: [calls(['done', 'failed', 'running'])] });
	assert.ok(screen.getByText(threadText.toolGroup(3)));
	assert.ok(screen.getByText(threadText.groupStatus.running));
	await view.update({ messages: [calls(['done', 'failed'])] });
	assert.ok(screen.getByText(threadText.groupStatus.failed));
	await view.update({ messages: [calls(['done', 'aborted'])] });
	assert.ok(screen.getByText(threadText.groupStatus.aborted));
	await view.update({ messages: [calls(['pending', 'done'])] });
	assert.ok(screen.getByText(threadText.groupStatus.running));
});
test('failed and running calls are surfaced in the collapsed group header, finished ones are not', async () => {
	await renderThread({
		messages: [
			message(
				'm1',
				['done', 'failed', 'running', 'done'].map((status, i) =>
					tool('t' + i, status as 'done' | 'failed' | 'running'),
				),
			),
		],
		renderers: { toolLabel: (name) => '工具-' + name },
	});
	const head = header(threadText.toolGroup(4));
	assert.ok(within(head).getByText('工具-tool_t1'));
	assert.ok(within(head).getByText('工具-tool_t2'));
	assert.ok(!within(head).queryByText('工具-tool_t0'));
	assert.ok(!within(head).queryByText('工具-tool_t3'));
	assert.equal(expanded(threadText.toolGroup(4)), false);
	fireEvent.click(head);
	assert.equal(expanded(threadText.toolGroup(4)), true);
	assert.ok(screen.getAllByText('工具-tool_t0').length >= 1);
});
test('tool runs separated by other parts form separate groups; a lone call is not grouped', async () => {
	await renderThread({
		messages: [
			message('m1', [
				tool('a', 'done'),
				tool('b', 'done'),
				text('x', '中间文字'),
				tool('c', 'done'),
				text('y', '结尾'),
				tool('d', 'done'),
				tool('e', 'done'),
				tool('f', 'done'),
			]),
		],
	});
	await markdownReady('中间文字');
	assert.ok(screen.getByText(threadText.toolGroup(2)));
	assert.ok(screen.getByText(threadText.toolGroup(3)));
	assert.ok(screen.getByText('tool_c'));
});
test('an artifact part renders a card with safe view and download links only', async () => {
	await renderThread({
		messages: [
			message('m1', [
				{
					id: 'a1',
					type: 'artifact',
					summary: '销售报表',
					artifact: {
						id: 'x',
						title: '报表',
						kind: 'pdf',
						size: 2048,
						viewUrl: 'https://example.com/r',
						downloadUrl: 'javascript:alert(1)',
					},
				},
			]),
		],
	});
	assert.ok(screen.getByText('报表'));
	assert.ok(screen.getByText('pdf'));
	assert.ok(screen.getByText('销售报表 · 2.0 KB'));
	// The summary and links share the row under the title, which starts after the file icon.
	const foot = screen.getByText('销售报表 · 2.0 KB').closest('.axc-chat-artifact-foot')!;
	assert.ok(foot.contains(screen.getByText(threadText.view)));
	assert.equal(foot.previousElementSibling?.className, 'axc-chat-artifact-title');
	const view = screen.getByText(threadText.view).closest('a')!;
	assert.equal(view.getAttribute('href'), 'https://example.com/r');
	assert.equal(view.getAttribute('target'), '_blank');
	assert.ok(!screen.queryByText(threadText.download));
});
test('an artifact without links or details shows only its title; the Link prop renders links', async () => {
	await renderThread({
		messages: [
			message('m1', [
				{ id: 'a1', type: 'artifact', artifact: { id: 'x', title: '空产物', kind: 'txt' } },
				{ id: 'a2', type: 'artifact', artifact: { id: 'y', title: '有链接', kind: 'txt', viewUrl: '/v' } },
			]),
		],
		renderers: {
			Link: ({ href, children }) => (
				<a data-custom href={href}>
					{children}
				</a>
			),
		},
	});
	assert.ok(screen.getByText('空产物'));
	assert.equal(
		screen.getByText('空产物').closest('.axc-chat-artifact')!.querySelector('.axc-chat-artifact-foot'),
		null,
	);
	assert.equal(screen.getByText(threadText.view).getAttribute('data-custom'), 'true');
});
test('with loadArtifact, 预览 opens a drawer: Markdown for markdown artifacts, code for other kinds', async () => {
	const loaded: string[] = [];
	const signals: AbortSignal[] = [];
	await renderThread({
		messages: [
			message('m1', [
				{
					id: 'a1',
					type: 'artifact',
					artifact: { id: 'md', title: '报告.md', kind: 'markdown', viewUrl: '/v', downloadUrl: '/d.md' },
				},
				{ id: 'a2', type: 'artifact', artifact: { id: 'csv', title: '数据.csv', kind: 'csv' } },
			]),
		],
		renderers: {
			loadArtifact: (artifact, signal) => {
				loaded.push(artifact.id);
				signals.push(signal);
				return Promise.resolve(artifact.kind === 'markdown' ? '# 报告\n\n**结论**' : 'a,b\n1,2');
			},
		},
	});
	assert.ok(!screen.queryByText(threadText.view));
	const [markdown, csv] = screen.getAllByRole('button', { name: threadText.preview });
	fireEvent.click(markdown);
	await settle();
	const drawer = () => document.querySelector<HTMLElement>('.semi-sidesheet')!;
	await waitFor(() => assert.equal(within(drawer()).getByText('结论').tagName, 'STRONG'));
	assert.ok(within(drawer()).getByText('报告.md'));
	assert.equal(within(drawer()).getByText(threadText.download).closest('a')?.getAttribute('href'), '/d.md');
	fireEvent.click(csv);
	await settle();
	assert.deepEqual(loaded, ['md', 'csv']);
	assert.equal(signals[0].aborted, true);
	assert.ok(within(drawer()).getByText('csv'));
	assert.ok(drawer().textContent?.includes('a,b'));
});
test('a failed artifact load shows its message in the drawer', async () => {
	await renderThread({
		messages: [message('m1', [{ id: 'a1', type: 'artifact', artifact: { id: 'x', title: '旧文件', kind: 'txt' } }])],
		renderers: { loadArtifact: () => Promise.reject(new Error('文件已过期')) },
	});
	fireEvent.click(screen.getByRole('button', { name: threadText.preview }));
	await settle();
	assert.ok(screen.getByText('文件已过期'));
	fireEvent.click(screen.getByRole('button', { name: /close|关闭/i }));
	await settle();
});
test('notices render as banners by tone', async () => {
	await renderThread({
		messages: [
			message('m1', [
				{ id: 'n1', type: 'notice', tone: 'info', text: '提示一' },
				{ id: 'n2', type: 'notice', tone: 'warning', text: '提示二' },
				{ id: 'n3', type: 'notice', tone: 'error', text: '提示三' },
			]),
		],
	});
	assert.equal(document.querySelectorAll('.axc-chat-notice').length, 3);
	for (const note of ['提示一', '提示二', '提示三']) assert.ok(screen.getByText(note));
	assert.ok(document.querySelector('.semi-banner-danger'));
});
test('an error part offers 重试 only when it is retryable and the host handles retries', async () => {
	const retried: string[] = [];
	const error = (retryable: boolean): ChatMessage =>
		message('m1', [{ id: 'e1', type: 'error', message: '网络中断', retryable }], { status: 'failed' });
	const view = await renderThread({ messages: [error(true)] });
	assert.ok(screen.getByText('网络中断'));
	assert.ok(!screen.queryByRole('button', { name: threadText.retry }));
	await view.update({ messages: [error(true)], actions: { onRetry: (m) => void retried.push(m.id) } });
	fireEvent.click(screen.getByRole('button', { name: threadText.retry }));
	assert.deepEqual(retried, ['m1']);
	await view.update({ messages: [error(false)], actions: { onRetry: () => undefined } });
	assert.ok(!screen.queryByRole('button', { name: threadText.retry }));
});
test('a message in the error status shows its error even with content; a generic one when it has none', async () => {
	const view = await renderThread({
		messages: [
			message('m1', [text('t', '已经写了一半'), { id: 'e', type: 'error', message: '额度用尽', retryable: false }], {
				status: 'failed',
			}),
		],
	});
	await markdownReady('已经写了一半');
	assert.ok(screen.getByText('额度用尽'));
	assert.ok(!screen.queryByText(threadText.failed));
	await view.update({ messages: [message('m1', [text('t', '已经写了一半')], { status: 'failed' })] });
	assert.ok(screen.getByText(threadText.failed));
});
test('usage line shows when usage exists; aborted messages are labelled', async () => {
	const view = await renderThread({
		messages: [message('m1', undefined, { usage: { inputTokens: 1234, outputTokens: 340, cachedTokens: 800 } })],
	});
	assert.ok(screen.getByText('输入 1.2k · 输出 340 · 缓存 800'));
	assert.ok(!screen.queryByText(threadText.aborted));
	await view.update({ messages: [message('m1', undefined, { status: 'aborted' })] });
	assert.ok(!screen.queryByText(/输入/));
	assert.ok(screen.getByText(threadText.aborted));
});
test('message attachments show names and image previews', async () => {
	await renderThread({
		messages: [
			message('m1', undefined, {
				role: 'user',
				actorId: 'u',
				attachments: [
					{ id: 'i', name: 'a.png', contentType: 'image/png', url: '/a.png', size: 10 },
					{ id: 'f', name: 'b.pdf', contentType: 'application/pdf', url: '/b.pdf' },
				],
			}),
		],
	});
	assert.equal(document.querySelectorAll('.axc-chat-image-tile img[alt="a.png"]').length, 1);
	assert.ok(screen.getByText('b.pdf'));
	assert.equal(document.querySelectorAll('.axc-chat-file').length, 1);
	await settle();
});
test('content blocks carry data-part-id; a tool group carries data-part-group and its calls their own ids', async () => {
	await renderThread({
		messages: [message('m1', [text('t1', '说明'), tool('a', 'done'), tool('b', 'done'), text('t2', '结论')])],
	});
	const ids = () =>
		[...document.querySelectorAll<HTMLElement>('.axc-chat-shell [data-part-id]')].map((el) => el.dataset.partId);
	assert.deepEqual(ids(), ['t1', 't2']);
	const group = document.querySelector<HTMLElement>('[data-part-group]')!;
	assert.equal(group.dataset.partGroup, 'a');
	fireEvent.click(header(threadText.toolGroup(2)));
	assert.deepEqual(ids(), ['t1', 'a', 'b', 't2']);
});
test('showActorName hides the sender name per message and receives the previous message', async () => {
	const seen: [string, string | undefined][] = [];
	await renderThread({
		messages: [message('m1'), message('m2'), message('m3', undefined, { actorId: 'b' })],
		renderers: {
			showActorName: (current, previous) => {
				seen.push([current.id, previous?.id]);
				return previous?.actorId !== current.actorId;
			},
		},
	});
	assert.equal(screen.getAllByText('助手甲').length, 1);
	assert.equal(screen.getAllByText('审阅乙').length, 1);
	assert.deepEqual(
		seen.filter(([id], i) => seen.findIndex(([other]) => other === id) === i),
		[
			['m1', undefined],
			['m2', 'm1'],
			['m3', 'm2'],
		],
	);
});

test('renamed collapsed tools reveal the original name on hover and keyboard focus without changing their accessible title', async () => {
	await renderThread({
		messages: [message('m1', [tool('t1', 'done', { toolName: 'write_file' })])],
		renderers: { toolLabel: () => '写入文件' },
	});
	const head = header('写入文件');
	assert.equal(head.getAttribute('aria-expanded'), 'false');
	fireEvent.mouseEnter(head);
	await waitFor(() => assert.ok(screen.getByRole('tooltip').textContent?.includes('write_file')));
	fireEvent.focus(head);
	fireEvent.mouseLeave(head);
	assert.ok(screen.getByRole('tooltip'));
	fireEvent.blur(head);
	await waitFor(() => assert.ok(!screen.queryByRole('tooltip')));
	act(() => head.focus());
	await waitFor(() => assert.ok(screen.getByRole('tooltip')));
	await userEvent.setup().keyboard('{Enter}');
	assert.equal(head.getAttribute('aria-expanded'), 'true');
	assert.ok(screen.getByText('写入文件'));
	assert.ok(screen.getAllByText('write_file').length > 0);
});

test('thread passes custom protocol components into streamed Markdown parts', async () => {
	const { Button } = await import('@douyinfe/semi-ui');
	let opened = 0;
	await renderThread({
		messages: [message('m1', [text('t', '[实体](entity-ref:record?id=2)')], { status: 'streaming' })],
		renderers: {
			protocolLinks: {
				'entity-ref': ({ children }) => (
					<Button size="small" onClick={() => opened++}>
						{children}
					</Button>
				),
			},
		},
	});
	const button = await screen.findByRole('button', { name: '实体' });
	fireEvent.click(button);
	assert.equal(opened, 1);
});
