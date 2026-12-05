import assert from 'node:assert/strict';
import { afterEach, mock, test } from 'node:test';
import { createRef } from 'react';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ChatComposer, type ChatComposerHandle, type ChatComposerProps, type ChatSendPayload } from '../src/index.js';
afterEach(cleanup);
const remote = { id: 'uploaded', name: 'report.txt', contentType: 'text/plain', url: '/report.txt' };
const image = { id: 'image', name: 'image.png', contentType: 'image/png', url: '/image.png' };
function pending<T>() {
	let resolve!: (value: T) => void;
	let reject!: (error: Error) => void;
	const promise = new Promise<T>((yes, no) => {
		resolve = yes;
		reject = no;
	});
	return { promise, resolve, reject };
}
function setup(overrides: Partial<ChatComposerProps> = {}) {
	const ref = createRef<ChatComposerHandle>();
	const sent: ChatSendPayload[] = [];
	const props: ChatComposerProps = {
		threadId: 'one',
		running: false,
		sendModes: ['send'],
		onSend: async (p) => void sent.push(p),
		...overrides,
	};
	const view = render(<ChatComposer {...props} ref={ref} />);
	return {
		ref,
		sent,
		view,
		update: (changes: Partial<ChatComposerProps>) => view.rerender(<ChatComposer {...props} {...changes} ref={ref} />),
	};
}
const content = (handle: ChatComposerHandle) => {
	const { text, attachments } = handle.getDraft();
	return { text, attachments };
};
const box = () => screen.getByRole('textbox') as HTMLTextAreaElement;
const send = () =>
	act(async () => {
		fireEvent.click(screen.getByRole('button', { name: '发送' }));
	});
test('complete drafts are atomic, detached, thread scoped and render removable uploaded attachments without an uploader', async () => {
	const { ref, view, update, sent } = setup();
	act(() => void ref.current!.setDraft({ text: 'one', attachments: [remote, image] }));
	assert.equal(box().value, 'one');
	assert.ok(screen.getByText('report.txt'));
	assert.ok(view.container.querySelector('img[src="/image.png"]'));
	const snapshot = ref.current!.getDraft();
	snapshot.text = 'changed';
	const first = snapshot.attachments[0];
	if (!(first instanceof File)) first.name = 'changed';
	assert.equal(ref.current!.getDraft().text, 'one');
	assert.ok(screen.getByText('report.txt'));
	update({ threadId: 'two' });
	assert.deepEqual(content(ref.current!), { text: '', attachments: [] });
	act(() => void ref.current!.setDraft({ text: 'two', attachments: [image] }));
	update({ threadId: 'one' });
	assert.equal(box().value, 'one');
	assert.equal(ref.current!.getDraft().attachments.length, 2);
	act(() => void fireEvent.click(view.container.querySelector('.semi-tag-close')!));
	assert.equal(ref.current!.getDraft().attachments.length, 1);
	await send();
	assert.deepEqual(sent[0].attachments, [image]);
	assert.deepEqual(content(ref.current!), { text: '', attachments: [] });
	update({ threadId: 'two' });
	assert.equal(box().value, 'two');
	assert.equal(ref.current!.getDraft().attachments.length, 1);
});
test('failed sending keeps the complete draft and retry id, including uploads completed before a thread switch', async () => {
	let fail = true;
	let uploads = 0;
	const local = new File(['data'], 'local.txt');
	const calls: ChatSendPayload[] = [];
	const { ref, update } = setup({
		upload: async () => {
			uploads++;
			return remote;
		},
		onSend: async (p) => {
			calls.push(p);
			if (fail) throw new Error('failed');
		},
	});
	act(() => void ref.current!.setDraft({ text: 'draft', attachments: [image, local] }));
	assert.equal(ref.current!.getDraft().attachments[1], local);
	await send();
	assert.deepEqual(content(ref.current!), { text: 'draft', attachments: [image, remote] });
	update({ threadId: 'two' });
	update({ threadId: 'one' });
	fail = false;
	await send();
	assert.equal(uploads, 1);
	assert.equal(calls[0].requestId, calls[1].requestId);
	assert.deepEqual(calls[1].attachments, [image, remote]);
	assert.equal(box().value, '');
});
for (const failure of [false, true])
	test(`replacing during a send keeps the new draft when the old result ${failure ? 'rejects' : 'resolves'}`, async () => {
		const old = pending<unknown>();
		const next = pending<unknown>();
		let calls = 0;
		const { ref } = setup({ onSend: () => (++calls === 1 ? old.promise : next.promise) });
		act(() => void ref.current!.setDraft({ text: 'old', attachments: [remote] }));
		await send();
		act(() => void ref.current!.setDraft({ text: 'new', attachments: [image] }));
		await send();
		await act(async () => (failure ? old.reject(new Error('old failure')) : old.resolve(undefined)));
		assert.equal(box().value, 'new');
		assert.equal(box().disabled, true);
		assert.ok(!screen.queryByText('old failure'));
		await act(async () => next.reject(new Error('new failure')));
		assert.equal(box().disabled, false);
		assert.equal(box().value, 'new');
		assert.deepEqual(ref.current!.getDraft().attachments, [image]);
	});
test('text changes during sending and a returned active thread are not cleared by stale results', async () => {
	const old = pending<unknown>();
	const { ref, update } = setup({ onSend: () => old.promise });
	act(() => ref.current!.setText('old'));
	await send();
	act(() => ref.current!.setText('changed'));
	update({ threadId: 'two' });
	update({ threadId: 'one' });
	await act(async () => old.resolve(undefined));
	assert.equal(box().value, 'changed');
});
test('an unchanged returned active thread is cleared when its old send resolves', async () => {
	const old = pending<unknown>();
	const { ref, update } = setup({ onSend: () => old.promise });
	act(() => void ref.current!.setDraft({ text: 'old', attachments: [remote] }));
	await send();
	update({ threadId: 'two' });
	update({ threadId: 'one' });
	await act(async () => old.resolve(undefined));
	assert.deepEqual(content(ref.current!), { text: '', attachments: [] });
	assert.equal(box().value, '');
});
for (const failure of [false, true])
	test(`replacement aborts uploads, releases previews and ignores a late ${failure ? 'rejection' : 'completion'}`, async () => {
		const create = mock.method(URL, 'createObjectURL', () => 'blob:local');
		const revoked: string[] = [];
		const revoke = mock.method(URL, 'revokeObjectURL', (url: string) => void revoked.push(url));
		try {
			const old = pending<typeof remote>();
			let signal: AbortSignal | undefined;
			const local = new File(['png'], 'local.png', { type: 'image/png' });
			const { ref, sent } = setup({
				upload: (_, s) => {
					signal = s;
					return old.promise;
				},
			});
			act(() => void ref.current!.setDraft({ text: 'old', attachments: [local] }));
			await send();
			act(() => void ref.current!.setDraft({ text: 'new', attachments: [remote] }));
			assert.equal(signal?.aborted, true);
			assert.deepEqual(revoked, ['blob:local']);
			assert.equal(box().disabled, false);
			await act(async () => (failure ? old.reject(new Error('stale')) : old.resolve(remote)));
			assert.equal(sent.length, 0);
			assert.equal(box().value, 'new');
			assert.ok(!screen.queryByText('stale'));
			await send();
			assert.deepEqual(sent[0].attachments, [remote]);
		} finally {
			create.mock.restore();
			revoke.mock.restore();
		}
	});
test('restored drafts retain IME safety and Tab reaches actual send controls', async () => {
	const { ref, sent } = setup();
	const user = userEvent.setup();
	act(() => {
		ref.current!.setDraft({ text: '中文', attachments: [remote] });
		ref.current!.focus();
	});
	act(() => {
		fireEvent.compositionStart(box());
		fireEvent.keyDown(box(), { key: 'Enter', isComposing: true });
		fireEvent.compositionEnd(box());
	});
	assert.equal(sent.length, 0);
	await act(async () => user.tab());
	assert.ok(document.activeElement === screen.getByRole('button', { name: '发送' }));
	await act(async () => user.tab({ shift: true }));
	assert.ok(document.activeElement === box());
	await send();
	assert.equal(sent.length, 1);
});

test('conditional draft replacement rejects changed threads, edits and stale handles without losing content', () => {
	const { ref, update } = setup();
	const original = ref.current!;
	const snapshot = original.getDraft();
	update({ threadId: 'two' });
	let replaced = true;
	act(() => {
		replaced = ref.current!.setDraft({ text: 'recalled', attachments: [remote] }, snapshot);
	});
	assert.equal(replaced, false);
	assert.equal(box().value, '');
	act(() => {
		replaced = original.setDraft({ text: 'stale', attachments: [] });
	});
	assert.equal(replaced, false);
	update({ threadId: 'one' });
	act(() => {
		ref.current!.setText('new');
		ref.current!.setText('');
	});
	act(() => {
		replaced = ref.current!.setDraft({ text: 'recalled', attachments: [remote] }, snapshot);
	});
	assert.equal(replaced, false, 'even edit and clear advances the revision');
	const current = ref.current!.getDraft();
	act(() => {
		replaced = ref.current!.setDraft({ text: 'recalled', attachments: [remote] }, current);
	});
	assert.equal(replaced, true);
	assert.equal(box().value, 'recalled');
	assert.equal(ref.current!.getDraft().threadId, 'one');
});

test('an unmounted handle still reads its final snapshot for host persistence but rejects writes', () => {
	const { ref, view } = setup();
	act(() => void ref.current!.setDraft({ text: 'persist', attachments: [remote] }));
	const handle = ref.current!;
	const snapshot = handle.getDraft();
	view.unmount();
	assert.deepEqual(handle.getDraft(), snapshot);
	assert.equal(handle.setDraft({ text: 'ignored', attachments: [] }, snapshot), false);
	assert.deepEqual(handle.getDraft(), snapshot);
});
