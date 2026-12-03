import { useRef, useState } from 'react';
import { Button, Card, Input, InputGroup, Space, Tag, TextArea, Typography } from '@douyinfe/semi-ui';
import type { ChatPrompt } from '../core/index.js';
import { threadText } from '../core/locales/thread.js';
import { useImeSafeEnter } from '../internal/ime.js';
import { useThread, type ChatRespondAnswer } from './context.js';
import { JsonBlock } from './json.js';
import { report } from './report.js';
/**
 * Card for an approval or a question. Controls show only while the prompt is pending and the host handles
 * `onRespond`. While the callback runs its button loads and the rest wait; a failure shows an error toast and
 * leaves the card actionable.
 */
export function PromptCard(props: { prompt: ChatPrompt }) {
	const { prompt } = props;
	const thread = useThread();
	const [busy, setBusy] = useState<string>();
	const running = useRef(false);
	const [reason, setReason] = useState('');
	const [free, setFree] = useState('');
	const language = typeof thread.languages === 'function' ? thread.languages('json') : thread.languages?.json;
	const active = prompt.status === 'pending' && thread.onRespond !== undefined;
	async function respond(id: string, answer: ChatRespondAnswer) {
		if (running.current) return;
		running.current = true;
		setBusy(id);
		try {
			await thread.onRespond!(prompt.id, answer);
		} catch (error) {
			report(error);
		} finally {
			running.current = false;
			setBusy(undefined);
		}
	}
	const sendFree = () => {
		if (free.trim() !== '') void respond('free', { answer: free });
	};
	const ime = useImeSafeEnter<HTMLInputElement>(sendFree);
	const approve = (approved: boolean) =>
		respond(approved ? 'approve' : 'reject', reason.trim() === '' ? { approved } : { approved, reason });
	return (
		<Card
			className={'axc-chat-prompt axc-chat-prompt-' + prompt.type}
			headerLine={false}
			headerStyle={{ padding: '12px 16px 0' }}
			bodyStyle={{ padding: '12px 16px 16px' }}
			title={prompt.type === 'approval' ? prompt.title : prompt.question}
			headerExtraContent={
				<Space spacing={4}>
					{prompt.type === 'approval' && prompt.risk !== undefined && (
						<Tag size="small" color="orange" type="light">
							{prompt.risk}
						</Tag>
					)}
					{prompt.status !== 'pending' && (
						<Tag size="small" color="grey" type="light">
							{prompt.status === 'answered' ? threadText.answered : threadText.expired}
						</Tag>
					)}
				</Space>
			}
		>
			<div className="axc-chat-prompt-body">
				{prompt.type === 'approval' && (
					<>
						<Typography.Text type="tertiary">
							{threadText.tool}
							<Typography.Text code>{prompt.toolName}</Typography.Text>
						</Typography.Text>
						{prompt.args !== undefined && <JsonBlock value={prompt.args} label={threadText.args} language={language} />}
						{thread.renderPromptDetail?.(prompt)}
						{active && prompt.allowReason && (
							<TextArea
								autosize={{ minRows: 1, maxRows: 4 }}
								value={reason}
								placeholder={threadText.reasonPlaceholder}
								disabled={busy !== undefined}
								onChange={setReason}
							/>
						)}
						{active && (
							<Space spacing={8} className="axc-chat-prompt-actions">
								<Button
									size="small"
									theme="solid"
									type="primary"
									loading={busy === 'approve'}
									disabled={busy !== undefined && busy !== 'approve'}
									onClick={() => void approve(true)}
								>
									{threadText.approve}
								</Button>
								<Button
									size="small"
									theme="light"
									type="danger"
									loading={busy === 'reject'}
									disabled={busy !== undefined && busy !== 'reject'}
									onClick={() => void approve(false)}
								>
									{threadText.reject}
								</Button>
							</Space>
						)}
					</>
				)}
				{prompt.type === 'question' && active && (
					<>
						<Space wrap spacing={8} className="axc-chat-prompt-actions">
							{prompt.options.map((option) => (
								<Button
									key={option}
									size="small"
									loading={busy === 'option:' + option}
									disabled={busy !== undefined && busy !== 'option:' + option}
									onClick={() => void respond('option:' + option, { answer: option })}
								>
									{option}
								</Button>
							))}
						</Space>
						{prompt.allowFreeText && (
							<InputGroup className="axc-chat-prompt-free">
								<Input
									className="axc-chat-prompt-free-input"
									size="small"
									value={free}
									placeholder={threadText.answerPlaceholder}
									disabled={busy !== undefined}
									onChange={setFree}
									{...ime}
								/>
								<Button
									size="small"
									theme="solid"
									type="primary"
									loading={busy === 'free'}
									disabled={free.trim() === '' || busy !== undefined}
									onClick={sendFree}
								>
									{threadText.answerSend}
								</Button>
							</InputGroup>
						)}
					</>
				)}
			</div>
		</Card>
	);
}
