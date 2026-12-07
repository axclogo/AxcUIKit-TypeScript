import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { Modal } from '@douyinfe/semi-ui';
import { BaseTable, DataCrudTable, DataTreeTable } from '../src/index.js';
import type { TableAction } from '../src/index.js';
afterEach(() => {
	Modal.destroyAll();
	cleanup();
	// Dialogs and popups finish their exit animation asynchronously; drop what is left so tests stay independent.
	document.querySelectorAll('.semi-portal').forEach((node) => node.remove());
});
type Row = { id: number };
const props = { rows: [{ id: 1 }, { id: 2 }], rowKey: 'id' as const, columns: [{ key: 'id' }] };
const noop = () => {};
function pending() {
	let resolve!: () => void;
	let reject!: (reason: unknown) => void;
	const promise = new Promise<void>((yes, no) => {
		resolve = yes;
		reject = no;
	});
	return { promise, resolve, reject };
}
async function openMore(v: ReturnType<typeof render>, index = 0) {
	await act(async () => {
		fireEvent.click(v.getAllByRole('button', { name: '更多' })[index]);
	});
}
/** The newest dialog button: Modal buttons are named in English by Semi, Popconfirm buttons by their Chinese text. */
const dialogButton = (name: 'cancel' | 'confirm') =>
	screen.getAllByRole('button', { name: name === 'cancel' ? /^(cancel|取消)$/ : /^(confirm|确定)$/ }).at(-1)!;
const press = async (button: HTMLElement) =>
	act(async () => {
		fireEvent.click(button);
	});
test('overflow menu items run their action with the row and skip disabled items', async () => {
	const calls: string[] = [];
	const actions: TableAction<Row>[] = [
		{ key: 'inline', label: '行内', onClick: noop },
		{ key: 'edit', label: (r) => '编辑' + r.id, icon: <i />, onClick: (r) => void calls.push('edit' + r.id) },
		{ key: 'lock', label: '锁定', disabled: (r) => r.id === 1, onClick: (r) => void calls.push('lock' + r.id) },
		{ key: 'off', label: '停用', disabled: true, onClick: (r) => void calls.push('off' + r.id) },
		{ key: 'gone', label: '隐藏', visible: () => false, onClick: noop },
	];
	const v = render(<BaseTable {...props} onActionError={noop} actions={actions} actionOverflow={1} />);
	assert.equal(v.queryByText('隐藏'), null);
	await openMore(v);
	await press(await screen.findByText('编辑1'));
	await openMore(v);
	await press(await screen.findByText('锁定'));
	await openMore(v);
	await press(await screen.findByText('停用'));
	assert.deepEqual(calls, ['edit1']);
	await openMore(v, 1);
	await press(await screen.findByText('编辑2'));
	await openMore(v, 1);
	const lock = (await screen.findAllByText('锁定')).at(-1)!;
	await press(lock);
	assert.deepEqual(calls, ['edit1', 'edit2', 'lock2']);
});
test('a confirmed overflow action runs after approval and not after cancel', async () => {
	let runs = 0;
	const v = render(
		<BaseTable
			{...props}
			onActionError={noop}
			actionOverflow={0}
			actions={[
				{
					key: 'drop',
					label: '删除',
					type: 'danger',
					confirm: (r) => '删除 ' + r.id + '？',
					confirmTitle: '确认删除',
					onClick: () => void runs++,
				},
				{ key: 'plain', label: '普通', confirm: '继续？', onClick: () => void runs++ },
			]}
		/>,
	);
	await openMore(v);
	await press(await screen.findByText('删除'));
	assert.ok(await screen.findByText('确认删除'));
	assert.ok(screen.getByText('删除 1？'));
	await press(dialogButton('cancel'));
	assert.equal(runs, 0);
	await openMore(v);
	await press(await screen.findByText('普通'));
	assert.ok(await screen.findByText('继续？'));
	await press(dialogButton('confirm'));
	assert.equal(runs, 1);
});
test('an overflow action that rejects reports to onActionError', async () => {
	const failure = Error('nope');
	const seen: unknown[] = [];
	const v = render(
		<BaseTable
			{...props}
			onActionError={(e) => seen.push(e)}
			actionOverflow={0}
			actions={[{ key: 'x', label: '失败', onClick: () => Promise.reject(failure) }]}
		/>,
	);
	await openMore(v);
	await press(await screen.findByText('失败'));
	assert.deepEqual(seen, [failure]);
});
test('a cancelled inline confirmation does not run the action, and an approved one disables the button while pending', async () => {
	const job = pending();
	let runs = 0;
	const v = render(
		<BaseTable
			{...props}
			onActionError={noop}
			actions={[
				{
					key: 'go',
					label: '执行',
					confirm: '确定执行吗',
					confirmTitle: (r) => '执行 ' + r.id,
					type: 'danger',
					onClick: () => {
						runs++;
						return job.promise;
					},
				},
			]}
		/>,
	);
	const first = () => v.getAllByRole('button', { name: '执行' })[0];
	await press(first());
	assert.ok(await screen.findByText('执行 1'));
	await press(dialogButton('cancel'));
	assert.equal(runs, 0);
	await press(first());
	await press(dialogButton('confirm'));
	assert.equal(runs, 1);
	assert.equal(first().hasAttribute('disabled'), true);
	await act(async () => job.resolve());
	assert.equal(first().hasAttribute('disabled'), false);
});
test('disabled can be a boolean or a function and visible filters rows', () => {
	let runs = 0;
	const v = render(
		<BaseTable
			{...props}
			onActionError={noop}
			actions={[
				{ key: 'a', label: '甲', disabled: true, onClick: () => void runs++ },
				{ key: 'b', label: '乙', disabled: (r) => r.id === 2, onClick: () => void runs++ },
				{ key: 'c', label: '丙', visible: (r) => r.id === 2, onClick: noop },
			]}
		/>,
	);
	assert.equal(v.getAllByRole('button', { name: '丙' }).length, 1);
	for (const b of v.getAllByRole('button', { name: /甲|乙/ })) fireEvent.click(b);
	assert.equal(runs, 1);
	assert.deepEqual(
		v.getAllByRole('button', { name: '乙' }).map((b) => b.hasAttribute('disabled')),
		[false, true],
	);
});
test('an action that throws synchronously reaches onActionError and leaves the button usable', () => {
	const failure = Error('sync');
	const seen: unknown[] = [];
	const v = render(
		<BaseTable
			{...props}
			onActionError={(e) => seen.push(e)}
			actions={[
				{
					key: 'x',
					label: '抛出',
					onClick: () => {
						throw failure;
					},
				},
			]}
		/>,
	);
	const button = v.getAllByRole('button', { name: '抛出' })[0];
	fireEvent.click(button);
	fireEvent.click(button);
	assert.deepEqual(seen, [failure, failure]);
	assert.equal(button.hasAttribute('disabled'), false);
});
test('actions need onActionError and icon-only actions need an icon, also for batch actions', () => {
	const action: TableAction<Row> = { key: 'x', label: 'X', onClick: noop };
	assert.throws(() => render(<BaseTable {...props} actions={[action]} />), {
		name: 'TypeError',
		message: 'actions require onActionError',
	});
	assert.throws(() => render(<BaseTable {...props} onActionError={noop} actions={[{ ...action, iconOnly: true }]} />), {
		name: 'TypeError',
		message: 'iconOnly action requires icon: x',
	});
	assert.throws(
		() =>
			render(
				<DataCrudTable
					{...props}
					selection={{}}
					onActionError={noop}
					batchActions={[{ key: 'b', label: 'B', iconOnly: true, onClick: noop }]}
				/>,
			),
		{ name: 'TypeError', message: 'iconOnly action requires icon: b' },
	);
});
test('icon-only actions with a function icon and a non-string label use the key as accessible name', () => {
	const v = render(
		<BaseTable
			{...props}
			onActionError={noop}
			actions={[
				{ key: 'view', label: <b>看</b>, icon: (r) => <i data-testid={'i' + r.id} />, iconOnly: true, onClick: noop },
			]}
		/>,
	);
	assert.equal(v.getAllByRole('button', { name: 'view' }).length, 2);
	assert.ok(v.getByTestId('i2'));
});
test('tree row actions receive the row itself with label, icon, confirm, visibility and disabled state mapped', async () => {
	type Node = { id: number; children?: Node[] };
	const seen: number[] = [];
	const v = render(
		<DataTreeTable<Node>
			nodes={[{ id: 1, children: [{ id: 2 }] }, { id: 3 }]}
			rowKey="id"
			childrenKey="children"
			columns={[{ key: 'id' }]}
			defaultExpandAll
			onActionError={noop}
			actions={[
				{
					key: 'open',
					label: (n) => '开' + n.id,
					icon: (n) => <i data-testid={'icon' + n.id} />,
					confirm: (n) => '确认开' + n.id,
					confirmTitle: (n) => '标题' + n.id,
					visible: (n) => n.id !== 3,
					disabled: (n) => n.id === 2,
					onClick: (n) => void seen.push(n.id),
				},
				{ key: 'all', label: '全部', disabled: true, onClick: noop },
				{ key: 'plain', label: '直接', onClick: (n) => void seen.push(n.id * 10) },
			]}
		/>,
	);
	assert.equal(v.queryByText('开3'), null);
	assert.ok(v.getByTestId('icon1'));
	assert.equal(v.getByRole('button', { name: '开2' }).hasAttribute('disabled'), true);
	await press(v.getByRole('button', { name: '开1' }));
	assert.ok(await screen.findByText('标题1'));
	assert.ok(screen.getByText('确认开1'));
	await press(dialogButton('confirm'));
	fireEvent.click(v.getAllByRole('button', { name: '直接' })[2]);
	assert.deepEqual(seen, [1, 30]);
	assert.equal(v.getAllByRole('button', { name: '全部' })[0].hasAttribute('disabled'), true);
});

test('confirmation wrappers do not add a tab stop around the real action button', async () => {
	const user = (await import('@testing-library/user-event')).default.setup();
	render(
		<BaseTable
			{...props}
			rows={[{ id: 1 }]}
			onActionError={noop}
			actions={[{ key: 'remove', label: '删除', confirm: '确认删除', onClick: noop }]}
		/>,
	);
	assert.equal(document.querySelector('.axc-table-action'), null);
	await act(async () => user.tab());
	assert.equal(document.activeElement, screen.getByRole('button', { name: '删除' }));
	await act(async () => user.keyboard('{Enter}'));
	assert.ok(screen.getByText('确认删除'));
});

for (const mode of ['inline', 'overflow', 'batch'] as const) {
	for (const asyncFailure of [false, true]) {
		test(`${mode} confirmation retains a ${asyncFailure ? 'rejected' : 'thrown'} action for retry without duplicate errors`, async () => {
			const { ActionButtons, BatchBar } = await import('../src/actions.js');
			const job = pending();
			const failure = Error('rejected action');
			const errors: unknown[] = [];
			let runs = 0;
			const action = {
				key: 'remove',
				label: '删除',
				confirm: '不可恢复',
				onClick: () => {
					runs++;
					if (runs > 1) return;
					if (asyncFailure) return job.promise;
					throw failure;
				},
			};
			const onError = (error: unknown) => errors.push(error);
			const view = render(
				mode === 'batch' ? (
					<BatchBar
						actions={[action]}
						context={{ selectedRowKeys: [1], selectedRows: [{ id: 1 }], selectedCount: 1, clearSelection: noop }}
						onError={onError}
					/>
				) : (
					<ActionButtons
						actions={[action]}
						item={{ id: 1 }}
						overflow={mode === 'overflow' ? 0 : undefined}
						onError={onError}
					/>
				),
			);
			const open = async () => {
				if (mode === 'overflow') await openMore(view);
				await press(await screen.findByText('删除'));
			};
			await open();
			await press(dialogButton('cancel'));
			assert.equal(runs, 0);
			await open();
			await press(dialogButton('confirm'));
			if (asyncFailure) {
				await press(dialogButton('confirm'));
				assert.equal(runs, 1);
				assert.ok(screen.getByText('不可恢复'));
				await act(async () => job.reject(failure));
			}
			assert.deepEqual(errors, [failure]);
			assert.ok(screen.getByText('不可恢复'));
			await press(dialogButton('confirm'));
			assert.equal(runs, 2);
			assert.deepEqual(errors, [failure]);
		});
	}
}
