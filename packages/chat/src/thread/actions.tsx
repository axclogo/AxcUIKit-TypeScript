import { useState, type ReactNode } from 'react';
import { Button, Tooltip } from '@douyinfe/semi-ui';
import { IconBranch, IconEdit, IconRefresh, IconThumbUpStroked } from '@douyinfe/semi-icons';
import { CopyButton } from '@axclogo/uikit/feedback';
import type { ChatMessage } from '../core/index.js';
import { threadText } from '../core/locales/thread.js';
import { useThread } from './context.js';
import { report } from './report.js';
/** The text parts of a message joined by blank lines. */
export function messageText(message: ChatMessage): string {
	return message.parts.flatMap((part) => (part.type === 'text' ? [part.text] : [])).join('\n\n');
}
function ActionButton(props: { icon: ReactNode; label: string; onClick: () => unknown }) {
	const [busy, setBusy] = useState(false);
	async function click() {
		setBusy(true);
		try {
			await props.onClick();
		} catch (error) {
			report(error);
		} finally {
			setBusy(false);
		}
	}
	return (
		<Tooltip content={props.label}>
			<Button
				size="small"
				theme="borderless"
				type="tertiary"
				icon={props.icon}
				loading={busy}
				aria-label={props.label}
				onClick={() => void click()}
			/>
		</Tooltip>
	);
}
/**
 * Actions of one message. A button shows when `message.actions` enables it and the host provides its callback.
 * Copy needs only the flag (it writes the clipboard unless `onCopy` is given) and is hidden while the message
 * is still being written. Retry shows for messages in the `error` status only.
 */
export function MessageActions(props: { message: ChatMessage }) {
	const { message } = props;
	const thread = useThread();
	const flags = message.actions;
	if (!flags) return null;
	const writing = message.status === 'streaming' || message.status === 'pending';
	const buttons = [
		flags.copy && !writing && (
			<CopyButton
				key="copy"
				text={messageText(message)}
				onCopy={thread.onCopy && ((text) => thread.onCopy!(message, text))}
				label={threadText.copy}
			/>
		),
		flags.retry && thread.onRetry && message.status === 'error' && (
			<ActionButton
				key="retry"
				icon={<IconRefresh />}
				label={threadText.retry}
				onClick={() => thread.onRetry!(message)}
			/>
		),
		flags.regenerate && thread.onRegenerate && (
			<ActionButton
				key="regenerate"
				icon={<IconRefresh />}
				label={threadText.regenerate}
				onClick={() => thread.onRegenerate!(message)}
			/>
		),
		flags.edit && thread.beginEdit && (
			<ActionButton key="edit" icon={<IconEdit />} label={threadText.edit} onClick={() => thread.beginEdit!(message)} />
		),
		flags.fork && thread.onFork && (
			<ActionButton key="fork" icon={<IconBranch />} label={threadText.fork} onClick={() => thread.onFork!(message)} />
		),
		flags.feedback && thread.onFeedback && (
			<ActionButton
				key="good"
				icon={<IconThumbUpStroked />}
				label={threadText.good}
				onClick={() => thread.onFeedback!(message, 'good')}
			/>
		),
		flags.feedback && thread.onFeedback && (
			<ActionButton
				key="bad"
				icon={<IconThumbUpStroked rotate={180} />}
				label={threadText.bad}
				onClick={() => thread.onFeedback!(message, 'bad')}
			/>
		),
	].filter(Boolean);
	return buttons.length > 0 ? <div className="axc-chat-actions">{buttons}</div> : null;
}
