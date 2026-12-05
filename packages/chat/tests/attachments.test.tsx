import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';
import { act, cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AttachmentList } from '../src/internal/attachments.js';
afterEach(cleanup);
for (const removable of [false, true])
	test(`long attachment names are readable by keyboard ${removable ? 'and removable' : 'without removal'}`, async () => {
		const name = '项目评审记录_' + 'very_long_name_'.repeat(20) + '.txt';
		let removed = '';
		const user = userEvent.setup();
		render(
			<AttachmentList
				items={[{ key: 'file', name }]}
				onRemove={
					removable
						? (key) => {
								removed = key;
							}
						: undefined
				}
			/>,
		);
		await act(async () => user.tab());
		assert.equal(document.activeElement?.getAttribute('aria-label'), name);
		await waitFor(() => assert.equal(screen.getByRole('tooltip').textContent, name));
		if (removable) {
			await act(async () => user.keyboard('{Delete}'));
			assert.equal(removed, 'file');
		}
	});
