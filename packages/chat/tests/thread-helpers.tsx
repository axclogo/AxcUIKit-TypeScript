import { act, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach } from 'node:test';
import { cleanup } from '@testing-library/react';
import { installGeometry, type Geometry } from '../../list/tests/geometry.js';
import {
	ChatThread,
	type ChatActor,
	type ChatMessage,
	type ChatPart,
	type ChatThreadActions,
	type ChatThreadComposerProps,
	type ChatThreadProps,
	type ChatThreadQueueProps,
	type ChatThreadRenderers,
} from '../src/index.js';

export const actors: ChatActor[] = [
	{ id: 'u', name: '小明' },
	{ id: 'a', name: '助手甲', color: 'rebeccapurple' },
	{ id: 'b', name: '审阅乙', avatar: '/avatar.png' },
];
export const text = (id: string, value: string): ChatPart => ({ id, type: 'text', text: value });
export const message = (
	id: string,
	parts: ChatPart[] = [text(id + '-t', '内容 ' + id)],
	extra: Partial<ChatMessage> = {},
) =>
	({
		id,
		role: 'assistant',
		actorId: 'a',
		createdAt: '2025-01-01T00:00:00Z',
		status: 'done',
		parts,
		...extra,
	}) satisfies ChatMessage;
export const tool = (
	id: string,
	status: Extract<ChatPart, { type: 'tool' }>['status'],
	extra: Record<string, unknown> = {},
) => ({ id, type: 'tool', toolCallId: 'c-' + id, toolName: 'tool_' + id, status, ...extra }) as ChatPart;
export const settle = async () => {
	for (let i = 0; i < 6; i += 1) await act(async () => Promise.resolve());
};

type ThreadOverrides = Omit<Partial<ChatThreadProps>, 'composer' | 'renderers' | 'actions' | 'queue'> & {
	composer?: Partial<ChatThreadComposerProps>;
	renderers?: ChatThreadRenderers;
	actions?: ChatThreadActions;
	queue?: Partial<ChatThreadQueueProps>;
};

const defaults = (): ChatThreadProps => ({
	threadId: 't1',
	messages: [],
	actors,
});

function threadProps(overrides: ThreadOverrides, base: ThreadOverrides = {}): ChatThreadProps {
	const { composer, renderers, actions, queue, ...rest } = overrides;
	const {
		composer: baseComposer,
		renderers: baseRenderers,
		actions: baseActions,
		queue: baseQueue,
		...baseRest
	} = base;
	const mergedComposer = { running: false, sendModes: ['send'] as const, ...baseComposer, ...composer };
	const mergedRenderers = { ...baseRenderers, ...renderers };
	const mergedActions = { ...baseActions, ...actions };
	const mergedQueue = { ...baseQueue, ...queue };
	return {
		...defaults(),
		...baseRest,
		...rest,
		...(mergedComposer.onSend ? { composer: mergedComposer as ChatThreadComposerProps } : {}),
		...(renderers || baseRenderers ? { renderers: mergedRenderers } : {}),
		...(actions || baseActions ? { actions: mergedActions } : {}),
		...(mergedQueue.items ? { queue: mergedQueue as ChatThreadQueueProps } : {}),
	};
}

let geometry: Geometry;
/** Installs list geometry (600px viewport, 100px items) around every test of the importing file. */
export function withGeometry(itemHeight = 100) {
	beforeEach(() => {
		geometry = installGeometry({ viewport: 600, itemHeight: () => itemHeight });
	});
	afterEach(() => {
		cleanup();
		geometry.restore();
	});
	return () => geometry;
}

export async function renderThread(overrides: ThreadOverrides = {}) {
	const view = render(<ChatThread {...threadProps(overrides)} />);
	await settle();
	return {
		...view,
		update: async (next: ThreadOverrides) => {
			view.rerender(<ChatThread {...threadProps(next, overrides)} />);
			await settle();
		},
	};
}

export const scroller = () => document.querySelector<HTMLElement>('.axc-virtual-list-scroll')!;
export const markdownReady = (value: string) => waitFor(() => screen.getByText(value));
export const codes = () => [...document.querySelectorAll('.cm-content')].map((el) => el.textContent);
