import { Avatar, Button, Space, TextArea, Typography } from '@douyinfe/semi-ui';
import { formatUsage, type ChatMessage, type ChatPart } from '../core/index.js';
import { threadText } from '../core/locales/thread.js';
import { AttachmentList } from '../internal/attachments.js';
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
function Editor() {
	const { editing, setEditText, cancelEdit, confirmEdit } = useThread();
	const edit = editing!;
	return (
		<div className="axc-chat-edit">
			<TextArea
				autosize={{ minRows: 2, maxRows: 10 }}
				aria-label={threadText.editInput}
				value={edit.text}
				disabled={edit.busy}
				onChange={setEditText}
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
/** One message: avatar, name, parts (tool runs grouped), attachments, error, usage and actions. */
export function MessageView(props: { message: ChatMessage }) {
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
						<ToolGroup key={'group:' + item.id} id={item.id} parts={item.parts} messageId={message.id} />
					) : (
						<Part
							key={item.part.id}
							part={item.part}
							message={message}
							last={item.part === message.parts[message.parts.length - 1]}
						/>
					),
				)
			)}
			{message.attachments && message.attachments.length > 0 && (
				<AttachmentList
					items={message.attachments.map((attachment) => ({
						key: attachment.id,
						name: attachment.name,
						size: attachment.size,
						previewUrl: attachment.contentType.startsWith('image/') ? attachment.url : undefined,
					}))}
				/>
			)}
			{message.status === 'error' && !hasError && <InlineError message={threadText.failed} />}
		</>
	);
	if (message.role === 'system')
		return (
			<div className="axc-chat-message axc-chat-message-system" data-message-id={message.id}>
				<div className="axc-chat-system">{body}</div>
			</div>
		);
	return (
		<div className={'axc-chat-message axc-chat-message-' + message.role} data-message-id={message.id}>
			<Avatar size="small" src={actor.avatar} style={actor.color ? { backgroundColor: actor.color } : undefined}>
				{actor.name.slice(0, 1)}
			</Avatar>
			<div className="axc-chat-message-main">
				<Space spacing={8}>
					<Typography.Text strong>{actor.name}</Typography.Text>
					{message.status === 'aborted' && (
						<Typography.Text type="tertiary" size="small">
							{threadText.aborted}
						</Typography.Text>
					)}
				</Space>
				{body}
				{message.usage && (
					<Typography.Text type="tertiary" size="small">
						{formatUsage(message.usage)}
					</Typography.Text>
				)}
				{!editing && <MessageActions message={message} />}
			</div>
		</div>
	);
}
