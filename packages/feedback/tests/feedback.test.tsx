import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { Form, Toast } from '@douyinfe/semi-ui';
import { Dialog, FormDialog, notify } from '../src/index.js';
afterEach(() => {
	cleanup();
	Toast.destroyAll();
});
const click = (label: string) => fireEvent.click(screen.getByText(label).closest('button')!);
const modalWidth = () => (document.querySelector('.semi-modal-content')?.parentElement as HTMLElement).style.width;
/** Replace Toast.error while `run` executes and return the contents shown. */
async function errors(run: () => Promise<void>) {
	const shown: unknown[] = [];
	const original = Toast.error;
	Toast.error = ((opts: { content: unknown }) => shown.push(opts.content)) as never;
	try {
		await run();
	} finally {
		Toast.error = original;
	}
	return shown;
}
const flush = () => act(async () => {});

test('notify uses fixed durations and derives error text from an Error', () => {
	const calls: [string, Record<string, unknown>][] = [];
	const original = { ...Toast };
	for (const kind of ['success', 'info', 'warning', 'error'] as const)
		Toast[kind] = ((opts: Record<string, unknown>) => calls.push([kind, opts])) as never;
	try {
		notify.success('已保存');
		notify.info('已刷新');
		notify.warning('已跳过 2 条');
		notify.error(new Error('网络错误'));
		notify.error('保存失败');
		notify.error(new Error(''));
	} finally {
		Object.assign(Toast, original);
	}
	assert.deepEqual(calls, [
		['success', { content: '已保存', duration: 2 }],
		['info', { content: '已刷新', duration: 3 }],
		['warning', { content: '已跳过 2 条', duration: 4 }],
		['error', { content: '网络错误', duration: 5, showClose: true }],
		['error', { content: '保存失败', duration: 5, showClose: true }],
		['error', { content: '操作失败', duration: 5, showClose: true }],
	]);
});

test('Dialog closes after a successful onOk, shows loading, and honors width presets', async () => {
	let finish = () => {};
	let closed = 0;
	const view = render(
		<Dialog
			visible
			title="标题"
			width="large"
			onOk={() => new Promise<void>((resolve) => (finish = resolve))}
			onClose={() => closed++}
		>
			内容
		</Dialog>,
	);
	assert.equal(modalWidth(), '800px');
	view.rerender(
		<Dialog visible title="标题" width="medium" onClose={() => {}}>
			内容
		</Dialog>,
	);
	assert.equal(modalWidth(), '640px');
	view.rerender(
		<Dialog visible title="标题" onOk={() => new Promise<void>((r) => (finish = r))} onClose={() => closed++}>
			内容
		</Dialog>,
	);
	assert.equal(modalWidth(), '480px');
	click('确定');
	await flush();
	assert.ok(screen.getByText('确定').closest('button')!.className.includes('loading'));
	await act(async () => finish());
	assert.equal(closed, 1);
});

test('Dialog stays open and reports a rejected onOk with an error toast; false keeps it silently open', async () => {
	let closed = 0;
	let outcome: 'reject' | 'false' = 'reject';
	render(
		<Dialog
			visible
			title="标题"
			onOk={() => (outcome === 'reject' ? Promise.reject(new Error('保存失败')) : false)}
			onClose={() => closed++}
		>
			内容
		</Dialog>,
	);
	assert.deepEqual(
		await errors(async () => {
			click('确定');
			await flush();
		}),
		['保存失败'],
	);
	assert.equal(closed, 0);
	outcome = 'false';
	click('确定');
	await flush();
	assert.equal(closed, 0);
	click('取消');
	assert.equal(closed, 1);
});

test('Dialog disables the confirm button with okDisabled', () => {
	render(
		<Dialog visible title="标题" okDisabled onClose={() => {}}>
			内容
		</Dialog>,
	);
	assert.equal((screen.getByText('确定').closest('button') as HTMLButtonElement).disabled, true);
});

test('FormDialog lays out rows, sizes the dialog by the widest row and submits validated values', async () => {
	const submitted: unknown[] = [];
	let closed = 0;
	const view = render(
		<FormDialog<{ title: string; owner?: string }>
			visible
			title="新建"
			initValues={{ owner: '林溪' }}
			onSubmit={(values) => void submitted.push(values)}
			onClose={() => closed++}
		>
			<FormDialog.Row>
				<Form.Input field="owner" label="负责人" />
				<Form.Input field="score" label="评分" />
				<Form.Input field="kind" label="分类" />
			</FormDialog.Row>
			<Form.Input field="title" label="标题" rules={[{ required: true, message: '请输入标题' }]} />
		</FormDialog>,
	);
	assert.equal(modalWidth(), '800px');
	const row = document.querySelector('.axc-form-row') as HTMLElement;
	assert.equal(row.style.gridTemplateColumns, 'repeat(3, minmax(0, 1fr))');
	const title = () => screen.getByRole('textbox', { name: /标题/ });
	const field = () => title().closest('.axc-form-field') as HTMLElement;
	assert.equal(
		field().querySelector('.axc-form-required')?.textContent,
		'*',
		'the required star sits before the label',
	);
	const height = field().getBoundingClientRect().height;
	click('确定');
	await waitFor(() =>
		assert.equal(title().closest('.semi-input-wrapper')?.classList.contains('semi-input-wrapper-error'), true),
	);
	assert.equal(screen.queryByText('请输入标题'), null, 'no message row is added');
	assert.equal(field().getBoundingClientRect().height, height);
	// Semi opens a hover tooltip after a short delay.
	await act(async () => {
		fireEvent.mouseEnter(field());
		await new Promise((resolve) => setTimeout(resolve, 150));
	});
	assert.ok(screen.getByText('请输入标题'), 'the message appears in a tooltip');
	fireEvent.mouseLeave(field());
	assert.equal(submitted.length, 0);
	assert.equal(closed, 0);
	fireEvent.change(screen.getByRole('textbox', { name: /标题/ }), { target: { value: '文档' } });
	click('确定');
	await waitFor(() => assert.equal(closed, 1));
	assert.deepEqual(submitted, [{ owner: '林溪', title: '文档' }]);
	view.rerender(
		<FormDialog visible title="新建" onSubmit={() => {}} onClose={() => {}}>
			<Form.Input field="a" label="A" />
		</FormDialog>,
	);
	assert.equal(modalWidth(), '480px');
	view.rerender(
		<FormDialog visible title="新建" width="medium" onSubmit={() => {}} onClose={() => {}}>
			<FormDialog.Row>
				<Form.Input field="a" label="A" />
				<Form.Input field="b" label="B" />
			</FormDialog.Row>
		</FormDialog>,
	);
	assert.equal(modalWidth(), '640px');
});

test('FormDialog reports a rejected onSubmit and rejects rows with the wrong number of fields', async () => {
	render(
		<FormDialog visible title="新建" onSubmit={() => Promise.reject(new Error('提交失败'))} onClose={() => {}}>
			<FormDialog.Row>
				<Form.Input field="a" label="A" />
				<Form.Input field="b" label="B" />
			</FormDialog.Row>
		</FormDialog>,
	);
	assert.deepEqual(
		await errors(async () => {
			click('确定');
			await waitFor(() => assert.ok(document.querySelector('.semi-button-loading') === null));
			await flush();
		}),
		['提交失败'],
	);
	cleanup();
	const quiet = console.error;
	console.error = () => {};
	try {
		assert.throws(
			() =>
				render(
					<FormDialog visible title="x" onSubmit={() => {}} onClose={() => {}}>
						<FormDialog.Row>
							<Form.Input field="a" />
						</FormDialog.Row>
					</FormDialog>,
				),
			/2 or 3 fields/,
		);
	} finally {
		console.error = quiet;
	}
});
