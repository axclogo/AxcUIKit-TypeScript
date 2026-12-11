import type { Issue } from '@axclogo/uikit/shared';

/** Who wrote a message. */
export type ChatRole = 'user' | 'assistant' | 'system';
/** Lifecycle of a whole message. */
export type ChatMessageStatus = 'pending' | 'streaming' | 'done' | 'failed' | 'aborted';
/** Lifecycle of one part (reasoning or tool call). */
export type ChatPartStatus = 'pending' | 'running' | 'done' | 'failed' | 'aborted';
/** A participant that messages refer to through `actorId`. */
export interface ChatActor {
	/** Unique actor id matched against `ChatMessage.actorId`. */
	id: string;
	/** Display name next to messages; its first character is the avatar fallback. */
	name: string;
	/** Whether messages show this actor's name. Defaults to true; a message overrides it. */
	showName?: boolean;
	/** Avatar image URL. Without it the avatar shows the first character of `name`. */
	avatar?: string;
	/** CSS color for the avatar background. Omit to keep Semi's default avatar color. */
	color?: string;
}
/** A file sent with a message or a queue item. */
export interface ChatAttachment {
	/** Non-empty id, unique within its attachment list; it is the React key. */
	id: string;
	/** Non-empty file name shown on the chip or as image alt text. */
	name: string;
	/** Non-empty MIME type. `image/*` renders as a thumbnail, anything else as a file link. */
	contentType: string;
	/** Non-empty URL. Images use it as the thumbnail source; other files link to it only when it passes `safeHref`. */
	url: string;
	/** File size in bytes, a non-negative finite number. Shown after the name when present. */
	size?: number;
}
/** A reference to a generated artifact. */
export interface ChatArtifactRef {
	/** Non-empty id that identifies the artifact to the host. */
	id: string;
	/** Non-empty title shown on the artifact card. */
	title: string;
	/** Non-empty content kind shown as a tag, such as `markdown`. `markdown` previews render as Markdown, others as code. */
	kind: string;
	/** Content size in bytes, a non-negative finite number. Shown in the card summary when present. */
	size?: number;
	/** Link of the card's view action, used when the thread has no `loadArtifact`. Ignored unless it passes `safeHref`. */
	viewUrl?: string;
	/** Download link on the card and in the preview drawer. Ignored unless it passes `safeHref`. */
	downloadUrl?: string;
}
/** One block of message content. Part ids are unique within their message. */
export type ChatPart =
	| { id: string; type: 'text'; text: string }
	| { id: string; type: 'reasoning'; text: string; status: ChatPartStatus; title?: string }
	| {
			id: string;
			type: 'tool';
			toolCallId: string;
			toolName: string;
			title?: string;
			status: ChatPartStatus;
			args?: unknown;
			argsPreview?: string;
			summary?: string;
			output?: unknown;
			error?: string;
			durationMs?: number;
			artifacts?: ChatArtifactRef[];
	  }
	| { id: string; type: 'artifact'; artifact: ChatArtifactRef; summary?: string }
	| { id: string; type: 'notice'; tone: 'info' | 'warning' | 'error'; text: string }
	| { id: string; type: 'error'; message: string; retryable: boolean }
	| { id: string; type: 'custom'; kind: string; data: unknown };
/** Token counts of one message. */
export interface ChatUsage {
	/** Prompt tokens consumed, a non-negative integer. */
	inputTokens: number;
	/** Tokens generated, a non-negative integer. */
	outputTokens: number;
	/** Input tokens served from a cache, a non-negative integer. The usage line shows it only when present. */
	cachedTokens?: number;
}
/** Actions a message offers. An action is visible only when its flag is true and the host provides its callback. */
export interface ChatMessageActions {
	/** Copy button for the joined text parts. Needs no callback and is hidden while the message is `pending` or `streaming`. */
	copy?: boolean;
	/** Retry button, shown only for `failed` messages and with `onRetry`. */
	retry?: boolean;
	/** Regenerate button, shown with `onRegenerate`. */
	regenerate?: boolean;
	/** Edit button that opens inline editing of the text, shown with `onEdit`. */
	edit?: boolean;
	/** Fork button that branches the conversation from this message, shown with `onFork`. */
	fork?: boolean;
	/** Thumbs-up and thumbs-down buttons, shown with `onFeedback`. */
	feedback?: boolean;
}
/** One message of a thread. */
export interface ChatMessage {
	/** Non-empty id, unique within the message list. Events and actions address the message by it. */
	id: string;
	/** Sender role. `system` messages render without avatar, name or actions. */
	role: ChatRole;
	/** Non-empty id of a `ChatActor`. `ChatThread` throws a `TypeError` when a non-system message names an unknown actor. */
	actorId: string;
	/** Overrides the actor's name visibility for this message. */
	showName?: boolean;
	/** ISO 8601 timestamp with a time zone, such as `2024-05-01T08:30:00Z`. Shown as local `HH:mm`. */
	createdAt: string;
	/** Lifecycle of the message. `streaming`, `failed` and `aborted` show a status tag. */
	status: ChatMessageStatus;
	/** Content blocks in display order. Part ids are unique within the message. */
	parts: ChatPart[];
	/** Files shown under the content: images as a thumbnail grid, others as links. */
	attachments?: ChatAttachment[];
	/** Token counts shown under the message. */
	usage?: ChatUsage;
	/** Action flags. Omit to show no actions. */
	actions?: ChatMessageActions;
}
/** One selectable option of an approval or choice prompt. */
export interface ChoiceOption {
	/** Stable value returned to the host when the option is chosen. */
	id: string;
	/** Visible button text. */
	label: string;
}
/** Answer window of a prompt, as ISO 8601 times. The card counts down to `expiresAt`. */
export interface ChatPromptDeadline {
	/** When the prompt was issued; the progress bar runs from here. Default: when the card first renders. */
	createdAt?: string;
	/** When the prompt stops accepting answers. */
	expiresAt?: string;
}
/** A request for the user to approve a tool call or answer a question. */
export type ChatPrompt = ChatPromptDeadline &
	(
		| {
				id: string;
				type: 'approval';
				title: string;
				toolName: string;
				args?: unknown;
				risk?: string;
				/**
				 * Scoped ways to approve, such as once, for this agent or for this session. Each becomes a button next to reject and
				 * its `id` arrives as `option` in the answer. Without it there is one approve button.
				 */
				approveOptions?: ChoiceOption[];
				allowReason: boolean;
				status: 'pending' | 'answered' | 'expired';
		  }
		| {
				id: string;
				type: 'choice';
				title: string;
				/** Non-empty choices with unique ids, in button order. */
				options: ChoiceOption[];
				status: 'pending' | 'answered' | 'expired';
		  }
		| {
				id: string;
				type: 'question';
				question: string;
				options: string[];
				allowFreeText: boolean;
				status: 'pending' | 'answered' | 'expired';
		  }
	);
/** Row actions whose availability can be declared by the host for one queue item. */
export type ChatQueueActionName = 'reorder' | 'edit' | 'remove' | 'retry' | 'steer' | 'recall';
/** Per-item action availability. Omitted values keep the built-in status/mode defaults; running items allow none. */
export type ChatQueueCapabilities = Partial<Record<ChatQueueActionName, boolean>>;
/** Lifecycle of a queued or insert message. */
export type ChatQueueStatus = 'pending' | 'accepted' | 'running' | 'done' | 'failed' | 'aborted';
/** A message waiting to be sent while the assistant is running. */
export type ChatQueueItem = {
	id: string;
	text: string;
	mode: 'queue' | 'insert';
	/** Lifecycle of the item. `statusLabel` may replace the displayed wording. */
	status: ChatQueueStatus;
	/** Display text for any status. Overrides the built-in Chinese label without changing action defaults. */
	statusLabel?: string;
	/** Explicit per-item action availability. A callback is still required, and running items never expose actions. */
	capabilities?: ChatQueueCapabilities;
	error?: string;
	attachments?: ChatAttachment[];
};
/** How the composer submits a message. */
export type ChatSendMode = 'send' | 'queue';
/** An incremental change to a message list, consumed by `applyChatEvent`. */
export type ChatEvent =
	| { type: 'message.upsert'; message: ChatMessage }
	| { type: 'message.remove'; id: string }
	| { type: 'part.upsert'; messageId: string; part: ChatPart }
	| { type: 'part.delta'; messageId: string; partId: string; field: 'text' | 'argsPreview'; text: string }
	| { type: 'message.finish'; messageId: string; status: 'done' | 'aborted' | 'failed'; error?: string };
/** Why parsing rejected a value. */
export type ChatIssueCode =
	/** The value has the wrong JSON type or is an empty string where a name or id is required. */
	| 'type'
	/** A required field is missing. */
	| 'required'
	/** The object has a key the contract does not define. */
	| 'unknownKey'
	/** The value is not one of the allowed literals. */
	| 'enum'
	/** The value is not an ISO 8601 timestamp with a time zone. */
	| 'date'
	/** A number is negative, fractional where an integer is required, or not finite. */
	| 'range'
	/** An id repeats among messages or among the parts of one message. */
	| 'duplicateId';
/** One structured validation failure. Paths are arrays of object keys and array indexes. */
export type ChatIssue = Issue<ChatIssueCode>;
