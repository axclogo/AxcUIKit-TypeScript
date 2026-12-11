import { forwardRef, useMemo, useRef, useState, type ComponentType, type HTMLAttributes, type ReactNode } from 'react';
import { Empty, Typography } from '@douyinfe/semi-ui';
import { Dialog, notify } from '@axclogo/uikit/feedback';
import { VirtualList } from '@axclogo/uikit/list';
import type { ChatLinkProps, ChatMarkdownLanguages, ChatProtocolLinks } from '@axclogo/uikit/chat/markdown';
import type { ChatActor, ChatArtifactRef, ChatMessage, ChatPrompt, ChatQueueItem } from '../core/index.js';
import { threadText } from '../core/locales/thread.js';
import { ChatComposer, type ChatComposerProps } from '../composer/index.js';
import { ChatQueue, type ChatQueueActions } from '../queue/index.js';
import { messageText } from './actions.js';
import { ArtifactPreview, type ChatArtifactLoader } from './artifact-preview.js';
import {
	Thread,
	type ChatPartRenderer,
	type ChatPromptDetailRenderer,
	type ChatRespondAnswer,
	type ThreadContext,
} from './context.js';
import { MessageView } from './message.js';
import { PromptCard } from './prompt.js';

/** Composer configuration of a thread. The thread supplies `threadId` and `slots.composerTools`. */
export type ChatThreadComposerProps = Omit<ChatComposerProps, 'threadId' | 'tools' | 'children'>;
/** Queue configuration of a thread. */
export interface ChatThreadQueueProps {
	/** Queued and insert items shown above the composer. */
	items: readonly ChatQueueItem[];
	/** Queue callbacks. Omit for a read-only queue. */
	actions?: ChatQueueActions;
}
/** Display customization shared by messages, prompts and Markdown. */
export interface ChatThreadRenderers {
	/** Renders `custom` parts. A `custom` part without it throws a `TypeError`. */
	renderPart?: ChatPartRenderer;
	/** Renders extra detail inside an approval card, for example a diff of the change. */
	renderPromptDetail?: ChatPromptDetailRenderer;
	/** Link component for Markdown and artifacts. Receives only `safeHref`-allowed URLs. */
	Link?: ComponentType<ChatLinkProps>;
	/** Custom protocol components for Markdown only. */
	protocolLinks?: ChatProtocolLinks;
	/** Display name of a tool. A part's own `title` wins. */
	toolLabel?: (name: string) => string;
	/** Whether a message shows its sender's name. Default: always. */
	showActorName?: (message: ChatMessage, previous: ChatMessage | undefined) => boolean;
	/** Language extensions for Markdown code fences, and `json` for arguments and output. Keep stable. */
	languages?: ChatMarkdownLanguages;
	/** Loads artifact text for the preview drawer. Without it artifact cards link to `viewUrl`. */
	loadArtifact?: ChatArtifactLoader;
}
/** Host callbacks for prompts and message actions. */
export interface ChatThreadActions {
	/** Answers a prompt. Without it prompts are read-only. */
	onRespond?: (promptId: string, answer: ChatRespondAnswer) => unknown;
	/** Replaces the clipboard write of the copy action. */
	onCopy?: (message: ChatMessage, text: string) => unknown;
	/** Retries a failed message. */
	onRetry?: (message: ChatMessage) => unknown;
	/** Regenerates a message. */
	onRegenerate?: (message: ChatMessage) => unknown;
	/** Receives edited text after the user confirms. Without it there is no edit action. */
	onEdit?: (message: ChatMessage, text: string) => unknown;
	/** Describes what resending an edited message discards; shown in a danger dialog before `onEdit`. */
	onPreviewEdit?: (message: ChatMessage) => string | Promise<string>;
	/** Creates a branch from a message. */
	onFork?: (message: ChatMessage) => unknown;
	/** Records positive or negative feedback for a message. */
	onFeedback?: (message: ChatMessage, value: 'good' | 'bad') => unknown;
}
/** Insertion points around the thread's own content. */
export interface ChatThreadSlots {
	/** Above the message list. */
	header?: ReactNode;
	/** Replaces the default empty state when there are no messages or prompts. */
	empty?: ReactNode;
	/** Between the message list and the queue/composer. */
	composerTop?: ReactNode;
	/** Host controls at the start of the composer input bar. */
	composerTools?: ReactNode;
}
/** Props of {@link ChatThread}. Native div attributes and `ref` apply to the root element. */
export interface ChatThreadProps extends Omit<HTMLAttributes<HTMLDivElement>, 'children'> {
	/** Identifies the conversation: scroll position and composer draft are kept per thread id. */
	threadId: string;
	/** Messages in order. Ids must be unique; they are the React keys. */
	messages: readonly ChatMessage[];
	/** Participants. Every non-system message `actorId` must be among them. */
	actors: readonly ChatActor[];
	/** Pending requests, shown after the messages. */
	prompts?: readonly ChatPrompt[];
	/** Composer configuration. Omit to render no composer. */
	composer?: ChatThreadComposerProps;
	/** Queue configuration. Omit to render no queue. */
	queue?: ChatThreadQueueProps;
	/** Display customization for messages, prompts and Markdown. */
	renderers?: ChatThreadRenderers;
	/** Host callbacks for prompts and message actions. */
	actions?: ChatThreadActions;
	/** Insertion points around the thread's own content. */
	slots?: ChatThreadSlots;
	/** Height of the thread. Default: fills the parent. */
	height?: number | string;
}

const rowKey = (row: Row) => row.key;
const DefaultLink = ({ href, children }: ChatLinkProps) => (
	<Typography.Text link={{ href, target: '_blank', rel: 'noopener noreferrer' }}>{children}</Typography.Text>
);
type Row =
	{ key: string; message: ChatMessage; prompt?: undefined } | { key: string; prompt: ChatPrompt; message?: undefined };

/** Throws for a configuration the thread cannot render. */
function validate(props: ChatThreadProps, actors: ReadonlyMap<string, ChatActor>) {
	for (const message of props.messages) {
		if (message.role !== 'system' && !actors.has(message.actorId))
			throw new TypeError(`ChatThread: message "${message.id}" refers to unknown actor "${message.actorId}"`);
		if (!props.renderers?.renderPart && message.parts.some((part) => part.type === 'custom'))
			throw new TypeError(`ChatThread: message "${message.id}" has a custom part but renderers.renderPart is not set`);
	}
}

/**
 * Complete chat thread: virtualized message list that follows the bottom, prompts, queue and composer.
 * Messages render their parts (Markdown text, reasoning, tool calls grouped when consecutive, artifacts,
 * notices, errors, custom parts). The list keeps one scroll position per `threadId`.
 * Throws a `TypeError` for a `custom` part without `renderers.renderPart`, a message of an unknown actor,
 * and the configuration errors of {@link ChatComposer}.
 */
export const ChatThread = forwardRef<HTMLDivElement, ChatThreadProps>(function ChatThread(props, ref) {
	const { messages, prompts = [], queue, slots, threadId, className, style, height, ...htmlProps } = props;
	const actors = useMemo(() => new Map(props.actors.map((actor) => [actor.id, actor])), [props.actors]);
	validate(props, actors);
	const toggles = useRef(new Map<string, boolean>());
	const [edit, setEdit] = useState<{ id: string; text: string; busy: boolean }>();
	const [preview, setPreview] = useState<{ message: ChatMessage; text: string; impact: string }>();
	const [artifact, setArtifact] = useState<ChatArtifactRef>();
	// An edit in progress belongs to its thread; switching threads drops it.
	const [editThread, setEditThread] = useState(threadId);
	if (editThread !== threadId) {
		setEditThread(threadId);
		setEdit(undefined);
		setPreview(undefined);
	}
	const rows = useMemo<Row[]>(
		() => [
			...messages.map((message) => ({ key: 'message:' + message.id, message })),
			...prompts.map((prompt) => ({ key: 'prompt:' + prompt.id, prompt })),
		],
		[messages, prompts],
	);
	const actions = props.actions;
	const renderers = props.renderers;
	const { onEdit, onPreviewEdit } = actions ?? {};
	async function confirmEdit() {
		const { id, text } = edit!;
		const message = messages.find((candidate) => candidate.id === id)!;
		setEdit({ id, text, busy: true });
		try {
			if (onPreviewEdit) setPreview({ message, text, impact: await onPreviewEdit(message) });
			else {
				await onEdit!(message, text);
				setEdit(undefined);
				return;
			}
		} catch (error) {
			notify.error(error);
		}
		setEdit((current) => current && { ...current, busy: false });
	}
	const context: ThreadContext = {
		threadId,
		actors,
		Link: renderers?.Link ?? DefaultLink,
		protocolLinks: renderers?.protocolLinks,
		toolLabel: renderers?.toolLabel,
		showActorName: renderers?.showActorName,
		renderPart: renderers?.renderPart,
		renderPromptDetail: renderers?.renderPromptDetail,
		languages: renderers?.languages,
		previewArtifact: renderers?.loadArtifact && setArtifact,
		toggles: toggles.current,
		onCopy: actions?.onCopy,
		onRetry: actions?.onRetry,
		onRegenerate: actions?.onRegenerate,
		onFork: actions?.onFork,
		onFeedback: actions?.onFeedback,
		onRespond: actions?.onRespond,
		beginEdit: onEdit && ((message) => setEdit({ id: message.id, text: messageText(message), busy: false })),
		editing: edit,
		setEditText: (text) => setEdit((current) => current && { ...current, text }),
		cancelEdit: () => setEdit(undefined),
		confirmEdit: () => void confirmEdit(),
	};
	return (
		<Thread.Provider value={context}>
			<div
				{...htmlProps}
				ref={ref}
				className={['axc-chat', 'axc-chat-thread', className].filter(Boolean).join(' ')}
				style={{ ...style, height: height ?? style?.height ?? '100%' }}
			>
				{slots?.header && <div className="axc-chat-header">{slots.header}</div>}
				<div className="axc-chat-thread-list">
					{rows.length === 0 ? (
						(slots?.empty ?? (
							<div className="axc-chat-empty">
								<Empty description={threadText.empty} />
							</div>
						))
					) : (
						<VirtualList
							items={rows}
							getKey={rowKey}
							estimateSize={120}
							follow
							restoreKey={threadId}
							role="log"
							aria-live="polite"
							aria-label={threadText.messageList}
							renderItem={(row, index) => (
								<div
									className={
										'axc-chat-row' + (index === 0 ? ' is-first' : '') + (index === rows.length - 1 ? ' is-last' : '')
									}
								>
									{row.message ? (
										<MessageView message={row.message} previous={messages[index - 1]} />
									) : (
										<div className="axc-chat-prompt-row">
											<PromptCard prompt={row.prompt} />
										</div>
									)}
								</div>
							)}
						/>
					)}
				</div>
				<div className="axc-chat-thread-bottom">
					{slots?.composerTop}
					{queue && <ChatQueue items={queue.items} actions={queue.actions ?? {}} />}
					{props.composer && <ChatComposer {...props.composer} threadId={threadId} tools={slots?.composerTools} />}
				</div>
				<Dialog
					open={preview !== undefined}
					title={threadText.editConfirmTitle}
					okType="danger"
					okText={threadText.editConfirm}
					onOk={async () => {
						await onEdit!(preview!.message, preview!.text);
						setEdit(undefined);
					}}
					onClose={() => {
						setPreview(undefined);
						setEdit((current) => current && { ...current, busy: false });
					}}
				>
					<Typography.Paragraph>{preview?.impact}</Typography.Paragraph>
				</Dialog>
				{renderers?.loadArtifact && (
					<ArtifactPreview artifact={artifact} load={renderers.loadArtifact} onClose={() => setArtifact(undefined)} />
				)}
			</div>
		</Thread.Provider>
	);
});
