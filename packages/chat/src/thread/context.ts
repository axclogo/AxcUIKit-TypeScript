import { createContext, useContext, useReducer, type ComponentType } from 'react';
import type { ChatMarkdownLanguages, ChatMarkdownLinkProps } from '@axclogo/uikit/chat/markdown';
import type { ChatActor, ChatMessage, ChatPart, ChatPrompt } from '../core/index.js';
/** Props of the link component of the thread. `href` has already passed `safeHref`. */
export type ChatLinkProps = ChatMarkdownLinkProps;
/** Callbacks and settings shared by the parts of one thread. */
export interface ThreadContext {
	threadId: string;
	actors: ReadonlyMap<string, ChatActor>;
	Link: ComponentType<ChatLinkProps>;
	toolLabel?: (name: string) => string;
	renderPart?: (part: Extract<ChatPart, { type: 'custom' }>, message: ChatMessage) => React.ReactNode;
	renderPromptDetail?: (prompt: ChatPrompt) => React.ReactNode;
	languages?: ChatMarkdownLanguages;
	/** Panels the user opened or closed by hand, so auto-collapse never overrides them. Survives virtualization. */
	toggles: Map<string, boolean>;
	onCopy?: (message: ChatMessage, text: string) => unknown;
	onRetry?: (message: ChatMessage) => unknown;
	onRegenerate?: (message: ChatMessage) => unknown;
	onFork?: (message: ChatMessage) => unknown;
	onFeedback?: (message: ChatMessage, value: 'good' | 'bad') => unknown;
	onRespond?: (promptId: string, answer: ChatRespondAnswer) => unknown;
	/** Starts editing; set only when the host handles `onEdit`. */
	beginEdit?: (message: ChatMessage) => void;
	editing?: { id: string; text: string; busy: boolean };
	setEditText: (text: string) => void;
	cancelEdit: () => void;
	confirmEdit: () => void;
}
/** What `onRespond` receives. */
export type ChatRespondAnswer = { approved: boolean; reason?: string } | { answer: string };
export const Thread = createContext<ThreadContext | undefined>(undefined);
/** The settings of the enclosing thread. */
export function useThread(): ThreadContext {
	return useContext(Thread)!;
}
/** An open state that follows `auto` until the user toggles it, and remembers the user's choice per panel. */
export function usePanelState(key: string, auto: boolean): [boolean, (open: boolean) => void] {
	const thread = useThread();
	const [, update] = useReducer((n: number) => n + 1, 0);
	const id = thread.threadId + '/' + key;
	return [
		thread.toggles.get(id) ?? auto,
		(open) => {
			thread.toggles.set(id, open);
			update();
		},
	];
}
