import { createContext, useContext, useReducer, type ComponentType } from 'react';
import type { ChatLinkProps, ChatMarkdownLanguages, ChatProtocolLinks } from '@axclogo/uikit/chat/markdown';
import type { ChatActor, ChatArtifactRef, ChatMessage, ChatPart, ChatPrompt } from '../core/index.js';
/** Renders one custom message part. The host owns the returned UI and its behavior. */
export type ChatPartRenderer = (part: Extract<ChatPart, { type: 'custom' }>, message: ChatMessage) => React.ReactNode;
/** Renders additional detail inside an approval prompt. */
export type ChatPromptDetailRenderer = (prompt: ChatPrompt) => React.ReactNode;
/** Callbacks and settings shared by the parts of one thread. */
export interface ThreadContext {
	threadId: string;
	actors: ReadonlyMap<string, ChatActor>;
	Link: ComponentType<ChatLinkProps>;
	toolLabel?: (name: string) => string;
	showActorName?: (message: ChatMessage, previous: ChatMessage | undefined) => boolean;
	renderPart?: ChatPartRenderer;
	renderPromptDetail?: ChatPromptDetailRenderer;
	languages?: ChatMarkdownLanguages;
	/** Custom protocol components for Markdown only; see ChatMarkdownProps.protocolLinks. */
	protocolLinks?: ChatProtocolLinks;
	/** Opens the preview drawer; set only when the host gives `loadArtifact`. */
	previewArtifact?: (artifact: ChatArtifactRef) => void;
	/** Panels the user opened. Every panel starts collapsed; the choice survives virtualization. */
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
export type ChatRespondAnswer =
	| {
			approved: true;
			/** The chosen `approveOptions` id, when the prompt has options. */ option?: string;
			reason?: string;
	  }
	| { approved: false; reason?: string }
	| { answer: string }
	| { choice: string };
export const Thread = createContext<ThreadContext | undefined>(undefined);
/** The settings of the enclosing thread. */
export function useThread(): ThreadContext {
	return useContext(Thread)!;
}
/** Open state of a collapsible panel: collapsed until the user opens it, remembered per panel. */
export function usePanelState(key: string): [boolean, (open: boolean) => void] {
	const thread = useThread();
	const [, update] = useReducer((n: number) => n + 1, 0);
	const id = thread.threadId + '/' + key;
	return [
		thread.toggles.get(id) ?? false,
		(open) => {
			thread.toggles.set(id, open);
			update();
		},
	];
}
