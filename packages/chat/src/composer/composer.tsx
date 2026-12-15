import {
	forwardRef,
	useEffect,
	useId,
	useImperativeHandle,
	useLayoutEffect,
	useMemo,
	useReducer,
	useRef,
	useState,
	type ClipboardEvent,
	type ForwardedRef,
	type HTMLAttributes,
	type ReactNode,
	type MutableRefObject,
	type Ref,
} from 'react';
import { useImeSafeEnter } from '@axclogo/uikit/feedback';
import { Button, Dropdown, SplitButtonGroup, TextArea, Upload } from '@douyinfe/semi-ui';
import { IconPaperclip, IconSend, IconStop, IconTreeTriangleDown } from '@douyinfe/semi-icons';
import type { ChatAttachment, ChatSendMode } from '../core/index.js';
import { composerText } from '../core/locales/composer.js';
import { AttachmentList, type AttachmentView } from '../internal/attachments.js';
import { Hint } from '../internal/hint.js';
import { useObjectUrls } from '../internal/object-urls.js';
import { accepts, fileId } from './files.js';
/** What {@link ChatComposer} hands to `onSend`. */
export interface ChatSendPayload {
	/** Stable while the content (text, attachments, mode) is unchanged, so hosts can deduplicate retries. A new UUID otherwise. */
	requestId: string;
	/** The text exactly as typed. */
	text: string;
	/** The mode of the button or menu entry that was used. */
	mode: ChatSendMode;
	/** Uploaded attachments, in the order they were added. */
	attachments: ChatAttachment[];
}
/** Complete composer draft. Files remain local until sent; uploaded attachments are sent without uploading again. */
export interface ChatComposerDraft {
	/** Input text exactly as typed, possibly empty. */
	text: string;
	/** Ordered attachments. Supplying a local File requires the composer's upload callback. */
	attachments: readonly (ChatAttachment | File)[];
}
/** A draft snapshot identifying the active thread and its content revision for asynchronous replacement. */
export interface ChatComposerDraftSnapshot extends ChatComposerDraft {
	/** Thread whose draft this is. */
	threadId: string;
	/** Draft change counter, 0 before the first change. Pass it back in `setDraft`'s `expected` to detect concurrent edits. */
	revision: number;
}
/** Imperative control of a {@link ChatComposer}, for example to fill in a suggested prompt. */
export interface ChatComposerHandle {
	/** Returns a detached snapshot of this handle's thread and content revision, including pending local files. A captured handle remains readable after unmount for host persistence, but then rejects writes. */
	getDraft: () => ChatComposerDraftSnapshot;
	/** Atomically replaces the current thread's text and attachments. Cancels pending uploads and releases local previews; an earlier send cannot clear this draft. Does not delete uploaded remote files. With expected, returns false without changing anything if the current thread or revision differs. An unmounted handle also returns false; success returns true. */
	setDraft: (draft: ChatComposerDraft, expected?: Pick<ChatComposerDraftSnapshot, 'threadId' | 'revision'>) => boolean;
	/** Replaces the draft text of the current thread; attachments stay. A send in flight cannot clear a subsequently changed draft. */
	setText: (text: string) => void;
	/** Inserts text at the caret, replacing the selection, or appends it when the input has no focus. */
	insertText: (text: string) => void;
	/** Moves focus to the input. */
	focus: () => void;
}
/** Props of {@link ChatComposer}. Native div attributes and `ref` apply to the root element. */
export interface ChatComposerProps extends Omit<HTMLAttributes<HTMLDivElement>, 'children'> {
	/** Identifies the conversation. Each thread keeps its own draft while the composer stays mounted. */
	threadId: string;
	/** Whether the assistant is running. Shows a stop button when `onStop` is given. */
	running: boolean;
	/** Modes the host supports, not empty. One mode renders a plain button; several render a split button. */
	sendModes: readonly ChatSendMode[];
	/** Mode of the primary button and of the submit key. Required, and one of `sendModes`, when there are several modes. */
	defaultSendMode?: ChatSendMode;
	/**
	 * Called with the content to send. A rejection keeps the draft and shows its message in a tooltip on the
	 * send button. Resolving clears the submitted draft and returns focus, unless the draft was replaced or edited in the meantime.
	 */
	onSend: (payload: ChatSendPayload) => Promise<unknown>;
	/** Called by the stop button while `running`. Without it no stop button shows. */
	onStop?: () => void;
	/**
	 * Uploads one file when sending, one after another. `signal` aborts when the user presses cancel, the thread
	 * changes or the composer unmounts. Without it attachments are not offered.
	 * A file that uploaded successfully is not uploaded again when the send is retried.
	 */
	upload?: (file: File, signal: AbortSignal) => Promise<ChatAttachment>;
	/** Accepted file types as in the HTML `accept` attribute. Applies to the picker, drops and paste. */
	accept?: string;
	/** Disables the composer and shows this reason in a tooltip on the send button. */
	disabledReason?: string;
	/** Placeholder of the input. */
	placeholder?: string;
	/** Accessible name of the input. Default is the Chinese for message input. */
	inputLabel?: string;
	/** `enter` (default): Enter sends and Shift+Enter inserts a newline. `mod-enter`: Ctrl/Cmd+Enter sends. */
	submitKey?: 'enter' | 'mod-enter';
	/** Host controls at the start of the input bar, such as a model picker or a mode switch. Use `size="small"`. */
	tools?: ReactNode;
	/** Receives the imperative draft handle. The standard React `ref` targets the root div. */
	handleRef?: Ref<ChatComposerHandle>;
}
type ChatComposerOwnProps = Pick<
	ChatComposerProps,
	| 'threadId'
	| 'running'
	| 'sendModes'
	| 'defaultSendMode'
	| 'onSend'
	| 'onStop'
	| 'upload'
	| 'accept'
	| 'disabledReason'
	| 'placeholder'
	| 'inputLabel'
	| 'submitKey'
	| 'tools'
	| 'handleRef'
>;
interface Draft extends ChatComposerDraft {
	revision?: number;
	request?: { key: string; id: string };
}
const emptyDraft: Draft = { text: '', attachments: [] };
const attachmentKey = (item: File | ChatAttachment) => (item instanceof File ? fileId(item) : 'attachment-' + item.id);
const copyAttachment = (item: File | ChatAttachment) => (item instanceof File ? item : { ...item });
type Phase = 'idle' | 'uploading' | 'sending';
const message = (error: unknown) => (error instanceof Error ? error.message : String(error));
/** The input grows with its text up to this many lines, then scrolls. */
const COMPOSER_MAX_ROWS = 8;
/**
 * Message input with attachments, send modes and stop. Enter sends (see `submitKey`), never while an input
 * method is composing. Sending uploads the attachments sequentially, then calls `onSend`. Any failure keeps
 * the draft: a failed file turns red with the reason in a tooltip, a rejected `onSend` shows its message on
 * the send button. Drafts are kept per `threadId`; a send in flight never touches another thread's draft.
 * Throws a `TypeError` when `sendModes` is empty, or has several modes and `defaultSendMode` is missing or not
 * among them.
 */
export const ChatComposer = forwardRef<HTMLDivElement, ChatComposerProps>(function ChatComposer(props, ref) {
	const {
		threadId,
		running,
		sendModes,
		defaultSendMode,
		onSend,
		onStop,
		upload,
		accept,
		disabledReason,
		placeholder,
		inputLabel,
		submitKey,
		tools,
		handleRef,
		...htmlProps
	} = props;
	if (sendModes.length === 0) throw new TypeError('ChatComposer: sendModes must not be empty');
	const mode = sendModes.length === 1 ? sendModes[0] : defaultSendMode;
	if (mode === undefined || !sendModes.includes(mode))
		throw new TypeError('ChatComposer: defaultSendMode must be one of sendModes when there are several modes');
	const drafts = useRef(new Map<string, Draft>());
	const revision = useRef(0);
	const uploaded = useRef(new WeakMap<File, ChatAttachment>());
	const [, render] = useReducer((value: number) => value + 1, 0);
	const own = {
		threadId,
		running,
		sendModes,
		defaultSendMode,
		onSend,
		onStop,
		upload,
		accept,
		disabledReason,
		placeholder,
		inputLabel,
		submitKey,
		tools,
	};
	return (
		<Body
			key={threadId}
			{...own}
			mode={mode}
			handle={handleRef}
			elementRef={ref}
			htmlProps={htmlProps}
			draft={drafts.current.get(threadId) ?? emptyDraft}
			uploaded={uploaded.current}
			revision={revision}
			onDraft={(draft) => {
				drafts.current.set(threadId, draft);
				render();
			}}
			onSent={(sent) => {
				if (drafts.current.get(threadId) === sent) {
					drafts.current.set(threadId, { ...emptyDraft, revision: ++revision.current });
					render();
				}
			}}
		/>
	);
});
function Body(
	props: ChatComposerOwnProps & {
		mode: ChatSendMode;
		handle?: Ref<ChatComposerHandle>;
		elementRef: ForwardedRef<HTMLDivElement>;
		htmlProps: HTMLAttributes<HTMLDivElement>;
		draft: Draft;
		revision: MutableRefObject<number>;
		uploaded: WeakMap<File, ChatAttachment>;
		onDraft: (draft: Draft) => void;
		onSent: (sent: Draft) => void;
	},
) {
	const { threadId, running, sendModes, mode, onSend, onStop, upload, accept, disabledReason, submitKey, draft } =
		props;
	const { className, style, onDragOver, onDrop, ...rootProps } = props.htmlProps;
	const { text } = draft;
	const files = useMemo(
		() => draft.attachments.filter((item): item is File => item instanceof File),
		[draft.attachments],
	);
	const [phase, setPhase] = useState<Phase>('idle');
	const [failed, setFailed] = useState<{ file: File; reason: string }>();
	const [sendError, setSendError] = useState<string>();
	const errorId = useId();
	const disabledId = useId();
	const describedBy =
		[rootProps['aria-describedby'], disabledReason ? disabledId : undefined, sendError ? errorId : undefined]
			.filter(Boolean)
			.join(' ') || undefined;
	const latest = useRef(draft);
	latest.current = draft;
	const alive = useRef(true);
	const abort = useRef<AbortController>();
	const uploaded = props.uploaded;
	const refocus = useRef(false);
	const input = useRef<HTMLTextAreaElement>(null);
	const uploadRef = useRef<Upload>(null);
	const urls = useObjectUrls(files);
	useLayoutEffect(() => {
		const element = input.current;
		if (!element) return;
		let width = element.clientWidth;
		const resize = () => {
			const styles = getComputedStyle(element);
			const fontSize = Number.parseFloat(styles.fontSize) || 16;
			const lineHeight = Number.parseFloat(styles.lineHeight) || fontSize * 1.7;
			element.style.height = 'auto';
			const maxHeight = lineHeight * COMPOSER_MAX_ROWS;
			element.style.height = Math.min(element.scrollHeight, maxHeight) + 'px';
			element.style.overflowY = element.scrollHeight > maxHeight ? 'auto' : 'hidden';
		};
		resize();
		if (typeof ResizeObserver === 'undefined') return;
		const observer = new ResizeObserver(() => {
			if (element.clientWidth === width) return;
			width = element.clientWidth;
			resize();
		});
		observer.observe(element);
		return () => observer.disconnect();
	}, [text]);
	useEffect(() => {
		alive.current = true;
		return () => {
			alive.current = false;
			abort.current?.abort();
		};
	}, []);
	useEffect(() => {
		if (phase === 'idle' && refocus.current && !disabledReason) {
			refocus.current = false;
			input.current?.focus();
		}
	}, [phase, disabledReason]);
	function commit(next: Draft) {
		latest.current = { ...next, revision: ++props.revision.current };
		props.onDraft(latest.current);
		setSendError(undefined);
	}
	useImperativeHandle(props.handle, () => ({
		getDraft: () => ({
			threadId,
			revision: latest.current.revision ?? 0,
			text: latest.current.text,
			attachments: latest.current.attachments.map((item) =>
				copyAttachment(item instanceof File ? (uploaded.get(item) ?? item) : item),
			),
		}),
		setDraft: (next, expected) => {
			if (
				!alive.current ||
				(expected && (expected.threadId !== threadId || expected.revision !== (latest.current.revision ?? 0)))
			)
				return false;
			abort.current?.abort();
			abort.current = undefined;
			setPhase('idle');
			setFailed(undefined);
			refocus.current = false;
			commit({ text: next.text, attachments: next.attachments.map(copyAttachment) });
			return true;
		},
		setText: (value) => commit({ ...latest.current, text: value }),
		insertText: (value) => {
			const current = latest.current.text;
			const element = input.current;
			const focused = element !== null && document.activeElement === element;
			const start = focused ? element.selectionStart : current.length;
			const end = focused ? element.selectionEnd : current.length;
			commit({ ...latest.current, text: current.slice(0, start) + value + current.slice(end) });
			if (focused) requestAnimationFrame(() => element.setSelectionRange(start + value.length, start + value.length));
		},
		focus: () => input.current?.focus(),
	}));
	function addFiles(added: File[]) {
		commit({ ...latest.current, attachments: [...latest.current.attachments, ...added] });
	}
	function removeFile(key: string) {
		setFailed((current) => (current && fileId(current.file) === key ? undefined : current));
		commit({
			...latest.current,
			attachments: latest.current.attachments.filter((item) => attachmentKey(item) !== key),
		});
	}
	async function submit(sendMode: ChatSendMode) {
		const { text: sentText, attachments: sentItems } = latest.current;
		const key = JSON.stringify([sentText, sentItems.map(attachmentKey), sendMode]);
		if (latest.current.request?.key !== key)
			latest.current = { ...latest.current, request: { key, id: crypto.randomUUID() } };
		props.onDraft(latest.current);
		const sentDraft = latest.current;
		const requestId = sentDraft.request!.id;
		const controller = new AbortController();
		abort.current = controller;
		setSendError(undefined);
		setFailed(undefined);
		setPhase(sentItems.some((item) => item instanceof File && !uploaded.has(item)) ? 'uploading' : 'sending');
		const attachments: ChatAttachment[] = [];
		try {
			for (const file of sentItems) {
				if (!(file instanceof File)) {
					attachments.push(file);
					continue;
				}
				let done = uploaded.get(file);
				if (!done) {
					try {
						// Files only enter the draft when `upload` is given.
						done = await upload!(file, controller.signal);
					} catch (error) {
						if (!alive.current || abort.current !== controller) return;
						if (!controller.signal.aborted) setFailed({ file, reason: message(error) });
						setPhase('idle');
						return;
					}
					uploaded.set(file, done);
				}
				if (!alive.current || abort.current !== controller) return;
				if (controller.signal.aborted) {
					setPhase('idle');
					return;
				}
				attachments.push(done);
			}
			setPhase('sending');
			await onSend({ requestId, text: sentText, mode: sendMode, attachments });
		} catch (error) {
			if (!alive.current || abort.current !== controller) return;
			setSendError(message(error));
			setPhase('idle');
			return;
		} finally {
			if (abort.current === controller) abort.current = undefined;
		}
		props.onSent(sentDraft);
		if (!alive.current || controller.signal.aborted) return;
		refocus.current = latest.current === sentDraft;
		setPhase('idle');
	}
	const canSend = !disabledReason && phase === 'idle' && (text.trim() !== '' || draft.attachments.length > 0);
	const ime = useImeSafeEnter<HTMLTextAreaElement>(
		() => {
			if (canSend) void submit(mode);
		},
		(event) => (submitKey === 'mod-enter' ? event.ctrlKey || event.metaKey : !event.shiftKey),
	);
	const busy = phase !== 'idle';
	const items: AttachmentView[] = draft.attachments.map((file) =>
		file instanceof File
			? {
					key: fileId(file),
					name: file.name,
					size: file.size,
					previewUrl: urls.get(file),
					error: failed?.file === file ? failed.reason : undefined,
				}
			: {
					key: attachmentKey(file),
					name: file.name,
					size: file.size,
					previewUrl: file.contentType.startsWith('image/') ? file.url : undefined,
				},
	);
	const others = sendModes.filter((candidate) => candidate !== mode);
	const sendButton = (
		<Button
			size="small"
			theme="solid"
			type={sendError ? 'danger' : 'primary'}
			icon={<IconSend aria-hidden />}
			aria-label={composerText.modes[mode]}
			aria-describedby={describedBy}
			aria-busy={busy || undefined}
			disabled={!canSend}
			onClick={() => void submit(mode)}
		>
			{composerText.modes[mode]}
		</Button>
	);
	const editor = (
		<div
			className="axc-chat-composer-body"
			onMouseDown={(event) => {
				if (event.target === event.currentTarget) input.current?.focus();
			}}
		>
			{items.length > 0 && (
				<div>
					<AttachmentList items={items} onRemove={busy ? undefined : removeFile} className="axc-chat-composer-files" />
				</div>
			)}
			<div>
				<TextArea
					ref={input}
					borderless
					className="axc-chat-composer-input"
					rows={1}
					value={text}
					placeholder={props.placeholder ?? composerText.placeholder}
					aria-label={props.inputLabel ?? composerText.inputLabel}
					aria-describedby={describedBy}
					aria-busy={busy || undefined}
					disabled={Boolean(disabledReason)}
					readonly={busy}
					onChange={(value) => commit({ ...latest.current, text: value })}
					onPaste={
						upload
							? (event: ClipboardEvent<HTMLTextAreaElement>) => {
									const pasted = [...event.clipboardData.files].filter((file) => accepts(file, accept));
									if (pasted.length === 0) return;
									event.preventDefault();
									addFiles(pasted);
								}
							: undefined
					}
					{...ime}
				/>
			</div>
			<div className="axc-chat-composer-bar">
				{props.tools !== undefined && <div className="axc-chat-composer-tools">{props.tools}</div>}
				<div className="axc-chat-composer-actions">
					{upload ? (
						<Hint content={composerText.attach}>
							<Button
								size="small"
								theme="borderless"
								type="tertiary"
								icon={<IconPaperclip aria-hidden />}
								aria-label={composerText.attach}
								disabled={Boolean(disabledReason) || busy}
								onClick={() => uploadRef.current?.openFileDialog()}
							>
								{composerText.attach}
							</Button>
						</Hint>
					) : null}
					{((running && onStop) || phase === 'uploading') && (
						<Button
							size="small"
							theme="light"
							type="tertiary"
							icon={<IconStop aria-hidden />}
							aria-label={phase === 'uploading' ? composerText.cancelUpload : composerText.stop}
							onClick={() => (phase === 'uploading' ? abort.current?.abort() : onStop?.())}
						>
							{phase === 'uploading' ? composerText.cancelUpload : composerText.stop}
						</Button>
					)}
					<Hint
						className="axc-chat-composer-send"
						content={sendError ?? disabledReason}
						open={sendError ? true : undefined}
					>
						{others.length === 0 ? (
							sendButton
						) : (
							<SplitButtonGroup>
								{sendButton}
								<Dropdown
									trigger="click"
									position="topRight"
									render={
										<Dropdown.Menu>
											{others.map((other) => (
												<Dropdown.Item key={other} onClick={() => void submit(other)}>
													{composerText.modes[other]}
												</Dropdown.Item>
											))}
										</Dropdown.Menu>
									}
								>
									<Button
										size="small"
										theme="solid"
										type={sendError ? 'danger' : 'primary'}
										icon={<IconTreeTriangleDown aria-hidden />}
										aria-label={composerText.moreModes}
										aria-describedby={describedBy}
										aria-busy={busy || undefined}
										disabled={!canSend}
									/>
								</Dropdown>
							</SplitButtonGroup>
						)}
					</Hint>
				</div>
			</div>
		</div>
	);
	return (
		<div
			{...rootProps}
			ref={props.elementRef}
			className={['axc-chat-composer', className].filter(Boolean).join(' ')}
			style={style}
			data-thread={threadId}
			aria-busy={busy || rootProps['aria-busy']}
			onDragOver={(event) => {
				onDragOver?.(event);
				if (upload && !disabledReason && phase === 'idle') event.preventDefault();
			}}
			onDrop={(event) => {
				onDrop?.(event);
				if (!upload || disabledReason || phase !== 'idle') return;
				const added = [...event.dataTransfer.files].filter((file) => accepts(file, accept));
				if (added.length === 0) return;
				event.preventDefault();
				addFiles(added);
			}}
		>
			<span id={errorId} role="status" aria-live="polite" className="axc-chat-sr-only">
				{sendError ?? ''}
			</span>
			<span id={disabledId} className="axc-chat-sr-only">
				{disabledReason ?? ''}
			</span>
			{upload && (
				<Upload
					ref={uploadRef}
					action=""
					multiple
					accept={accept}
					showUploadList={false}
					disabled={Boolean(disabledReason) || busy}
					beforeUpload={({ file }) => {
						addFiles([file.fileInstance as File]);
						return { shouldUpload: false, autoRemove: true };
					}}
					className="axc-chat-upload"
				/>
			)}
			{editor}
		</div>
	);
}
