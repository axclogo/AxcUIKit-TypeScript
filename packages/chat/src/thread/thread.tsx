import { useMemo, useRef, useState, type ComponentType, type ReactNode, type Ref } from 'react';
import { Empty, Typography } from '@douyinfe/semi-ui';
import { Dialog, notify } from '@axclogo/uikit/feedback';
import { VirtualList } from '@axclogo/uikit/list';
import type { ChatMarkdownProps, ChatMarkdownLanguages } from '@axclogo/uikit/chat/markdown';
import type {
	ChatActor,
	ChatArtifactRef,
	ChatMessage,
	ChatPrompt,
	ChatQueueItem,
	ChatSendMode,
	ChatAttachment,
} from '../core/index.js';
import { threadText } from '../core/locales/thread.js';
import { ChatComposer, type ChatComposerHandle, type ChatSendPayload } from '../composer/index.js';
import { ChatQueue, type ChatQueueActions } from '../queue/index.js';
import { messageText } from './actions.js';
import { ArtifactPreview, type ChatArtifactLoader } from './artifact-preview.js';
import { Thread, type ChatLinkProps, type ChatRespondAnswer, type ThreadContext } from './context.js';
import { MessageView } from './message.js';
import { PromptCard } from './prompt.js';
/** Props of {@link ChatThread}. */
export interface ChatThreadProps {
	/** Identifies the conversation: scroll position and composer draft are kept per thread id. */
	threadId: string;
	/** Messages in order. Ids must be unique; they are the React keys. */
	messages: readonly ChatMessage[];
	/** Participants. Every `actorId` of a message must be among them, otherwise a `TypeError` is thrown. */
	actors: readonly ChatActor[];
	/** Pending requests, shown after the messages. */
	prompts?: readonly ChatPrompt[];
	/** Queued messages, shown above the composer. */
	queue?: readonly ChatQueueItem[];
	/** Whether the assistant is running. Shows the stop button when `onStop` is given. */
	running: boolean;
	/** Send modes of the composer, not empty. */
	sendModes: readonly ChatSendMode[];
	/** Mode of the primary send button and the submit key. Required, and one of `sendModes`, when there are several. */
	defaultSendMode?: ChatSendMode;
	/** Disables the composer and shows the reason in a tooltip. */
	disabledReason?: string;
	/**
	 * Replaceable areas: above the list, instead of the default empty state, between the list and the composer,
	 * and host controls at the start of the composer's input bar (for example a model picker).
	 */
	slots?: { header?: ReactNode; empty?: ReactNode; composerTop?: ReactNode; composerTools?: ReactNode };
	/** Receives the composer's handle to read or conditionally replace complete drafts, edit text and focus the input. */
	composerRef?: Ref<ChatComposerHandle>;
	/** Renders `custom` parts. A `custom` part without it throws a `TypeError`. */
	renderPart?: ThreadContext['renderPart'];
	/** Renders extra detail inside an approval card, for example a diff of the change. */
	renderPromptDetail?: ThreadContext['renderPromptDetail'];
	/** Link component for Markdown and artifacts. Receives only `safeHref`-allowed URLs. Default: Semi link in a new tab. */
	Link?: ComponentType<ChatLinkProps>;
	/** Display name of a tool. Default: the tool name. A part's own `title` wins; the raw name shows in a tooltip on header hover or focus, and when a call is opened. */
	toolLabel?: (name: string) => string;
	/**
	 * Whether a message shows its sender's name, given the message before it (for example `false` for consecutive
	 * messages of one actor). Default: always. The avatar, time and status stay.
	 */
	showActorName?: (message: ChatMessage, previous: ChatMessage | undefined) => boolean;
	/** Language extensions for Markdown code fences, and `json` for arguments and output. Keep stable. */
	languages?: ChatMarkdownLanguages;
	/** Custom protocol components for Markdown only; see ChatMarkdownProps.protocolLinks. */
	protocolLinks?: ChatMarkdownProps['protocolLinks'];
	/**
	 * Loads the text of an artifact. When given, artifact cards show a preview button that opens a drawer with the text:
	 * Markdown for `kind: 'markdown'`, code for other kinds. Without it the card links to `viewUrl`.
	 */
	loadArtifact?: ChatArtifactLoader;
	/** Placeholder and accessible name of the composer input. */
	placeholder?: string;
	inputLabel?: string;
	/** Accepted file types of the composer. */
	accept?: string;
	/** Sends a message. Without it the thread has no composer. A rejection keeps the draft and shows its message. */
	onSend?: (payload: ChatSendPayload) => Promise<unknown>;
	onStop?: () => void;
	/** Uploads one attachment when sending. Without it the composer has no attachment entry. */
	upload?: (file: File, signal: AbortSignal) => Promise<ChatAttachment>;
	/** Answers a prompt. Without it prompts are read-only. A rejection shows a toast and keeps the prompt actionable. */
	onRespond?: (promptId: string, answer: ChatRespondAnswer) => unknown;
	/** Replaces the clipboard write of the copy action. */
	onCopy?: (message: ChatMessage, text: string) => unknown;
	onRetry?: (message: ChatMessage) => unknown;
	onRegenerate?: (message: ChatMessage) => unknown;
	/** Receives the edited text after the user confirms. Without it there is no edit action. */
	onEdit?: (message: ChatMessage, text: string) => unknown;
	/** Describes what resending an edited message discards. It is shown in a danger dialog before `onEdit` runs. */
	onPreviewEdit?: (message: ChatMessage) => string | Promise<string>;
	onFork?: (message: ChatMessage) => unknown;
	onFeedback?: (message: ChatMessage, value: 'good' | 'bad') => unknown;
	/** Callbacks of the queue. Without them the queue is read-only. */
	queueActions?: ChatQueueActions;
	/** Height of the thread. Default: fills the parent. */
	height?: number | string;
	className?: string;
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
		if (!props.renderPart && message.parts.some((part) => part.type === 'custom'))
			throw new TypeError(`ChatThread: message "${message.id}" has a custom part but renderPart is not set`);
	}
}
/**
 * Complete chat thread: virtualized message list that follows the bottom, prompts, queue and composer.
 * Messages render their parts (Markdown text, reasoning, tool calls grouped when consecutive, artifacts,
 * notices, errors, custom parts). The list keeps one scroll position per `threadId`.
 * Throws a `TypeError` for a `custom` part without `renderPart`, a message of an unknown actor, and the
 * configuration errors of {@link ChatComposer}.
 */
export function ChatThread(props: ChatThreadProps) {
	const { messages, prompts = [], queue, slots, threadId } = props;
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
	const { onEdit, onPreviewEdit } = props;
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
		Link: props.Link ?? DefaultLink,
		protocolLinks: props.protocolLinks,
		toolLabel: props.toolLabel,
		showActorName: props.showActorName,
		renderPart: props.renderPart,
		renderPromptDetail: props.renderPromptDetail,
		languages: props.languages,
		previewArtifact: props.loadArtifact && setArtifact,
		toggles: toggles.current,
		onCopy: props.onCopy,
		onRetry: props.onRetry,
		onRegenerate: props.onRegenerate,
		onFork: props.onFork,
		onFeedback: props.onFeedback,
		onRespond: props.onRespond,
		beginEdit: onEdit && ((message) => setEdit({ id: message.id, text: messageText(message), busy: false })),
		editing: edit,
		setEditText: (text) => setEdit((current) => current && { ...current, text }),
		cancelEdit: () => setEdit(undefined),
		confirmEdit: () => void confirmEdit(),
	};
	return (
		<Thread.Provider value={context}>
			<div
				className={'axc-chat axc-chat-thread' + (props.className ? ' ' + props.className : '')}
				style={{ height: props.height ?? '100%' }}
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
					{queue && <ChatQueue items={queue} actions={props.queueActions ?? {}} />}
					{props.onSend && (
						<ChatComposer
							ref={props.composerRef}
							tools={slots?.composerTools}
							placeholder={props.placeholder}
							inputLabel={props.inputLabel}
							threadId={threadId}
							running={props.running}
							sendModes={props.sendModes}
							defaultSendMode={props.defaultSendMode}
							disabledReason={props.disabledReason}
							accept={props.accept}
							upload={props.upload}
							onSend={props.onSend}
							onStop={props.onStop}
						/>
					)}
				</div>
				<Dialog
					visible={preview !== undefined}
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
				{props.loadArtifact && (
					<ArtifactPreview artifact={artifact} load={props.loadArtifact} onClose={() => setArtifact(undefined)} />
				)}
			</div>
		</Thread.Provider>
	);
}
