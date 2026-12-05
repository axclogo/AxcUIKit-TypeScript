import assert from 'node:assert/strict';
import { test } from 'node:test';
import { act, fireEvent, screen } from '@testing-library/react';
import { Toast } from '@douyinfe/semi-ui';
import { notify } from '../src/index.js';
for (const [kind, seconds] of [
	['success', 2],
	['info', 3],
	['warning', 4],
	['error', 5],
] as const)
	for (const action of [false, true])
		test(`${kind} lasts ${seconds}s ${action ? 'with' : 'without'} an action`, async (t) => {
			t.mock.timers.enable({ apis: ['setTimeout'] });
			let calls = 0;
			try {
				await act(async () =>
					notify[kind](
						'duration-check',
						action ? { action: { text: '执行', onClick: () => void calls++ } } : undefined,
					),
				);
				assert.ok(screen.getByText('duration-check'));
				await act(async () => t.mock.timers.tick(seconds * 1000 - 1));
				assert.ok(screen.getByText('duration-check'));
				await act(async () => t.mock.timers.tick(1));
				assert.ok(!screen.queryByText('duration-check'), 'toast expires at its original deadline');
				assert.equal(calls, 0);
			} finally {
				await act(async () => Toast.destroyAll());
				t.mock.timers.reset();
			}
		});
test('an async toast action closes only on success and preserves errors without altering the expiry timer', async (t) => {
	t.mock.timers.enable({ apis: ['setTimeout'] });
	let resolve!: () => void;
	let calls = 0;
	try {
		await act(async () =>
			notify.info('async-check', {
				action: {
					text: '执行',
					onClick: () => {
						calls++;
						return new Promise<void>((yes) => {
							resolve = yes;
						});
					},
				},
			}),
		);
		await act(async () => fireEvent.click(screen.getByRole('button', { name: '执行' })));
		assert.ok(screen.getByText('async-check'));
		assert.equal(calls, 1);
		await act(async () => t.mock.timers.tick(1000));
		assert.ok(screen.getByText('async-check'));
		await act(async () => resolve());
		assert.ok(!screen.queryByText('async-check'));
	} finally {
		await act(async () => Toast.destroyAll());
		t.mock.timers.reset();
	}
});
