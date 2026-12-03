import assert from 'node:assert/strict';
import { test } from 'node:test';
import { act, cleanup, render, screen } from '@testing-library/react';
import { ChatThread } from '../../chat/src/index.js';
import { installGeometry } from '../src/index.js';
test('public geometry renders ChatThread and restores exact descriptors', async () => {
	const names = ['clientHeight', 'scrollHeight', 'scrollTop', 'offsetHeight', 'scrollTo'];
	const before = names.map((name) => Object.getOwnPropertyDescriptor(HTMLElement.prototype, name));
	const geometry = installGeometry({ viewport: 600, itemHeight: () => 100 });
	try {
		render(
			<ChatThread
				threadId="t"
				actors={[{ id: 'a', name: '测试者' }]}
				messages={[
					{ id: 'm', actorId: 'a', role: 'assistant', createdAt: '2026-01-01T00:00:00Z', status: 'done', parts: [] },
				]}
				running={false}
				sendModes={['send']}
			/>,
		);
		assert.ok(screen.getByText('测试者'));
		const plain = document.createElement('div');
		assert.equal(plain.clientHeight, 0);
		assert.equal(plain.scrollHeight, 0);
		assert.equal(plain.offsetHeight, 0);
		assert.equal(geometry.top(plain), 0);
		const scroller = screen.getByRole('log');
		await act(async () => geometry.scrollTo(scroller, 100));
		assert.equal(geometry.top(scroller), 0);
		await act(async () => scroller.scrollTo({}));
		await act(async () => {
			plain.scrollTop = 40;
		});
		assert.equal(plain.scrollTop, 0);
	} finally {
		cleanup();
		geometry.restore();
	}
	assert.deepEqual(
		names.map((name) => Object.getOwnPropertyDescriptor(HTMLElement.prototype, name)),
		before,
	);
});
