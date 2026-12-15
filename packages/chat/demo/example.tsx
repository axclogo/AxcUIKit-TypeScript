import { useEffect, useRef, useState } from 'react';
import { Button, RadioGroup, Radio, Select, Space, Tag, Typography } from '@douyinfe/semi-ui';
import { IconRefresh, IconShareStroked } from '@douyinfe/semi-icons';
import { javascript } from '@codemirror/lang-javascript';
import { json } from '@codemirror/lang-json';
import { DiffViewer } from '@axclogo/uikit/diff';
import { notify } from '@axclogo/uikit/feedback';
import {
	ChatThread,
	applyChatEvent,
	type ChatActor,
	type ChatComposerHandle,
	type ChatAttachment,
	type ChatEvent,
	type ChatMessage,
	type ChatPart,
	type ChatPrompt,
	type ChatQueueItem,
	type ChatRespondAnswer,
	type ChatSendPayload,
} from '../src/index.js';
import '../src/styles.css';
import '@axclogo/uikit/list/styles.css';
import '@axclogo/uikit/feedback/styles.css';
import '@axclogo/uikit/drawer/styles.css';
const actors: ChatActor[] = [
	{ id: 'me', name: '我', color: 'var(--semi-color-primary)' },
	{ id: 'planner', name: '规划助手', color: 'var(--semi-color-success)' },
	{ id: 'reviewer', name: '审阅助手', color: 'var(--semi-color-warning)' },
];
const wait = (ms: number, signal: AbortSignal) =>
	new Promise<void>((resolve, reject) => {
		const timer = setTimeout(resolve, ms);
		signal.addEventListener('abort', () => {
			clearTimeout(timer);
			reject(new DOMException('aborted', 'AbortError'));
		});
	});
const now = () => new Date().toISOString();
const userMessage = (id: string, text: string, attachments?: ChatAttachment[]): ChatMessage => ({
	id,
	role: 'user',
	actorId: 'me',
	createdAt: now(),
	status: 'done',
	parts: [{ id: id + '-t', type: 'text', text }],
	attachments,
	actions: { copy: true, edit: true },
});
const assistantActions = { copy: true, regenerate: true, fork: true, feedback: true } as const;
const answer = `下面是整理好的方案。

先看目录结构，再执行迁移脚本：

\`\`\`ts
export async function migrate(files: string[]) {
	for (const file of files) await run(file);
}
\`\`\`

| 阶段 | 耗时 | 风险 |
| --- | --- | --- |
| 扫描 | 2s | 低 |
| 迁移 | 18s | 中 |
| 校验 | 5s | 低 |

整体流程如下：

\`\`\`mermaid
flowchart LR
  A[扫描] --> B[迁移] --> C[校验]
\`\`\`
`;
const diff = {
	before: 'const retries = 1;\nconst timeout = 3000;\nexport { retries, timeout };\n',
	after: 'const retries = 3;\nconst timeout = 10000;\nconst backoff = true;\nexport { retries, timeout, backoff };\n',
};
type ThreadState = { messages: ChatMessage[]; prompts: ChatPrompt[]; queue: ChatQueueItem[]; running: boolean };
const seed: Record<string, ThreadState> = {
	a: {
		running: false,
		prompts: [],
		queue: [
			{ id: 'q1', text: '跑完后顺便更新一下文档', mode: 'queue', status: 'pending' },
			{ id: 'q2', text: '把测试也补上', mode: 'queue', status: 'failed', error: '上一次入队失败' },
			{ id: 'q3', text: '先别动数据库', mode: 'insert', status: 'accepted' },
			{
				id: 'q4',
				text: '生成迁移报告',
				mode: 'queue',
				status: 'aborted',
				statusLabel: '已中止',
				capabilities: { retry: true, edit: false },
			},
			{ id: 'q5', text: '正在执行的安全检查', mode: 'queue', status: 'running' },
		],
		messages: [
			{
				id: 'sys',
				role: 'system',
				actorId: 'planner',
				createdAt: now(),
				status: 'done',
				parts: [{ id: 'sys-t', type: 'text', text: '会话从昨天的记录继续' }],
			},
			userMessage('hello', '帮我把配置迁移到新版本，并检查风险。'),
		],
	},
	b: {
		running: false,
		prompts: [],
		queue: [],
		messages: [
			userMessage('b1', '这是另一个对话，草稿和滚动位置各自独立。'),
			{
				id: 'b2',
				role: 'assistant',
				actorId: 'reviewer',
				createdAt: now(),
				status: 'done',
				parts: [{ id: 'b2-t', type: 'text', text: '切回对话 A 时会回到原来的位置。' }],
				usage: { inputTokens: 420, outputTokens: 65 },
				actions: assistantActions,
			},
		],
	},
	big: {
		running: false,
		prompts: [],
		queue: [],
		messages: Array.from({ length: 2000 }, (_, i): ChatMessage => {
			const mine = i % 2 === 0;
			return {
				id: 'big-' + i,
				role: mine ? 'user' : 'assistant',
				actorId: mine ? 'me' : 'planner',
				createdAt: now(),
				status: 'done',
				parts: [
					{
						id: 'big-' + i + '-t',
						type: 'text',
						text: `第 ${i + 1} 条消息${i % 7 === 0 ? '\n\n- 要点一\n- 要点二' : ''}`,
					},
				],
			};
		}),
	},
};
/** Fence and JSON highlighting the demo host supplies; ChatThread stays free of language packages. */
const languages = { ts: javascript({ typescript: true }), json: json() };
const report = [
	'# 迁移报告',
	'',
	'共检查 **12** 个模块，其中 11 个可自动迁移。',
	'',
	'| 模块 | 结果 | 说明 |',
	'| --- | --- | --- |',
	'| billing | 通过 | 兼容新版本配置 |',
	'| auth | 需处理 | 令牌字段改名 |',
	'',
	'## 建议',
	'',
	'- [x] 先迁移无依赖模块',
	'- [ ] 手动更新 `auth.tokenKey`',
	'',
	'```json',
	'{ "auth": { "tokenKey": "access_token" } }',
	'```',
].join('\n');
/** Simulates fetching the report text for the preview drawer. */
const loadReport = () => new Promise<string>((resolve) => setTimeout(() => resolve(report), 300));
/** A realistic agent conversation: streaming, tools, prompts, queue, upload and every message action. */
export function ChatExample() {
	const [threadId, setThreadId] = useState('a');
	const composer = useRef<ChatComposerHandle>(null);
	const [model, setModel] = useState('fast');
	const [threads, setThreads] = useState(seed);
	const aborts = useRef(new Map<string, AbortController>());
	const respondedOnce = useRef(false);
	const state = threads[threadId];
	const patch = (id: string, change: (current: ThreadState) => Partial<ThreadState>) =>
		setThreads((all) => ({ ...all, [id]: { ...all[id], ...change(all[id]) } }));
	const emit = (id: string, event: ChatEvent) =>
		patch(id, (current) => ({ messages: applyChatEvent(current.messages, event) }));
	async function stream(
		id: string,
		messageId: string,
		partId: string,
		text: string,
		signal: AbortSignal,
		field: 'text' | 'argsPreview' = 'text',
	) {
		for (let i = 0; i < text.length; i += 6) {
			emit(id, { type: 'part.delta', messageId, partId, field, text: text.slice(i, i + 6) });
			await wait(25, signal);
		}
	}
	/** Plays one scripted agent turn for a thread. */
	async function play(id: string, signal: AbortSignal) {
		const m = 'a-' + Date.now();
		const part = (p: ChatPart) => emit(id, { type: 'part.upsert', messageId: m, part: p });
		emit(id, {
			type: 'message.upsert',
			message: {
				id: m,
				role: 'assistant',
				actorId: 'planner',
				createdAt: now(),
				status: 'streaming',
				parts: [{ id: 'r', type: 'reasoning', text: '', status: 'running' }],
				actions: assistantActions,
			},
		});
		await stream(id, m, 'r', '需要先读取配置文件，再并行检查三个模块的兼容性。', signal);
		part({ id: 'r', type: 'reasoning', text: '需要先读取配置文件，再并行检查三个模块的兼容性。', status: 'done' });
		part({ id: 't', type: 'text', text: '' });
		await stream(id, m, 't', answer, signal);
		const calls = ['read_config', 'check_auth', 'check_billing'];
		for (const name of calls)
			part({ id: name, type: 'tool', toolCallId: name, toolName: name, status: 'running', argsPreview: '' });
		for (const name of calls) await stream(id, m, name, `{"module":"${name}"}`, signal, 'argsPreview');
		await wait(600, signal);
		part({
			id: 'read_config',
			type: 'tool',
			toolCallId: 'read_config',
			toolName: 'read_config',
			status: 'done',
			args: { path: 'config/app.json' },
			summary: '读取到 **12** 项配置。',
			output: { keys: 12, version: 1 },
			durationMs: 420,
		});
		part({
			id: 'check_auth',
			type: 'tool',
			toolCallId: 'check_auth',
			toolName: 'check_auth',
			status: 'failed',
			args: { module: 'auth' },
			error: '认证模块缺少迁移脚本',
			durationMs: 1800,
		});
		await wait(500, signal);
		part({
			id: 'check_billing',
			type: 'tool',
			toolCallId: 'check_billing',
			toolName: 'check_billing',
			status: 'done',
			args: { module: 'billing' },
			output: { compatible: true },
			durationMs: 2300,
		});
		part({
			id: 'file',
			type: 'artifact',
			artifact: {
				id: 'report',
				title: '迁移报告.md',
				kind: 'markdown',
				size: 4096,
				viewUrl: '#report',
				downloadUrl: '#report-download',
			},
			summary: '包含逐项差异与建议',
		});
		part({ id: 'note', type: 'notice', tone: 'warning', text: '认证模块需要手动处理，其余项目已完成检查。' });
		patch(id, (current) => ({
			prompts: [
				...current.prompts,
				{
					id: 'approve-1',
					type: 'approval',
					createdAt: new Date().toISOString(),
					expiresAt: new Date(Date.now() + 120_000).toISOString(),
					title: '写入新的重试配置？',
					toolName: 'write_file',
					args: { path: 'config/retry.ts', mode: 'overwrite' },
					risk: '中风险',
					approveOptions: [
						{ id: 'once', label: '仅本次' },
						{ id: 'agent', label: '本 Agent' },
						{ id: 'session', label: '本会话' },
					],
					allowReason: true,
					status: 'pending',
				},
				{
					id: 'ask-1',
					type: 'question',
					createdAt: new Date().toISOString(),
					expiresAt: new Date(Date.now() + 45_000).toISOString(),
					question: '迁移后在哪个环境验证？',
					options: ['测试环境', '预发布环境'],
					allowFreeText: true,
					status: 'pending',
				},
			],
		}));
		part({ id: 'err', type: 'error', message: '连接中断，剩余步骤未执行', retryable: true });
		emit(id, { type: 'message.finish', messageId: m, status: 'failed' });
		// A second assistant actor replies once the first one has finished.
		emit(id, {
			type: 'message.upsert',
			message: {
				id: m + '-review',
				role: 'assistant',
				actorId: 'reviewer',
				createdAt: now(),
				status: 'done',
				parts: [{ id: 'rt', type: 'text', text: '审阅：结构清晰，认证模块的迁移脚本需要补充后再合并。' }],
				usage: { inputTokens: 1234, outputTokens: 340, cachedTokens: 800 },
				actions: assistantActions,
			},
		});
	}
	async function run(id: string, script: (signal: AbortSignal) => Promise<void>) {
		const controller = new AbortController();
		aborts.current.set(id, controller);
		patch(id, () => ({ running: true }));
		try {
			await script(controller.signal);
		} catch (error) {
			if (!(error instanceof DOMException)) throw error;
			patch(id, (current) => ({
				messages: current.messages.map((message) =>
					message.status === 'streaming' ? { ...message, status: 'aborted' as const } : message,
				),
			}));
		} finally {
			aborts.current.delete(id);
			patch(id, () => ({ running: false }));
		}
	}
	async function send(payload: ChatSendPayload) {
		await wait(300, new AbortController().signal);
		if (payload.text.includes('失败')) throw new Error('服务暂时不可用，请稍后重试');
		const id = threadId;
		if (state.running) {
			patch(id, (current) => ({
				queue: [
					...current.queue,
					{
						id: payload.requestId,
						text: payload.text,
						mode: 'queue',
						status: 'pending',
						attachments: payload.attachments.length > 0 ? payload.attachments : undefined,
					},
				],
			}));
			return;
		}
		patch(id, (current) => ({
			messages: [...current.messages, userMessage(payload.requestId, payload.text, payload.attachments)],
		}));
		void run(id, (signal) => play(id, signal));
	}
	async function upload(file: File, signal: AbortSignal): Promise<ChatAttachment> {
		await wait(700, signal);
		if (file.name.includes('bad')) throw new Error('文件类型不受支持');
		return {
			id: crypto.randomUUID(),
			name: file.name,
			contentType: file.type,
			url: URL.createObjectURL(file),
			size: file.size,
		};
	}
	function respond(promptId: string, response: ChatRespondAnswer) {
		return new Promise<void>((resolve, reject) =>
			setTimeout(() => {
				if (
					promptId === 'ask-1' &&
					'answer' in response &&
					response.answer === '预发布环境' &&
					!respondedOnce.current
				) {
					respondedOnce.current = true;
					reject(new Error('提交失败，请再试一次'));
					return;
				}
				patch(threadId, (current) => ({
					prompts: current.prompts.map((prompt) =>
						prompt.id === promptId ? { ...prompt, status: 'answered' as const } : prompt,
					),
				}));
				notify.success('已提交');
				resolve();
			}, 700),
		);
	}
	const queueEdit = (id: string, change: (item: ChatQueueItem) => ChatQueueItem) =>
		patch(threadId, (current) => ({ queue: current.queue.map((item) => (item.id === id ? change(item) : item)) }));
	// Plays the scripted agent reply to the opening request once, so the page shows every part type on arrival.
	const started = useRef(false);
	useEffect(() => {
		if (started.current) return;
		started.current = true;
		void run('a', (signal) => play('a', signal));
	});
	return (
		<Space vertical align="start" spacing={12} style={{ width: '100%' }}>
			<Space wrap>
				<RadioGroup type="button" value={threadId} onChange={(event) => setThreadId(event.target.value as string)}>
					<Radio value="a">对话 A</Radio>
					<Radio value="b">对话 B</Radio>
					<Radio value="big">2,000 条消息</Radio>
				</RadioGroup>
				<Button onClick={() => patch(threadId, () => ({ prompts: [] }))}>清空确认卡片</Button>
				<Typography.Text type="tertiary">
					发送包含“失败”的消息可看到发送失败；文件名含 bad 的附件上传失败。
				</Typography.Text>
			</Space>
			<div style={{ width: '100%', height: 960 }}>
				<ChatThread
					threadId={threadId}
					messages={state.messages}
					actors={actors}
					prompts={state.prompts}
					slots={{
						composerTools: (
							<Space spacing={8}>
								<span id="chat-demo-model" hidden>
									模型
								</span>
								<Select
									size="small"
									value={model}
									onChange={(value) => setModel(String(value))}
									aria-labelledby="chat-demo-model"
									optionList={[
										{ value: 'fast', label: '快速模型' },
										{ value: 'deep', label: '深度推理' },
									]}
								/>
								<Button
									size="small"
									theme="borderless"
									onClick={() => {
										composer.current?.setText('把迁移结果整理成一份周报');
										composer.current?.focus();
									}}
								>
									填入示例问题
								</Button>
							</Space>
						),
						header: (
							<div
								style={{
									display: 'flex',
									flexWrap: 'wrap',
									alignItems: 'center',
									justifyContent: 'space-between',
									gap: 12,
								}}
							>
								<Space spacing={8}>
									<Typography.Title heading={5} style={{ margin: 0 }}>
										{threadId === 'big' ? '2,000 条消息的虚拟列表' : '迁移配置到新版本'}
									</Typography.Title>
									<Tag size="small" type="light" color="blue">
										{state.running ? '运行中' : '空闲'}
									</Tag>
								</Space>
								<Space spacing={8}>
									<Button size="small" icon={<IconRefresh aria-hidden />} onClick={() => notify.info('已刷新')}>
										刷新
									</Button>
									<Button
										size="small"
										icon={<IconShareStroked aria-hidden />}
										onClick={() => notify.info('已复制分享链接')}
									>
										分享
									</Button>
								</Space>
							</div>
						),
					}}
					composer={{
						running: state.running,
						handleRef: composer,
						sendModes: ['send', 'queue'],
						defaultSendMode: 'send',
						accept: 'image/*,.pdf,.txt',
						onSend: send,
						onStop: () => aborts.current.get(threadId)?.abort(),
						upload,
					}}
					renderers={{
						languages,
						loadArtifact: loadReport,
						toolLabel: (name) =>
							({ read_config: '读取配置', check_auth: '检查认证', check_billing: '检查计费' })[name] ?? name,
						renderPromptDetail: (prompt) =>
							prompt.id === 'approve-1' ? (
								<DiffViewer before={diff.before} after={diff.after} view="unified" stats={{ added: 3, removed: 2 }} />
							) : undefined,
					}}
					actions={{
						onRespond: respond,
						onRetry: () => {
							notify.info('已重试');
						},
						onRegenerate: () => {
							notify.info('正在重新生成');
						},
						onPreviewEdit: (message) => {
							const later =
								state.messages.length - state.messages.findIndex((candidate) => candidate.id === message.id) - 1;
							return `将丢弃该消息之后的 ${later} 条消息，并基于新内容重新生成。`;
						},
						onEdit: (message, text) => {
							patch(threadId, (current) => ({
								messages: [
									...current.messages.slice(
										0,
										current.messages.findIndex((candidate) => candidate.id === message.id),
									),
									userMessage(message.id, text),
								],
							}));
							notify.success('已重新发送');
						},
						onFork: () => notify.success('已创建分支'),
						onFeedback: (_, value) => notify.success(value === 'good' ? '感谢反馈' : '已记录问题'),
					}}
					queue={{
						items: state.queue,
						actions: {
							reorder: (ids) =>
								patch(threadId, (current) => {
									const first = current.queue.findIndex((item) => ids.includes(item.id));
									const rest = current.queue.filter((item) => !ids.includes(item.id));
									const moved = ids.map((id) => current.queue.find((item) => item.id === id)!);
									return { queue: [...rest.slice(0, first), ...moved, ...rest.slice(first)] };
								}),
							edit: (id, text) => queueEdit(id, (item) => ({ ...item, text })),
							remove: (id) => patch(threadId, (current) => ({ queue: current.queue.filter((item) => item.id !== id) })),
							retry: (id) => queueEdit(id, (item) => ({ ...item, status: 'pending', error: undefined })),
							steer: (id) => queueEdit(id, (item) => ({ ...item, mode: 'insert' })),
						},
					}}
				/>
			</div>
		</Space>
	);
}
