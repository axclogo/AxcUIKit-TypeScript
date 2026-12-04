import assert from 'node:assert/strict';
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Button, Input } from '@douyinfe/semi-ui';
import type { ReactNode } from 'react';
/** Exercise a real Semi control group as its validation message appears and clears. */
export async function checkHintFocus(hint: (invalid: boolean, children: ReactNode) => ReactNode) {
	const user = userEvent.setup();
	const fixture = (invalid: boolean) => (
		<>
			<Button size="small">起点</Button>
			{hint(
				invalid,
				<>
					<Input size="small" aria-label="字段" />
					<Button size="small">内部操作</Button>
				</>,
			)}
			<Button size="small">终点</Button>
		</>
	);
	const view = render(fixture(false));
	const input = screen.getByRole('textbox', { name: '字段' });
	const inside = screen.getByRole('button', { name: '内部操作' });
	await act(async () => user.click(screen.getByRole('button', { name: '起点' })));
	await act(async () => user.tab());
	assert.ok(document.activeElement === input, 'focus must reach the input');
	assert.ok(screen.queryByRole('tooltip') === null, 'tooltip must close');
	await act(async () => user.tab());
	assert.ok(document.activeElement === inside, 'focus must reach the inner button');
	await act(async () => user.tab({ shift: true }));
	assert.ok(document.activeElement === input, 'focus must reach the input');
	view.rerender(fixture(true));
	assert.ok(document.activeElement === input, 'validation must keep the actual input mounted');
	await waitFor(() => assert.ok(screen.getByRole('tooltip')));
	await act(async () => user.hover(input));
	await act(async () => user.unhover(input));
	assert.ok(screen.getByRole('tooltip'), 'mouse leave must not hide a focused error');
	await act(async () => user.tab());
	assert.ok(document.activeElement === inside, 'focus must reach the inner button');
	assert.ok(screen.getByRole('tooltip'), 'moving focus inside must retain the error');
	await act(async () => user.tab());
	assert.ok(document.activeElement === screen.getByRole('button', { name: '终点' }), 'focus must leave the group');
	await waitFor(() => assert.ok(screen.queryByRole('tooltip') === null, 'tooltip must close'));
	await act(async () => user.hover(input));
	await waitFor(() => assert.ok(screen.getByRole('tooltip')));
	await act(async () => user.unhover(input));
	await waitFor(() => assert.ok(screen.queryByRole('tooltip') === null, 'tooltip must close'));
	await act(async () => user.tab({ shift: true }));
	assert.ok(document.activeElement === inside, 'focus must reach the inner button');
	await act(async () => user.tab({ shift: true }));
	assert.ok(document.activeElement === input, 'focus must reach the input');
	view.rerender(fixture(false));
	await waitFor(() => assert.ok(screen.queryByRole('tooltip') === null, 'tooltip must close'));
	assert.ok(document.activeElement === input, 'focus must reach the input');
	await act(async () => user.tab({ shift: true }));
	assert.ok(
		document.activeElement === screen.getByRole('button', { name: '起点' }),
		'reverse focus must leave the group',
	);
}
