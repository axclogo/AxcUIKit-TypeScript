import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';
import { createRef } from 'react';
import { cleanup, render, screen } from '@testing-library/react';
import { ChatComposer, type ChatComposerHandle, ChatQueue, ChatThread } from '../src/index.js';
import { ChatMarkdown } from '../src/markdown/index.js';

afterEach(cleanup);

const actors = [{ id: 'assistant', name: 'Assistant' }];

test('ChatThread forwards native div attributes, styles and its root ref', () => {
	const ref = createRef<HTMLDivElement>();
	render(
		<ChatThread
			ref={ref}
			id="thread"
			threadId="t1"
			messages={[]}
			actors={actors}
			className="host-thread"
			style={{ height: 320 }}
			data-host="thread"
		/>,
	);
	assert.equal(ref.current?.id, 'thread');
	assert.equal(ref.current?.dataset.host, 'thread');
	assert.equal(ref.current?.style.height, '320px');
	assert.equal(ref.current?.classList.contains('host-thread'), true);
});

test('ChatQueue forwards native div attributes, styles and its root ref', () => {
	const ref = createRef<HTMLDivElement>();
	render(
		<ChatQueue
			ref={ref}
			id="queue"
			items={[{ id: 'q1', text: 'Queued', mode: 'queue', status: 'pending' }]}
			actions={{}}
			className="host-queue"
			style={{ maxWidth: 280 }}
			tabIndex={0}
			data-host="queue"
		/>,
	);
	assert.equal(ref.current?.id, 'queue');
	assert.equal(ref.current?.dataset.host, 'queue');
	assert.equal(ref.current?.style.maxWidth, '280px');
	assert.equal(ref.current?.tabIndex, 0);
	assert.equal(ref.current?.classList.contains('host-queue'), true);
});

test('ChatMarkdown forwards native div attributes, styles and its root ref', () => {
	const ref = createRef<HTMLDivElement>();
	render(
		<ChatMarkdown
			ref={ref}
			id="markdown"
			text="**Hello**"
			className="host-markdown"
			style={{ maxWidth: 240 }}
			data-host="markdown"
		/>,
	);
	assert.equal(ref.current?.id, 'markdown');
	assert.equal(ref.current?.dataset.host, 'markdown');
	assert.equal(ref.current?.style.maxWidth, '240px');
	assert.equal(ref.current?.classList.contains('host-markdown'), true);
});

test('ChatComposer keeps its imperative handle separate from the native root ref', () => {
	const ref = createRef<HTMLDivElement>();
	const handle = createRef<ChatComposerHandle>();
	render(
		<ChatComposer
			ref={ref}
			handleRef={handle}
			id="composer"
			threadId="t1"
			running={false}
			sendModes={['send']}
			onSend={async () => undefined}
			className="host-composer"
			style={{ maxWidth: 260 }}
			data-host="composer"
		/>,
	);
	assert.equal(ref.current?.id, 'composer');
	assert.equal(ref.current?.dataset.host, 'composer');
	assert.equal(ref.current?.style.maxWidth, '260px');
	assert.equal(ref.current?.classList.contains('host-composer'), true);
	assert.equal(handle.current?.getDraft().threadId, 't1');
	assert.equal(screen.getByRole('textbox', { name: '消息' }).getAttribute('aria-busy'), null);
});
