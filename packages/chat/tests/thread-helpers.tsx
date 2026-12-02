import { act, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach } from 'node:test';
import { cleanup } from '@testing-library/react';
import { installGeometry, type Geometry } from '../../list/tests/geometry.js';
import { ChatThread, type ChatActor, type ChatMessage, type ChatPart, type ChatThreadProps } from '../src/index.js';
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
const defaults = (): ChatThreadProps => ({
	threadId: 't1',
	messages: [],
	actors,
	running: false,
	sendModes: ['send'],
});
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
export async function renderThread(props: Partial<ChatThreadProps> = {}) {
	const view = render(<ChatThread {...defaults()} {...props} />);
	await settle();
	return {
		...view,
		update: async (next: Partial<ChatThreadProps>) => {
			view.rerender(<ChatThread {...defaults()} {...props} {...next} />);
			await settle();
		},
	};
}
export const scroller = () => document.querySelector<HTMLElement>('.axc-virtual-list-scroll')!;
export const markdownReady = (value: string) => waitFor(() => screen.getByText(value));
export const codes = () => [...document.querySelectorAll('.cm-content')].map((el) => el.textContent);
