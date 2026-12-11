import assert from 'node:assert/strict';
import { afterEach, mock, test } from 'node:test';
import { StrictMode, createRef, useState } from 'react';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import {
	ChatComposer,
	type ChatComposerHandle,
	type ChatComposerProps,
	type ChatSendMode,
	type ChatSendPayload,
} from '../src/index.js';
import { composerText } from '../src/core/locales/composer.js';
import { accepts } from '../src/composer/files.js';
afterEach(cleanup);
const flush = async () => {
	for (let i = 0; i < 5; i += 1) await act(async () => Promise.resolve());
};
const attachment = (name: string) => ({ id: 'a-' + name, name, contentType: 'text/plain', url: '/' + name });
function setup(overrides: Partial<ChatComposerProps> = {}) {
	const sent: ChatSendPayload[] = [];
	const props: ChatComposerProps = {
		threadId: 't1',
		running: false,
		sendModes: ['send'],
		onSend: async (payload) => void sent.push(payload),
		...overrides,
	};
	const view = render(<ChatComposer {...props} />);
	const box = () => screen.getByRole('textbox') as HTMLTextAreaElement;
	const type = (value: string) => fireEvent.change(box(), { target: { value } });
	const rerender = (next: Partial<ChatComposerProps>) => view.rerender(<ChatComposer {...props} {...next} />);
	return { sent, box, type, rerender, props, view };
}
const sendButton = () => screen.getByRole('button', { name: composerText.modes.send });
const file = (name: string, type = 'text/plain', content = 'x') => new File([content], name, { type });
const pick = (container: HTMLElement, ...files: File[]) => {
	const input = container.querySelector('input[type=file]') as HTMLInputElement;
	fireEvent.change(input, { target: { files } });
};
test('invalid configuration throws TypeError', () => {
	const quiet = mock.method(console, 'error', () => undefined);
	assert.throws(
		() => render(<ChatComposer threadId="t" running={false} sendModes={[]} onSend={async () => 0} />),
		TypeError,
	);
	assert.throws(
		() => render(<ChatComposer threadId="t" running={false} sendModes={['send', 'queue']} onSend={async () => 0} />),
		TypeError,
	);
	assert.throws(
		() =>
			render(
				<ChatComposer
					threadId="t"
					running={false}
					sendModes={['send', 'queue']}
					defaultSendMode={'invalid' as ChatSendMode}
					onSend={async () => 0}
				/>,
			),
		TypeError,
	);
	quiet.mock.restore();
});
test('Enter sends, Shift+Enter does not, and the draft clears and refocuses', async () => {
	const { sent, box, type } = setup();
	type('hi');
	fireEvent.keyDown(box(), { key: 'Enter', shiftKey: true });
	assert.equal(sent.length, 0);
	fireEvent.keyDown(box(), { key: 'Enter' });
	await flush();
	assert.equal(sent.length, 1);
	assert.equal(sent[0].text, 'hi');
	assert.equal(sent[0].mode, 'send');
	assert.deepEqual(sent[0].attachments, []);
	assert.equal(box().value, '');
	assert.equal(document.activeElement, box());
});
test('empty drafts cannot be sent', async () => {
	const { sent, box, type } = setup();
	assert.equal(sendButton().closest('button')?.disabled, true);
	fireEvent.keyDown(box(), { key: 'Enter' });
	type('   ');
	fireEvent.keyDown(box(), { key: 'Enter' });
	await flush();
	assert.equal(sent.length, 0);
});
test('mod-enter mode sends only with Ctrl or Cmd', async () => {
	const { sent, box, type } = setup({ submitKey: 'mod-enter' });
	type('a');
	fireEvent.keyDown(box(), { key: 'Enter' });
	assert.equal(sent.length, 0);
	fireEvent.keyDown(box(), { key: 'Enter', ctrlKey: true });
	await flush();
	type('b');
	fireEvent.keyDown(box(), { key: 'Enter', metaKey: true });
	await flush();
	assert.deepEqual(
		sent.map((payload) => payload.text),
		['a', 'b'],
	);
});
test('IME composition never sends', async () => {
	const { sent, box, type } = setup();
	type('你好');
	fireEvent.compositionStart(box());
	fireEvent.keyDown(box(), { key: 'Enter' });
	fireEvent.compositionEnd(box());
	fireEvent.keyDown(box(), { key: 'Enter', isComposing: true });
	fireEvent.keyDown(box(), { key: 'Enter', keyCode: 229 });
	await flush();
	assert.equal(sent.length, 0);
	fireEvent.keyDown(box(), { key: 'Enter' });
	await flush();
	assert.equal(sent.length, 1);
});
test('the stop button shows only while running with onStop', async () => {
	const stops: number[] = [];
	const { rerender } = setup({ onStop: () => stops.push(1) });
	assert.ok(!screen.queryByRole('button', { name: composerText.stop }));
	rerender({ running: true, onStop: () => stops.push(1) });
	fireEvent.click(screen.getByRole('button', { name: composerText.stop }));
	assert.equal(stops.length, 1);
	rerender({ running: true, onStop: undefined });
	assert.ok(!screen.queryByRole('button', { name: composerText.stop }));
});
test('several modes: the primary runs the default and the menu offers the other mode', async () => {
	const { sent, type } = setup({ sendModes: ['send', 'queue'], defaultSendMode: 'queue' });
	type('x');
	fireEvent.click(screen.getByRole('button', { name: composerText.modes.queue }));
	await flush();
	assert.equal(sent[0].mode, 'queue');
	type('y');
	fireEvent.click(screen.getByRole('button', { name: composerText.moreModes }));
	await flush();
	assert.ok(screen.getByText(composerText.modes.send));
	fireEvent.click(screen.getByText(composerText.modes.send));
	await flush();
	assert.equal(sent[1].mode, 'send');
	assert.equal(sent[1].text, 'y');
});
test('a rejected send keeps the draft, shows the error and reuses the request id', async () => {
	let fail = true;
	const ids: string[] = [];
	const { type, box } = setup({
		onSend: async ({ requestId }) => {
			ids.push(requestId);
			if (fail) throw new Error('网络错误');
		},
	});
	type('hello');
	fireEvent.click(sendButton());
	await flush();
	assert.equal(box().value, 'hello');
	await waitFor(() => assert.equal(screen.getByRole('status').textContent, '网络错误'));
	assert.ok(box().getAttribute('aria-describedby')?.includes(screen.getByRole('status').id));
	assert.ok(sendButton().getAttribute('aria-describedby')?.includes(screen.getByRole('status').id));
	fireEvent.click(sendButton());
	await flush();
	type('hello!');
	await waitFor(() =>
		assert.equal(screen.getByRole('status').textContent, '', 'Editing clears the previous send error'),
	);
	fireEvent.click(sendButton());
	await flush();
	assert.equal(ids[0], ids[1]);
	assert.notEqual(ids[1], ids[2]);
	fail = false;
	type('hello!');
	fireEvent.click(sendButton());
	await flush();
	assert.equal(ids[3], ids[2]);
	assert.equal(box().value, '');
	type('hello!');
	fireEvent.click(sendButton());
	await flush();
	assert.notEqual(ids[4], ids[3]);
});
test('a non-Error rejection is shown as text', async () => {
	const { type } = setup({
		onSend: async () => {
			throw 'boom';
		},
	});
	type('a');
	fireEvent.click(sendButton());
	await flush();
	await waitFor(() => assert.equal(screen.getByRole('status').textContent, 'boom'));
});
test('disabledReason disables the composer and explains in a tooltip', async () => {
	const { box } = setup({ disabledReason: '没有权限' });
	assert.equal(box().disabled, true);
	assert.equal(sendButton().closest('button')?.disabled, true);
	fireEvent.mouseEnter(sendButton().closest('span') as HTMLElement);
	await waitFor(() => assert.equal(screen.getByRole('tooltip').textContent, '没有权限'));
});
test('the input is read-only while sending and focus returns once editing is enabled again', async () => {
	let finish: () => void = () => undefined;
	const { box, type } = setup({ onSend: () => new Promise((resolve) => (finish = () => resolve(0))) });
	type('x');
	fireEvent.click(sendButton());
	await flush();
	assert.equal(box().readOnly, true);
	assert.equal(box().getAttribute('aria-busy'), 'true');
	assert.equal(document.querySelector('.axc-chat-composer')?.getAttribute('aria-busy'), 'true');
	await act(async () => finish());
	assert.equal(box().readOnly, false);
	assert.equal(box().hasAttribute('aria-busy'), false);
	assert.equal(document.activeElement, box());
});
test('focus waits for disabledReason to clear', async () => {
	let finish: () => void = () => undefined;
	const { box, type, rerender, props } = setup({ onSend: () => new Promise((resolve) => (finish = () => resolve(0))) });
	type('x');
	fireEvent.click(sendButton());
	rerender({ disabledReason: '忙', onSend: props.onSend });
	await act(async () => finish());
	assert.notEqual(document.activeElement, box());
	rerender({ disabledReason: undefined, onSend: props.onSend });
	assert.equal(document.activeElement, box());
});
test('drafts are isolated per thread', async () => {
	const { box, type, rerender } = setup();
	type('one');
	rerender({ threadId: 't2' });
	assert.equal(box().value, '');
	type('two');
	rerender({ threadId: 't1' });
	assert.equal(box().value, 'one');
	rerender({ threadId: 't2' });
	assert.equal(box().value, 'two');
	type('');
	rerender({ threadId: 't1' });
	rerender({ threadId: 't2' });
	assert.equal(box().value, '');
});
test('an in-flight send never touches another thread after a switch', async () => {
	let finish: () => void = () => undefined;
	const { box, type, rerender, props } = setup({ onSend: () => new Promise((resolve) => (finish = () => resolve(0))) });
	type('one');
	fireEvent.click(sendButton());
	rerender({ threadId: 't2', onSend: props.onSend });
	type('two');
	await act(async () => finish());
	assert.equal(box().value, 'two');
	assert.equal(box().readOnly, false);
	rerender({ threadId: 't1', onSend: props.onSend });
	assert.equal(box().value, '', 'the finished send cleared its own draft');
});
test('a rejected send of a left thread keeps that draft and leaves the new thread alone', async () => {
	let reject: (error: Error) => void = () => undefined;
	const { box, type, rerender, props } = setup({ onSend: () => new Promise((_, no) => (reject = no)) });
	type('one');
	fireEvent.click(sendButton());
	rerender({ threadId: 't2', onSend: props.onSend });
	await act(async () => reject(new Error('late')));
	assert.ok(!screen.queryByText('late'));
	rerender({ threadId: 't1', onSend: props.onSend });
	assert.equal(box().value, 'one');
});
test('a send that finishes after unmount touches nothing', async () => {
	let finish: () => void = () => undefined;
	const { type, view } = setup({ onSend: () => new Promise((resolve) => (finish = () => resolve(0))) });
	type('x');
	fireEvent.click(sendButton());
	view.unmount();
	await act(async () => finish());
});
test('a changed draft of a left thread survives its finished send', async () => {
	let finish: () => void = () => undefined;
	const { box, type, rerender, props } = setup({ onSend: () => new Promise((resolve) => (finish = () => resolve(0))) });
	type('one');
	fireEvent.click(sendButton());
	rerender({ threadId: 't2', onSend: props.onSend });
	rerender({ threadId: 't1', onSend: props.onSend });
	assert.equal(box().value, 'one');
	type('one more');
	rerender({ threadId: 't2', onSend: props.onSend });
	await act(async () => finish());
	rerender({ threadId: 't1', onSend: props.onSend });
	assert.equal(box().value, 'one more');
});
test('no upload means no attachment entry and paste is plain text', () => {
	const { view, box } = setup();
	assert.ok(!view.container.querySelector('input[type=file]'));
	assert.ok(!screen.queryByRole('button', { name: composerText.attach }));
	fireEvent.paste(box(), { clipboardData: { files: [file('a.txt')] } });
	assert.ok(!screen.queryByText('a.txt (1 B)'));
});
test('composer starts with one row and a labelled attachment button', () => {
	const { box } = setup({ upload: async (f) => attachment(f.name) });
	assert.equal(box().getAttribute('rows'), '1');
	const attach = screen.getByRole('button', { name: composerText.attach });
	assert.equal(attach.textContent, composerText.attach);
});

test('attachments upload sequentially on send and are passed to onSend', async () => {
	const calls: string[] = [];
	const { view, sent, type } = setup({
		upload: async (f) => {
			calls.push('start ' + f.name);
			await Promise.resolve();
			calls.push('end ' + f.name);
			return attachment(f.name);
		},
	});
	pick(view.container, file('a.txt'), file('b.txt'));
	await flush();
	assert.ok(screen.getByText('a.txt (1 B)'));
	type('see');
	fireEvent.click(sendButton());
	await flush();
	assert.deepEqual(calls, ['start a.txt', 'end a.txt', 'start b.txt', 'end b.txt']);
	assert.deepEqual(
		sent[0].attachments.map((a) => a.name),
		['a.txt', 'b.txt'],
	);
	assert.ok(!screen.queryByText('a.txt (1 B)'));
});
test('attachments alone can be sent, dropped files and pasted files are added and removable', async () => {
	const { view, sent, box } = setup({ upload: async (f) => attachment(f.name) });
	fireEvent.drop(view.container.querySelector('.axc-chat-composer') as HTMLElement, {
		dataTransfer: { files: [file('d.txt')] },
	});
	await flush();
	assert.ok(screen.getByText('d.txt (1 B)'));
	fireEvent.paste(box(), { clipboardData: { files: [file('p.txt'), file('q.png', 'image/png')] } });
	await flush();
	assert.ok(screen.getByText('p.txt (1 B)'));
	fireEvent.paste(box(), { clipboardData: { files: [] } });
	fireEvent.click(view.container.querySelectorAll('.semi-tag-close')[1] as HTMLElement);
	await flush();
	assert.ok(!screen.queryByText('p.txt (1 B)'));
	fireEvent.click(sendButton());
	await flush();
	assert.deepEqual(
		sent[0].attachments.map((a) => a.name),
		['d.txt', 'q.png'],
	);
});
test('accept limits pasted files and the picker', async () => {
	const { view, box } = setup({ upload: async (f) => attachment(f.name), accept: 'image/*,.pdf' });
	fireEvent.paste(box(), { clipboardData: { files: [file('a.txt')] } });
	assert.ok(!screen.queryByText('a.txt (1 B)'));
	fireEvent.paste(box(), { clipboardData: { files: [file('a.pdf', ''), file('b.png', 'image/png')] } });
	await flush();
	assert.ok(screen.getByText('a.pdf (1 B)'));
	assert.ok(screen.getByText('b.png (1 B)'));
	assert.equal(view.container.querySelector('input[type=file]')?.getAttribute('accept'), 'image/*,.pdf');
	assert.equal(accepts(file('x.TXT'), undefined), true);
	assert.equal(accepts(file('x.txt', 'text/plain'), 'text/plain'), true);
	assert.equal(accepts(file('x.txt', 'text/plain'), 'application/json'), false);
});
test('a failed upload keeps the draft, marks the file and shows the reason', async () => {
	let fail = true;
	const calls: string[] = [];
	const { view, sent, type, box } = setup({
		upload: async (f) => {
			calls.push(f.name);
			if (f.name === 'b.txt' && fail) throw new Error('太大');
			return attachment(f.name);
		},
	});
	pick(view.container, file('a.txt'), file('b.txt'));
	await flush();
	type('keep');
	fireEvent.click(sendButton());
	await flush();
	assert.equal(sent.length, 0);
	assert.equal(box().value, 'keep');
	assert.ok(view.container.querySelector('.semi-tag[class*="-red"]'));
	assert.equal(view.container.querySelectorAll('.semi-tag[class*="-red"]').length, 1);
	fireEvent.mouseEnter(screen.getByText('b.txt (1 B)').closest('.semi-tag')?.parentElement as HTMLElement);
	await waitFor(() => assert.ok(screen.getByText('太大')));
	fail = false;
	fireEvent.click(sendButton());
	await flush();
	assert.deepEqual(calls, ['a.txt', 'b.txt', 'b.txt'], 'the file that uploaded is not uploaded again');
	assert.equal(sent.length, 1);
	assert.equal(sent[0].attachments.length, 2);
});
test('a non-Error upload failure shows its text and a removed failed file clears the mark', async () => {
	const { view, type } = setup({
		upload: async () => {
			throw 'nope';
		},
	});
	pick(view.container, file('a.txt'));
	await flush();
	type('x');
	fireEvent.click(sendButton());
	await flush();
	assert.ok(view.container.querySelector('.semi-tag[class*="-red"]'));
	fireEvent.click(view.container.querySelector('.semi-tag-close') as HTMLElement);
	await flush();
	assert.ok(!view.container.querySelector('.semi-tag[class*="-red"]'));
});
test('cancel aborts the upload and keeps the draft without an error mark', async () => {
	let signal: AbortSignal | undefined;
	const { view, sent, box, type } = setup({
		upload: (_, s) =>
			new Promise((_, reject) => {
				signal = s;
				s.addEventListener('abort', () => reject(new Error('aborted')));
			}),
	});
	pick(view.container, file('a.txt'));
	await flush();
	type('t');
	fireEvent.click(sendButton());
	await flush();
	fireEvent.click(screen.getByRole('button', { name: composerText.cancelUpload }));
	await flush();
	assert.equal(signal?.aborted, true);
	assert.equal(sent.length, 0);
	assert.equal(box().value, 't');
	assert.ok(!view.container.querySelector('.semi-tag[class*="-red"]'));
	assert.equal(box().readOnly, false);
});
test('an upload that ignores the abort signal still cancels', async () => {
	let finish: () => void = () => undefined;
	const { view, sent, type } = setup({
		upload: async (f) => {
			await new Promise<void>((resolve) => (finish = resolve));
			return attachment(f.name);
		},
	});
	pick(view.container, file('a.txt'));
	await flush();
	type('t');
	fireEvent.click(sendButton());
	await flush();
	fireEvent.click(screen.getByRole('button', { name: composerText.cancelUpload }));
	await act(async () => finish());
	assert.equal(sent.length, 0);
});
test('unmounting during an upload aborts it; a failure after unmount is ignored', async () => {
	let signal: AbortSignal | undefined;
	let fail: (error: Error) => void = () => undefined;
	const { view, type } = setup({
		upload: (_, s) =>
			new Promise((_, reject) => {
				signal = s;
				fail = reject;
			}),
	});
	pick(view.container, file('a.txt'));
	await flush();
	type('t');
	fireEvent.click(sendButton());
	await flush();
	view.unmount();
	assert.equal(signal?.aborted, true);
	await act(async () => fail(new Error('late')));
});
test('an upload that resolves after unmount sends nothing', async () => {
	let finish: () => void = () => undefined;
	const { view, sent, type } = setup({
		upload: (f) => new Promise((resolve) => (finish = () => resolve(attachment(f.name)))),
	});
	pick(view.container, file('a.txt'));
	await flush();
	type('t');
	fireEvent.click(sendButton());
	await flush();
	view.unmount();
	await act(async () => finish());
	assert.equal(sent.length, 0);
});
test('image previews use object URLs that are revoked exactly once, also in StrictMode', async () => {
	const created: string[] = [];
	const revoked: string[] = [];
	// Semi's Upload makes URLs of its own, so only the calls of the preview hook count.
	const ours = () => /object-urls/.test(new Error().stack ?? '');
	let serial = 0;
	const create = mock.method(URL, 'createObjectURL', () => {
		const url = 'blob:' + (serial += 1);
		if (ours()) created.push(url);
		return url;
	});
	const revoke = mock.method(URL, 'revokeObjectURL', (url: string) => {
		if (ours()) revoked.push(url);
	});
	const view = render(
		<StrictMode>
			<ChatComposer
				threadId="t"
				running={false}
				sendModes={['send']}
				onSend={async () => 0}
				upload={async (f) => attachment(f.name)}
			/>
		</StrictMode>,
	);
	pick(view.container, file('a.png', 'image/png'), file('b.txt'));
	await flush();
	const live = () => created.filter((url) => !revoked.includes(url));
	assert.equal(live().length, 1);
	assert.ok(view.container.querySelector('img'));
	assert.equal(new Set(revoked).size, revoked.length, 'no URL revoked twice');
	fireEvent.click(view.container.querySelectorAll('.semi-tag-close')[0] as HTMLElement);
	await flush();
	assert.equal(live().length, 0);
	pick(view.container, file('c.png', 'image/png'));
	await flush();
	assert.equal(live().length, 1);
	view.unmount();
	assert.equal(live().length, 0);
	assert.equal(new Set(revoked).size, revoked.length, 'no URL revoked twice');
	assert.equal(created.length, revoked.length);
	create.mock.restore();
	revoke.mock.restore();
});
test('the draft survives re-rendering with the same props inside a parent', async () => {
	function Host() {
		const [n, setN] = useState(0);
		return (
			<>
				<button onClick={() => setN(n + 1)}>{'n' + n}</button>
				<ChatComposer threadId="t" running={false} sendModes={['send']} onSend={async () => 0} />
			</>
		);
	}
	render(<Host />);
	fireEvent.change(screen.getByRole('textbox'), { target: { value: 'kept' } });
	fireEvent.click(screen.getByRole('button', { name: 'n0' }));
	assert.equal((screen.getByRole('textbox') as HTMLTextAreaElement).value, 'kept');
	assert.ok(within(document.body).getByText('n1'));
});
test('the handle sets and inserts text, keeps attachments and focuses the input', async () => {
	const ref = createRef<ChatComposerHandle>();
	render(
		<ChatComposer
			handleRef={ref}
			threadId="t1"
			running={false}
			sendModes={['send']}
			onSend={async () => undefined}
			upload={async (f) => attachment(f.name)}
		/>,
	);
	const box = () => screen.getByRole('textbox') as HTMLTextAreaElement;
	pick(document.body, file('a.txt'));
	await flush();
	act(() => ref.current!.setText('总结这段代码'));
	assert.equal(box().value, '总结这段代码');
	assert.ok(screen.getByText('a.txt (1 B)'));
	act(() => ref.current!.insertText('，用中文'));
	assert.equal(box().value, '总结这段代码，用中文');
	act(() => ref.current!.focus());
	assert.equal(document.activeElement, box());
	box().setSelectionRange(2, 4);
	act(() => ref.current!.insertText('这个'));
	assert.equal(box().value, '总结这个代码，用中文');
	assert.equal(sendButton().hasAttribute('disabled'), false);
});
test('tools render at the start of the bar and clicking them never opens the file picker', () => {
	let clicked = 0;
	render(
		<ChatComposer
			threadId="t1"
			running={false}
			sendModes={['send']}
			onSend={async () => undefined}
			upload={async (f) => attachment(f.name)}
			tools={<button onClick={() => (clicked += 1)}>模型</button>}
		/>,
	);
	const picker = document.querySelector('input[type=file]') as HTMLInputElement;
	let opened = 0;
	picker.addEventListener('click', () => (opened += 1));
	fireEvent.click(screen.getByText('模型'));
	assert.equal(clicked, 1);
	assert.equal(opened, 0);
	fireEvent.mouseDown(document.querySelector('.axc-chat-composer-body') as HTMLElement);
	assert.equal(opened, 0);
	fireEvent.click(screen.getByRole('button', { name: composerText.attach }));
	assert.equal(opened, 1);
	assert.ok(screen.getByText('模型').closest('.axc-chat-composer-tools'));
});
test('the input has an accessible name and a placeholder, both replaceable; its wrapper has no own frame', () => {
	const { rerender } = setup();
	const box = screen.getByRole('textbox', { name: composerText.inputLabel });
	assert.equal(box.getAttribute('placeholder'), composerText.placeholder);
	const wrapper = box.closest<HTMLElement>('.semi-input-textarea-wrapper')!;
	assert.equal(wrapper.classList.contains('axc-chat-composer-input'), true);
	rerender({ placeholder: '问点什么', inputLabel: '提问' });
	assert.equal(screen.getByRole('textbox', { name: '提问' }).getAttribute('placeholder'), '问点什么');
});
