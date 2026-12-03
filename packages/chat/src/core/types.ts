/** Who wrote a message. */
export type ChatRole = 'user' | 'assistant' | 'system';
/** Lifecycle of a whole message. */
export type ChatMessageStatus = 'pending' | 'streaming' | 'done' | 'error' | 'aborted';
/** Lifecycle of one part (reasoning or tool call). */
export type ChatPartStatus = 'pending' | 'running' | 'done' | 'error' | 'aborted';
/** A participant that messages refer to through `actorId`. */
export interface ChatActor {
	id: string;
	name: string;
	/** Whether messages show this actor's name. Defaults to true; a message overrides it. */
	showName?: boolean;
	avatar?: string;
	color?: string;
}
/** A file sent with a message or a queue item. */
export interface ChatAttachment {
	id: string;
	name: string;
	contentType: string;
	url: string;
	size?: number;
}
/** A reference to a generated artifact. */
export interface ChatArtifactRef {
	id: string;
	title: string;
	kind: string;
	size?: number;
	viewUrl?: string;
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
	inputTokens: number;
	outputTokens: number;
	cachedTokens?: number;
}
/** Actions a message offers. An action is visible only when its flag is true and the host provides its callback. */
export interface ChatMessageActions {
	copy?: boolean;
	retry?: boolean;
	regenerate?: boolean;
	edit?: boolean;
	fork?: boolean;
	feedback?: boolean;
}
/** One message of a thread. */
export interface ChatMessage {
	id: string;
	role: ChatRole;
	actorId: string;
	/** Overrides the actor's name visibility for this message. */
	showName?: boolean;
	createdAt: string;
	status: ChatMessageStatus;
	parts: ChatPart[];
	attachments?: ChatAttachment[];
	usage?: ChatUsage;
	actions?: ChatMessageActions;
}
/** A request for the user to approve a tool call or answer a question. */
/** One way to approve an approval prompt. */
export interface ChatApprovalOption {
	id: string;
	label: string;
}
/** Answer window of a prompt, as ISO 8601 times. The card counts down to `expiresAt`. */
export interface ChatPromptDeadline {
	/** When the prompt was issued; the progress bar runs from here. Default: when the card first renders. */
	createdAt?: string;
	/** When the prompt stops accepting answers. */
	expiresAt?: string;
}
/** A host-defined confirmation button. Its id is returned as `choice`. */
export interface ChatChoiceOption {
	id: string;
	label: string;
}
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
				approveOptions?: ChatApprovalOption[];
				allowReason: boolean;
				status: 'pending' | 'answered' | 'expired';
		  }
		| {
				id: string;
				type: 'choice';
				title: string;
				/** Non-empty choices with unique ids, in button order. */
				options: ChatChoiceOption[];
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
/** A message waiting to be sent while the assistant is running. */
export type ChatQueueItem = {
	id: string;
	text: string;
	mode: 'queue' | 'insert';
	/** Built-in statuses are `pending`, `accepted`, `running` and `failed`; hosts may supply their own status. */
	status: string;
	/** Display text for any status. Overrides the built-in Chinese label without changing action defaults. */
	statusLabel?: string;
	/** Explicit per-item action availability. A callback is still required, and running items never expose actions. */
	capabilities?: ChatQueueCapabilities;
	error?: string;
	attachments?: ChatAttachment[];
};
/** How the composer submits a message. */
export type ChatSendMode = 'send' | 'enqueue' | 'priority' | 'insert';
/** An incremental change to a message list, consumed by `applyChatEvent`. */
export type ChatEvent =
	| { type: 'message.upsert'; message: ChatMessage }
	| { type: 'message.remove'; id: string }
	| { type: 'part.upsert'; messageId: string; part: ChatPart }
	| { type: 'part.delta'; messageId: string; partId: string; field: 'text' | 'argsPreview'; text: string }
	| { type: 'message.finish'; messageId: string; status: 'done' | 'aborted' | 'error'; error?: string };
/** Why parsing rejected a value. */
export type ChatIssueCode =
	/** The value has the wrong JSON type or is an empty string where a name or id is required. */
	| 'type'
	/** A required field is missing. */
	| 'required'
	/** The object has a key the contract does not define. */
	| 'unknown_key'
	/** The value is not one of the allowed literals. */
	| 'enum'
	/** The value is not an ISO 8601 timestamp with a time zone. */
	| 'date'
	/** A number is negative, fractional where an integer is required, or not finite. */
	| 'range'
	/** An id repeats among messages or among the parts of one message. */
	| 'duplicate_id';
/** One structured parse failure. `path` looks like `messages[0].parts[1].text`. */
export interface ChatIssue {
	code: ChatIssueCode;
	path: string;
}
/** The result of `parseChatMessages`: the messages as provided, or every issue found. */
export type ChatParseResult =
	{ messages: ChatMessage[]; issues?: undefined } | { issues: ChatIssue[]; messages?: undefined };
