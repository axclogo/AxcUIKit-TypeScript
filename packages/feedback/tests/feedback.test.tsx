import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import type React from 'react';
import userEvent from '@testing-library/user-event';
import { Button, Form, Input, Toast } from '@douyinfe/semi-ui';
import { CopyButton, Dialog, FormDialog, notify, useAsyncAction, useImeSafeEnter } from '../src/index.js';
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
		['success', { content: '已保存', duration: 2, showClose: false }],
		['info', { content: '已刷新', duration: 3, showClose: false }],
		['warning', { content: '已跳过 2 条', duration: 4, showClose: false }],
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
	assert.equal(screen.queryByRole('tooltip'), null, 'no tooltip is open before hover or focus');
	assert.equal(document.querySelector('.semi-form-field-error-message'), null, 'no visible message row is added');
	assert.equal(document.getElementById(title().getAttribute('aria-errormessage')!)?.textContent, '请输入标题');
	assert.equal(field().getBoundingClientRect().height, height);
	// Semi opens a hover tooltip after a short delay.
	await act(async () => {
		fireEvent.mouseEnter(field());
		await new Promise((resolve) => setTimeout(resolve, 150));
	});
	assert.ok(within(screen.getByRole('tooltip')).getByText('请输入标题'), 'the message appears in a tooltip');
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
			await waitFor(() =>
				assert.ok(document.querySelector('.semi-button-loading') === null, 'The submit button finishes loading'),
			);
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
test('Dialog without onOk closes on confirm and reports a non-Error rejection as text', async () => {
	let closed = 0;
	const view = render(
		<Dialog visible title="标题" onClose={() => closed++}>
			内容
		</Dialog>,
	);
	click('确定');
	await flush();
	assert.equal(closed, 1);
	view.rerender(
		<Dialog visible title="标题" onOk={() => Promise.reject('磁盘已满')} onClose={() => closed++}>
			内容
		</Dialog>,
	);
	assert.deepEqual(
		await errors(async () => {
			click('确定');
			await flush();
		}),
		['磁盘已满'],
	);
	assert.equal(closed, 1);
});
test('Dialog closes from the mask-less cancel button and hides content when not visible', () => {
	let closed = 0;
	const view = render(
		<Dialog visible={false} title="标题" onClose={() => closed++}>
			内容
		</Dialog>,
	);
	assert.equal(screen.queryByText('内容'), null);
	view.rerender(
		<Dialog visible title="标题" onClose={() => closed++}>
			内容
		</Dialog>,
	);
	click('取消');
	assert.equal(closed, 1);
});
test('FormDialog decorates label objects, required flags, natural-width controls and joins several messages', async () => {
	const submitted: unknown[] = [];
	render(
		<FormDialog<{ name: string; flag: boolean; note: string; plain: string; code: string }>
			visible
			title="编辑"
			initValues={{ flag: true }}
			onSubmit={(values) => void submitted.push(values)}
			onClose={() => {}}
		>
			{'说明文字'}
			<span>无字段的元素</span>
			<Form.Input field="name" label={{ text: '名称', extra: '附加' }} required />
			<Form.Switch field="flag" label="启用" style={{ marginLeft: 4 }} />
			<Form.Input field="note" rules={[{ required: false }]} />
			<Form.Input field="plain" label="普通" rules={[{ type: 'string', message: 'x' }]} />
			<Form.Input
				field="code"
				label="编码"
				rules={[
					{ required: true, message: '必填' },
					{ pattern: /^\d+$/, message: '必须是数字' },
				]}
			/>
		</FormDialog>,
	);
	assert.ok(screen.getByText('说明文字'));
	assert.ok(screen.getByText('无字段的元素'));
	const fields = Array.from(document.querySelectorAll('.axc-form-field'));
	assert.equal(fields.length, 5);
	const stars = fields.map((node) => node.querySelector('.axc-form-required') !== null);
	assert.deepEqual(stars, [true, false, false, false, true], 'only required fields get a star');
	assert.ok(screen.getByText('note'), 'a field without a label shows its field name');
	assert.ok(screen.getByText('名称'));
	assert.equal(fields[1]!.querySelector<HTMLElement>('.semi-switch')?.style.width, '', 'a switch keeps its size');
	assert.equal(fields[1]!.querySelector<HTMLElement>('.semi-switch')?.style.marginLeft, '4px');
	assert.equal(fields[0]!.querySelector<HTMLElement>('.semi-input-wrapper')?.style.width, '100%');
	click('确定');
	await waitFor(() =>
		assert.ok(document.querySelector('.semi-input-wrapper-error'), 'Invalid fields show the error state'),
	);
	fireEvent.change(screen.getByRole('textbox', { name: /编码/ }), { target: { value: 'ab' } });
	click('确定');
	await waitFor(() =>
		assert.ok(document.querySelector('.semi-input-wrapper-error'), 'Invalid fields show the error state'),
	);
	const code = fields[4] as HTMLElement;
	await act(async () => {
		fireEvent.mouseEnter(code);
		await new Promise((resolve) => setTimeout(resolve, 150));
	});
	assert.ok(within(screen.getByRole('tooltip')).getByText('必须是数字'));
	assert.deepEqual(submitted, []);
});
test('FormDialog shows the tooltip on focus, accepts two-column rows and renders nothing when hidden', async () => {
	const view = render(
		<FormDialog visible title="新建" onSubmit={() => {}} onClose={() => {}}>
			<FormDialog.Row>
				<Form.Input field="a" label="A" rules={[{ required: true, message: '请填写 A' }]} />
				<Form.Input field="b" label="B" />
			</FormDialog.Row>
		</FormDialog>,
	);
	assert.equal(modalWidth(), '640px');
	click('确定');
	await waitFor(() =>
		assert.ok(document.querySelector('.semi-input-wrapper-error'), 'Invalid fields show the error state'),
	);
	const input = screen.getByRole('textbox', { name: /A/ });
	await act(async () => {
		fireEvent.focus(input);
		await new Promise((resolve) => setTimeout(resolve, 150));
	});
	assert.ok(within(screen.getByRole('tooltip')).getByText('请填写 A'));
	fireEvent.blur(input);
	view.rerender(
		<FormDialog visible={false} title="新建" onSubmit={() => {}} onClose={() => {}}>
			<Form.Input field="a" label="A" />
		</FormDialog>,
	);
	assert.equal(document.querySelector('.axc-form-field'), null);
});
test('FormDialog rejects a row with more than three fields and supports okDisabled', () => {
	const quiet = console.error;
	console.error = () => {};
	try {
		assert.throws(
			() =>
				render(
					<FormDialog visible title="x" onSubmit={() => {}} onClose={() => {}}>
						<FormDialog.Row>
							<Form.Input field="a" />
							<Form.Input field="b" />
							<Form.Input field="c" />
							<Form.Input field="d" />
						</FormDialog.Row>
					</FormDialog>,
				),
			/received 4/,
		);
	} finally {
		console.error = quiet;
	}
	cleanup();
	render(
		<FormDialog visible title="x" okDisabled onSubmit={() => {}} onClose={() => {}}>
			<Form.Input field="a" />
		</FormDialog>,
	);
	assert.equal((screen.getByText('确定').closest('button') as HTMLButtonElement).disabled, true);
});

test('Dialog takes a danger confirm button and custom button texts', () => {
	render(<Dialog visible title="删除" okType="danger" okText="删除" cancelText="保留" onClose={() => {}} />);
	assert.ok(document.querySelector('.semi-button-danger'));
	assert.ok(screen.getByText('删除', { selector: '.semi-button-content' }));
	assert.ok(screen.getByText('保留'));
});
/** Replace one Toast method while `run` executes and return the contents shown. */
async function toasts(kind: 'success' | 'error', run: () => Promise<void>) {
	const shown: unknown[] = [];
	const original = Toast[kind];
	Toast[kind] = ((opts: { content: unknown }) => shown.push(opts.content)) as never;
	try {
		await run();
	} finally {
		Toast[kind] = original;
	}
	return shown;
}
test('CopyButton writes to the clipboard and reports success', async () => {
	const written: string[] = [];
	Object.defineProperty(navigator, 'clipboard', {
		configurable: true,
		value: { writeText: async (value: string) => void written.push(value) },
	});
	const shown = await toasts('success', async () => {
		render(<CopyButton text="abc" />);
		fireEvent.click(screen.getByRole('button', { name: '复制' }));
		await flush();
	});
	assert.deepEqual(written, ['abc']);
	assert.deepEqual(shown, ['已复制']);
});
test('CopyButton onCopy replaces the clipboard write and failures are reported', async () => {
	const received: string[] = [];
	const ok = await toasts('success', async () => {
		render(<CopyButton text="x" label="复制代码" onCopy={(value) => received.push(value)} />);
		fireEvent.click(screen.getByRole('button', { name: '复制代码' }));
		await flush();
	});
	assert.deepEqual(received, ['x']);
	assert.deepEqual(ok, ['已复制']);
	cleanup();
	const failed = await toasts('error', async () => {
		render(<CopyButton text="x" onCopy={() => Promise.reject(new Error('无权限'))} />);
		fireEvent.click(screen.getByRole('button', { name: '复制' }));
		await flush();
		cleanup();
		render(<CopyButton text="x" onCopy={() => Promise.reject('被拒绝')} />);
		fireEvent.click(screen.getByRole('button', { name: '复制' }));
		await flush();
	});
	assert.deepEqual(failed, ['无权限', '被拒绝']);
});
function Runner(props: { task: () => unknown; onError?: (error: unknown) => void; results: boolean[] }) {
	const { busy, run } = useAsyncAction(props.onError);
	return (
		<Button loading={busy} onClick={() => void run(props.task).then((ok) => props.results.push(ok))}>
			执行
		</Button>
	);
}
test('useAsyncAction loads while a promise is pending, ignores clicks meanwhile and resolves true', async () => {
	let finish!: () => void;
	let calls = 0;
	const results: boolean[] = [];
	render(
		<Runner
			results={results}
			task={() => {
				calls += 1;
				return new Promise<void>((resolve) => (finish = resolve));
			}}
		/>,
	);
	click('执行');
	await flush();
	const loading = () => screen.getByText('执行').closest('button')!.classList.contains('semi-button-loading');
	assert.ok(loading());
	click('执行');
	await act(async () => finish());
	await flush();
	assert.equal(calls, 1);
	assert.deepEqual(results, [false, true]);
	assert.ok(!loading());
});
test('useAsyncAction reports failures to onError, or as an error toast without it, and resolves false', async () => {
	const handled: unknown[] = [];
	const failure = new Error('保存失败');
	const results: boolean[] = [];
	render(<Runner results={results} onError={(error) => handled.push(error)} task={() => Promise.reject(failure)} />);
	click('执行');
	await flush();
	assert.deepEqual(handled, [failure]);
	cleanup();
	const shown = await errors(async () => {
		render(
			<Runner
				results={results}
				task={() => {
					throw new Error('网络中断');
				}}
			/>,
		);
		click('执行');
		await flush();
	});
	assert.deepEqual(shown, ['网络中断']);
	assert.deepEqual(results, [false, false]);
});
function Search(props: { onEnter: () => void }) {
	return <Input aria-label="搜索" {...useImeSafeEnter<HTMLInputElement>(props.onEnter)} />;
}
test('useImeSafeEnter ignores Enter while composing and Shift+Enter, and fires on a plain Enter', () => {
	let entered = 0;
	render(<Search onEnter={() => (entered += 1)} />);
	const input = screen.getByLabelText('搜索');
	fireEvent.compositionStart(input);
	fireEvent.keyDown(input, { key: 'Enter' });
	fireEvent.compositionEnd(input);
	fireEvent.keyDown(input, { key: 'Enter', isComposing: true });
	fireEvent.keyDown(input, { key: 'Enter', keyCode: 229 });
	fireEvent.keyDown(input, { key: 'Enter', shiftKey: true });
	fireEvent.keyDown(input, { key: 'a' });
	assert.equal(entered, 0);
	fireEvent.keyDown(input, { key: 'Enter' });
	assert.equal(entered, 1);
});
test('notify.error shows the string form of a thrown non-Error value', async () => {
	const shown = await errors(async () => notify.error(404));
	assert.deepEqual(shown, ['404']);
});
test('a closeOnly Dialog shows one 关闭 button that closes it, or a custom close text', () => {
	let closed = 0;
	const view = render(
		<Dialog visible closeOnly title="版本说明" onClose={() => (closed += 1)}>
			内容
		</Dialog>,
	);
	assert.equal(screen.queryByText('取消'), null);
	assert.equal(screen.queryByText('确定'), null);
	click('关闭');
	assert.equal(closed, 1);
	view.rerender(
		<Dialog visible closeOnly closeText="知道了" title="版本说明" onClose={() => (closed += 1)}>
			内容
		</Dialog>,
	);
	click('知道了');
	assert.equal(closed, 2);
});
/** Captures the options of every Toast call while `run` executes. */
type ToastCall = { kind: string; opts: Record<string, unknown> };
async function captureToasts(calls: ToastCall[], run: () => Promise<void>) {
	const original = { ...Toast };
	for (const kind of ['success', 'info', 'warning', 'error'] as const)
		Toast[kind] = ((opts: Record<string, unknown>) => {
			calls.push({ kind, opts });
			return 'toast-' + calls.length;
		}) as never;
	const closed: string[] = [];
	Toast.close = ((id: string) => void closed.push(id)) as never;
	try {
		await run();
	} finally {
		Object.assign(Toast, original);
	}
	return closed;
}
test('notify with an action renders its button, stays 6 seconds with a close button and closes after the action succeeds', async () => {
	let undone = 0;
	const calls: ToastCall[] = [];
	const closed = await captureToasts(calls, async () => {
		notify.success('已删除 3 条记录', { action: { text: '撤销', onClick: () => void (undone += 1) } });
		const { opts } = calls[0];
		assert.equal(opts.duration, 6);
		assert.equal(opts.showClose, true);
		render(<>{opts.content as React.ReactNode}</>);
		click('撤销');
		await flush();
	});
	assert.equal(undone, 1);
	assert.deepEqual(closed, ['toast-1']);
	assert.ok(screen.getByText('已删除 3 条记录'));
});
test('a failing notify action keeps the toast open and reports the error; error toasts keep 6 seconds with an action', async () => {
	const shown: unknown[] = [];
	const calls: ToastCall[] = [];
	const closed = await captureToasts(calls, async () => {
		notify.error(new Error('同步失败'), {
			action: { text: '重试', onClick: () => Promise.reject(new Error('仍然失败')) },
		});
		Toast.error = ((opts: { content: unknown }) => void shown.push(opts.content)) as never;
		render(<>{calls[0].opts.content as React.ReactNode}</>);
		click('重试');
		await flush();
	});
	assert.equal(calls[0].opts.duration, 6);
	assert.deepEqual(closed, []);
	assert.deepEqual(shown, ['仍然失败']);
});

for (const invalid of [false, true])
	test(`FormDialog tabs through actual controls in both directions (${invalid ? 'invalid' : 'valid'})`, async () => {
		const user = userEvent.setup();
		render(
			<FormDialog visible title="焦点检查" onSubmit={() => false} onClose={() => {}}>
				<Button size="small">起点</Button>
				<Form.Input
					field="title"
					id="document-title"
					label="标题"
					size="small"
					extraText="标题说明"
					suffix={<Button size="small">字段操作</Button>}
					rules={[{ required: true, message: '请输入标题' }]}
				/>
				<Form.Select field="category" label="分类" size="small" optionList={[{ value: 'design', label: '设计' }]} />
				<Form.Switch field="enabled" label="启用" size="small" />
				<Form.Input field="note" label="备注" size="small" />
				<Button size="small">终点</Button>
			</FormDialog>,
		);
		const input = screen.getByRole('textbox', { name: /标题/ });
		const suffix = screen.getByRole('button', { name: '字段操作' });
		const select = screen.getByRole('combobox');
		const toggle = screen.getByRole('switch');
		const note = screen.getByRole('textbox', { name: /备注/ });
		const start = screen.getByRole('button', { name: '起点' });
		const end = screen.getByRole('button', { name: '终点' });
		const wrapper = input.closest<HTMLElement>('.axc-form-field')!;
		if (invalid) {
			await act(async () => user.click(screen.getByText('确定').closest('button')!));
			await waitFor(() => assert.equal(input.getAttribute('aria-invalid'), 'true'));
			assert.equal(input.getAttribute('aria-errormessage'), 'document-title-errormessage');
			assert.equal(document.getElementById('document-title-errormessage')?.textContent, '请输入标题');
		}
		assert.equal(document.getElementById(input.getAttribute('aria-describedby')!)?.textContent, '标题说明');
		for (const field of document.querySelectorAll<HTMLElement>('.axc-form-field')) assert.equal(field.tabIndex, -1);
		await act(async () => user.click(start));
		for (const target of [input, suffix, select, toggle, note, end]) {
			await act(async () => user.tab());
			assert.equal(document.activeElement, target);
			if (invalid && (target === input || target === suffix))
				await waitFor(() => assert.ok(within(screen.getByRole('tooltip')).getByText('请输入标题')));
		}
		for (const target of [note, toggle, select, suffix, input, start]) {
			await act(async () => user.tab({ shift: true }));
			assert.equal(document.activeElement, target);
		}
		await waitFor(() => assert.equal(screen.queryByRole('tooltip'), null));
		if (invalid) {
			await act(async () => user.hover(wrapper));
			await waitFor(() => assert.ok(within(screen.getByRole('tooltip')).getByText('请输入标题')));
			await act(async () => user.unhover(wrapper));
			await waitFor(() => assert.equal(screen.queryByRole('tooltip'), null));
			await act(async () => user.click(input));
			await act(async () => user.type(input, '文档'));
			await waitFor(() => assert.equal(document.getElementById('document-title-errormessage'), null));
			assert.equal(document.activeElement, input, 'clearing validation preserves the focused input');
		}
	});
