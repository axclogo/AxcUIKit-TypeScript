import type { ChatEvent, ChatMessage, ChatPart } from './types.js';
/** Why `applyChatEvent` rejected an event. */
export type ChatEventErrorCode = 'unknown_message' | 'unknown_part' | 'invalid_delta';
/** An event that does not fit the current messages. It is a host bug, so it is thrown. */
export class ChatEventError extends Error {
	constructor(
		readonly code: ChatEventErrorCode,
		message: string,
	) {
		super(message);
		this.name = 'ChatEventError';
	}
}
function locate(messages: readonly ChatMessage[], id: string): number {
	const index = messages.findIndex((message) => message.id === id);
	if (index < 0) throw new ChatEventError('unknown_message', `Unknown message: ${id}`);
	return index;
}
function replaceAt<T>(items: readonly T[], index: number, item: T): T[] {
	return items.map((entry, at) => (at === index ? item : entry));
}
function withParts(messages: readonly ChatMessage[], index: number, parts: ChatPart[]): ChatMessage[] {
	return replaceAt(messages, index, { ...messages[index], parts });
}
function appended(part: ChatPart, field: 'text' | 'argsPreview', text: string): ChatPart {
	if (field === 'text' && (part.type === 'text' || part.type === 'reasoning'))
		return { ...part, text: part.text + text };
	if (field === 'argsPreview' && part.type === 'tool') return { ...part, argsPreview: (part.argsPreview ?? '') + text };
	throw new ChatEventError('invalid_delta', `Part ${part.id} of type ${part.type} has no ${field} to append to`);
}
/**
 * Apply one event and return a new message array. The input array, its messages and its parts are never
 * modified, and every message and part the event does not touch keeps its identity.
 *
 * - `message.upsert` replaces the message with the same id in place, or appends it.
 * - `message.remove` removes a message.
 * - `part.upsert` replaces the part with the same id in place, or appends it.
 * - `part.delta` appends text to a `text` or `reasoning` part (`field: 'text'`) or to a tool part
 *   (`field: 'argsPreview'`, starting from an empty string).
 * - `message.finish` sets the status. Parts still `pending` or `running` take the matching final part
 *   status (`done`, `aborted` or `error`). A given `error` text is appended as a non-retryable `error`
 *   part with the id `error:<messageId>` (replacing an earlier one).
 *
 * @throws {ChatEventError} `unknown_message` or `unknown_part` for an id that is not present, and
 * `invalid_delta` for a delta on a part type that lacks the field.
 */
export function applyChatEvent(messages: readonly ChatMessage[], event: ChatEvent): ChatMessage[] {
	switch (event.type) {
		case 'message.upsert': {
			const index = messages.findIndex((message) => message.id === event.message.id);
			return index < 0 ? [...messages, event.message] : replaceAt(messages, index, event.message);
		}
		case 'message.remove': {
			const index = locate(messages, event.id);
			return messages.filter((_, at) => at !== index);
		}
		case 'part.upsert': {
			const index = locate(messages, event.messageId);
			const parts = messages[index].parts;
			const at = parts.findIndex((part) => part.id === event.part.id);
			return withParts(messages, index, at < 0 ? [...parts, event.part] : replaceAt(parts, at, event.part));
		}
		case 'part.delta': {
			const index = locate(messages, event.messageId);
			const parts = messages[index].parts;
			const at = parts.findIndex((part) => part.id === event.partId);
			if (at < 0) throw new ChatEventError('unknown_part', `Unknown part: ${event.partId}`);
			return withParts(messages, index, replaceAt(parts, at, appended(parts[at], event.field, event.text)));
		}
		case 'message.finish': {
			const index = locate(messages, event.messageId);
			const settled = messages[index].parts.map((part) =>
				(part.type === 'reasoning' || part.type === 'tool') && (part.status === 'pending' || part.status === 'running')
					? { ...part, status: event.status }
					: part,
			);
			const errorId = `error:${event.messageId}`;
			const parts =
				event.error === undefined
					? settled
					: [
							...settled.filter((part) => part.id !== errorId),
							{ id: errorId, type: 'error' as const, message: event.error, retryable: false },
						];
			return replaceAt(messages, index, { ...messages[index], status: event.status, parts });
		}
	}
}
