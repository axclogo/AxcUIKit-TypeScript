import { useEffect, useId, useState } from 'react';
import { Button, Card, Input, InputGroup, Space, Tag, TextArea, Typography } from '@douyinfe/semi-ui';
import { IconClock, IconHelpCircle } from '@douyinfe/semi-icons';
import type { ChatPrompt } from '../core/index.js';
import { useAsyncAction, useImeSafeEnter } from '@axclogo/uikit/feedback';
import { threadText } from '../core/locales/thread.js';
import { useThread, type ChatRespondAnswer } from './context.js';
import { JsonBlock } from './json.js';
/** Milliseconds left until `expiresAt` and the share of the window left, ticking every second until it ends. */
function useCountdown(createdAt: string | undefined, expiresAt: string | undefined, active: boolean) {
	const [mounted] = useState(Date.now);
	const [now, setNow] = useState(Date.now);
	const end = expiresAt === undefined ? undefined : Date.parse(expiresAt);
	const running = active && end !== undefined && now < end;
	useEffect(() => {
		if (!running) return;
		const timer = setInterval(() => setNow(Date.now()), 1000);
		return () => clearInterval(timer);
	}, [running]);
	if (end === undefined) return undefined;
	const start = createdAt === undefined ? mounted : Date.parse(createdAt);
	const left = Math.max(0, end - now);
	return { seconds: Math.ceil(left / 1000), percent: end > start ? Math.min(100, (left / (end - start)) * 100) : 0 };
}
/** Outline tone by the share of time left: primary, then warning under 30% and danger under 10%. */
const countdownTone = (percent: number) => (percent < 10 ? 'danger' : percent < 30 ? 'warning' : 'primary');
/**
 * Highlighted outline over the card border. The rectangle path starts at the top-left corner and runs
 * clockwise, so drawing only its first `percent` makes the highlight recede counterclockwise from that corner.
 * With a countdown the outline is the progress bar; without one it stays whole.
 */
function PromptOutline(props: { countdown?: { seconds: number; percent: number } }) {
	const { countdown } = props;
	const percent = countdown?.percent ?? 100;
	return (
		<svg
			className="axc-chat-prompt-outline"
			data-tone={countdownTone(percent)}
			{...(countdown
				? {
						role: 'progressbar',
						'aria-label': threadText.countdown,
						'aria-valuemin': 0,
						'aria-valuemax': 100,
						'aria-valuenow': percent,
						'aria-valuetext': threadText.remaining(countdown.seconds),
					}
				: { 'aria-hidden': true })}
		>
			<rect width="100%" height="100%" pathLength={100} style={{ strokeDashoffset: 100 - percent }} />
		</svg>
	);
}
/**
 * Card for an approval or a question. A pending card has a highlighted outline so it stands out from the
 * messages. With `expiresAt` that outline is the countdown: it recedes counterclockwise from the top-left
 * corner and the header counts the seconds down; at zero the outline is gone, the card stops taking answers
 * and shows the expired tag until the host updates the status. Controls show only while the prompt is pending
 * and the host handles `onRespond`. While the callback runs its button loads and the rest wait; a failure
 * shows an error toast and leaves the card actionable.
 */
export function PromptCard(props: { prompt: ChatPrompt }) {
	const { prompt } = props;
	const thread = useThread();
	const titleId = useId();
	const [clicked, setClicked] = useState<string>();
	const action = useAsyncAction();
	// The control that started the pending answer; the others wait.
	const busy = action.busy ? clicked : undefined;
	const [reason, setReason] = useState('');
	const [free, setFree] = useState('');
	const language = typeof thread.languages === 'function' ? thread.languages('json') : thread.languages?.json;
	const countdown = useCountdown(prompt.createdAt, prompt.expiresAt, prompt.status === 'pending');
	const timedOut = countdown?.seconds === 0;
	const pending = prompt.status === 'pending' && !timedOut;
	const active = pending && thread.onRespond !== undefined;
	function respond(id: string, answer: ChatRespondAnswer) {
		setClicked(id);
		return action.run(() => thread.onRespond!(prompt.id, answer));
	}
	const sendFree = () => {
		if (free.trim() !== '') void respond('free', { answer: free });
	};
	const ime = useImeSafeEnter<HTMLInputElement>(sendFree);
	const withReason = <A extends ChatRespondAnswer>(answer: A): A =>
		reason.trim() === '' ? answer : { ...answer, reason };
	const approve = (option?: string) =>
		respond(
			option === undefined ? 'approve' : 'approve:' + option,
			withReason(option === undefined ? { approved: true } : { approved: true, option }),
		);
	const reject = () => respond('reject', withReason({ approved: false }));
	const approveButton = (key: string, label: string, solid: boolean, option?: string) => (
		<Button
			key={key}
			size="small"
			theme={solid ? 'solid' : 'light'}
			type="primary"
			loading={busy === key}
			disabled={busy !== undefined && busy !== key}
			onClick={() => void approve(option)}
		>
			{label}
		</Button>
	);
	return (
		// A region named by its title, so assistive technology can find requests that wait for the user.
		<section className="axc-chat-prompt-region" aria-labelledby={titleId} data-prompt-id={prompt.id}>
			<Card
				className={'axc-chat-prompt axc-chat-prompt-' + prompt.type + (pending ? ' is-pending' : '')}
				headerLine={false}
				headerStyle={{ padding: '12px 16px 0' }}
				bodyStyle={{ padding: '12px 16px 16px' }}
				title={
					<span className="axc-chat-prompt-title">
						{pending && (
							<IconHelpCircle aria-hidden className="axc-chat-prompt-icon" aria-label={threadText.needsYou} />
						)}
						<Typography.Text strong id={titleId}>
							{prompt.type === 'question' ? prompt.question : prompt.title}
						</Typography.Text>
					</span>
				}
				headerExtraContent={
					<Space spacing={4}>
						{pending && countdown && (
							<Tag
								size="small"
								type="light"
								color={countdown.percent < 10 ? 'red' : countdown.percent < 30 ? 'orange' : 'blue'}
								prefixIcon={<IconClock aria-hidden />}
								className="axc-chat-prompt-seconds"
							>
								{threadText.remaining(countdown.seconds)}
							</Tag>
						)}
						{prompt.type === 'approval' && prompt.risk !== undefined && (
							<Tag size="small" color="orange" type="light">
								{prompt.risk}
							</Tag>
						)}
						{!pending && (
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
							{prompt.args !== undefined && (
								<JsonBlock value={prompt.args} label={threadText.args} language={language} />
							)}
							{thread.renderPromptDetail?.(prompt)}
							{active && prompt.allowReason && (
								<TextArea
									autosize={{ minRows: 1, maxRows: 4 }}
									aria-label={threadText.reason}
									value={reason}
									placeholder={threadText.reasonPlaceholder}
									disabled={busy !== undefined}
									onChange={setReason}
								/>
							)}
							{active && (
								<Space spacing={8} className="axc-chat-prompt-actions">
									{prompt.approveOptions === undefined
										? approveButton('approve', threadText.approve, true)
										: prompt.approveOptions.map((option, index) =>
												approveButton('approve:' + option.id, option.label, index === 0, option.id),
											)}
									<Button
										size="small"
										theme="light"
										type="danger"
										loading={busy === 'reject'}
										disabled={busy !== undefined && busy !== 'reject'}
										onClick={() => void reject()}
									>
										{threadText.reject}
									</Button>
								</Space>
							)}
						</>
					)}
					{prompt.type === 'choice' && active && (
						<Space wrap spacing={8} className="axc-chat-prompt-actions">
							{prompt.options.map((option) => (
								<Button
									key={option.id}
									size="small"
									loading={busy === 'choice:' + option.id}
									disabled={busy !== undefined && busy !== 'choice:' + option.id}
									onClick={() => void respond('choice:' + option.id, { choice: option.id })}
								>
									{option.label}
								</Button>
							))}
						</Space>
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
										aria-label={threadText.answer}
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
			{/* A sibling of the card: Card clips its content inside the border, and the outline paints over it. */}
			{pending && <PromptOutline countdown={countdown} />}
		</section>
	);
}
