import { useRef } from 'react';
import { Avatar, Button, Image, Space, Tag, TextArea, Typography } from '@douyinfe/semi-ui';
import { IconFile } from '@douyinfe/semi-icons';
import { formatUsage, safeHref, type ChatAttachment, type ChatMessage, type ChatPart } from '../core/index.js';
import { threadText } from '../core/locales/thread.js';
import { formatSize } from '../internal/attachments.js';
import { MessageActions } from './actions.js';
import { useThread } from './context.js';
import { groupParts } from './group.js';
import { MarkdownText } from './markdown-text.js';
import { ArtifactCard, CustomPart, InlineError, NoticeBar, ReasoningPart, ToolGroup, ToolPart } from './parts.js';
function Part(props: { part: ChatPart; message: ChatMessage; last: boolean }) {
	const { part, message } = props;
	const { onRetry } = useThread();
	switch (part.type) {
		case 'text':
			return <MarkdownText text={part.text} streaming={message.status === 'streaming' && props.last} />;
		case 'reasoning':
			return <ReasoningPart part={part} messageId={message.id} />;
		case 'tool':
			return <ToolPart part={part} messageId={message.id} />;
		case 'artifact':
			return <ArtifactCard artifact={part.artifact} summary={part.summary} />;
		case 'notice':
			return <NoticeBar part={part} />;
		case 'error':
			return (
				<InlineError message={part.message} retry={part.retryable && onRetry ? () => onRetry(message) : undefined} />
			);
		case 'custom':
			return <CustomPart part={part} message={message} />;
	}
}
const pad = (value: number) => String(value).padStart(2, '0');
/** Local `HH:mm` of an ISO timestamp. */
const clock = (iso: string) => {
	const date = new Date(iso);
	return pad(date.getHours()) + ':' + pad(date.getMinutes());
};
/** Images as a 4:3 thumbnail grid with Semi's preview, other files as link chips. */
function MessageAttachments(props: { items: readonly ChatAttachment[] }) {
	const { Link } = useThread();
	const images = props.items.filter((item) => item.contentType.startsWith('image/'));
	const files = props.items.filter((item) => !item.contentType.startsWith('image/'));
	return (
		<div className="axc-chat-attachments">
			{images.length > 0 && (
				<div className="axc-chat-image-grid">
					{images.map((item) => (
						<div key={item.id} className="axc-chat-image-tile">
							<Image src={item.url} alt={item.name} width="100%" height="100%" />
						</div>
					))}
				</div>
			)}
			{files.map((item) => {
				const href = safeHref(item.url);
				const label = item.name + (item.size === undefined ? '' : ' (' + formatSize(item.size) + ')');
				return (
					<div key={item.id} className="axc-chat-file">
						<IconFile />
						{href === undefined ? (
							<Typography.Text ellipsis={{ showTooltip: true }}>{label}</Typography.Text>
						) : (
							<Link href={href}>{label}</Link>
						)}
					</div>
				);
			})}
		</div>
	);
}
function Editor() {
	const { editing, setEditText, cancelEdit, confirmEdit } = useThread();
	const edit = editing!;
	const composing = useRef(false);
	return (
		<div className="axc-chat-edit">
			<TextArea
				autosize={{ minRows: 2, maxRows: 10 }}
				aria-label={threadText.editInput}
				value={edit.text}
				disabled={edit.busy}
				onChange={setEditText}
				onCompositionStart={() => {
					composing.current = true;
				}}
				onCompositionEnd={() => {
					composing.current = false;
				}}
				onKeyDown={(event) => {
					// Escape ends an input method composition first; only a later Escape cancels the edit.
					if (
						event.key === 'Escape' &&
						!composing.current &&
						!event.nativeEvent.isComposing &&
						event.keyCode !== 229 &&
						!edit.busy
					) {
						event.preventDefault();
						cancelEdit();
					}
				}}
			/>
			<Space>
				<Button size="small" disabled={edit.busy} onClick={cancelEdit}>
					{threadText.cancel}
				</Button>
				<Button
					size="small"
					theme="solid"
					type="primary"
					loading={edit.busy}
					disabled={edit.text.trim() === ''}
					onClick={confirmEdit}
				>
					{threadText.editConfirm}
				</Button>
			</Space>
		</div>
	);
}
/**
 * One message: avatar, name, parts (tool runs grouped), attachments, error, usage and actions. Each content
 * block carries `data-part-id`; a tool group carries `data-part-group` and its calls their own `data-part-id`.
 */
export function MessageView(props: { message: ChatMessage; previous?: ChatMessage }) {
	const { message } = props;
	const thread = useThread();
	const actor = thread.actors.get(message.actorId)!;
	const editing = thread.editing?.id === message.id;
	const items = groupParts(message.parts);
	const hasError = message.parts.some((part) => part.type === 'error');
	const body = (
		<>
			{editing ? (
				<Editor />
			) : (
				items.map((item) =>
					item.kind === 'tools' ? (
						<div key={'group:' + item.id} className="axc-chat-block" data-part-group={item.id}>
							<ToolGroup id={item.id} parts={item.parts} messageId={message.id} />
						</div>
					) : (
						<div key={item.part.id} className="axc-chat-block" data-part-id={item.part.id}>
							<Part part={item.part} message={message} last={item.part === message.parts[message.parts.length - 1]} />
						</div>
					),
				)
			)}
			{message.attachments && message.attachments.length > 0 && <MessageAttachments items={message.attachments} />}
			{message.status === 'error' && !hasError && <InlineError message={threadText.failed} />}
		</>
	);
	if (message.role === 'system')
		return (
			<div className="axc-chat-message axc-chat-message-system" data-message-id={message.id}>
				<div className="axc-chat-system">{body}</div>
			</div>
		);
	const user = message.role === 'user';
	const avatar = (
		<Avatar
			className="axc-chat-avatar"
			size="small"
			src={actor.avatar}
			style={actor.color ? { backgroundColor: actor.color } : undefined}
		>
			{actor.name.slice(0, 1)}
		</Avatar>
	);
	return (
		<div className={'axc-chat-message axc-chat-message-' + message.role} data-message-id={message.id}>
			{!user && avatar}
			<div className="axc-chat-stack">
				<div className="axc-chat-meta">
					{(thread.showActorName?.(message, props.previous) ?? message.showName ?? actor.showName ?? true) && (
						<Typography.Text strong>{actor.name}</Typography.Text>
					)}
					<Typography.Text type="tertiary" size="small">
						{clock(message.createdAt)}
					</Typography.Text>
					{message.status === 'streaming' && (
						<Tag size="small" color="blue" type="light">
							{threadText.messageStatus.streaming}
						</Tag>
					)}
					{message.status === 'error' && (
						<Tag size="small" color="red" type="light">
							{threadText.messageStatus.error}
						</Tag>
					)}
					{message.status === 'aborted' && (
						<Tag size="small" color="grey" type="light">
							{threadText.aborted}
						</Tag>
					)}
				</div>
				<div className="axc-chat-shell">{body}</div>
				{message.usage && (
					<Typography.Text type="tertiary" size="small">
						{formatUsage(message.usage)}
					</Typography.Text>
				)}
				{!editing && <MessageActions message={message} />}
			</div>
			{user && avatar}
		</div>
	);
}
