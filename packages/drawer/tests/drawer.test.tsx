import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';
import { createRef, useState } from 'react';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { SideSheet } from '@douyinfe/semi-ui';
import { Dialog } from '@axclogo/uikit/feedback';
import { ImagePreview } from '@axclogo/uikit/overlay';
import { Drawer } from '../src/index.js';
afterEach(cleanup);
const props = { size: 'medium' as const, title: '报告', onClose: () => {} };
test('the close button requests closure and the drawer stays controlled', () => {
	let requests = 0;
	render(
		<Drawer {...props} open onClose={() => requests++} footer={<span>页脚</span>}>
			详情
		</Drawer>,
	);
	assert.ok(screen.getByText('详情'));
	assert.ok(screen.getByText('页脚'));
	fireEvent.click(document.querySelector('.semi-sidesheet-close')!);
	assert.equal(requests, 1);
	assert.ok(screen.getByText('详情'));
});
test('Escape and a mask click request closure', () => {
	let requests = 0;
	render(
		<Drawer {...props} open onClose={() => requests++}>
			详情
		</Drawer>,
	);
	fireEvent.keyDown(document.body, { key: 'Escape', keyCode: 27 });
	fireEvent.click(document.querySelector('.semi-sidesheet-mask')!);
	assert.equal(requests, 2);
});
test('closeOnEsc and maskClosable can be turned off', () => {
	const calls: string[] = [];
	render(
		<Drawer {...props} open closeOnEsc={false} maskClosable={false} onClose={() => calls.push('outer')}>
			详情
		</Drawer>,
	);
	fireEvent.keyDown(document.body, { key: 'Escape', keyCode: 27 });
	fireEvent.click(document.querySelector('.semi-sidesheet-mask')!);
	assert.deepEqual(calls, []);
});
test('host widths replace the default size steps', () => {
	render(
		<Drawer {...props} open widths={{ medium: 555 }}>
			详情
		</Drawer>,
	);
	const inner = document.querySelector('.semi-sidesheet-inner') as HTMLElement;
	assert.equal(inner.style.width, '555px');
	assert.equal(inner.style.overflow, 'hidden');
});
test('header actions render beside the title and a false footer renders none', () => {
	render(
		<Drawer {...props} open headerActions={<span>历史</span>} footer={false}>
			内容
		</Drawer>,
	);
	assert.ok(screen.getByText('历史'));
	assert.equal(document.querySelector('.semi-sidesheet-footer'), null);
});
test('afterClose runs once after an accepted exit', async () => {
	let exits = 0;
	const drawer = (open: boolean) => (
		<Drawer {...props} open={open} afterClose={() => exits++}>
			内容
		</Drawer>
	);
	const view = render(drawer(true));
	view.rerender(drawer(false));
	await new Promise((resolve) => setTimeout(resolve, 50));
	for (const node of document.querySelectorAll('.semi-sidesheet-inner, .semi-sidesheet-mask'))
		fireEvent.animationEnd(node);
	assert.equal(exits, 1);
});

for (const animation of ['slide', 'fade'] as const) {
	test(`the ${animation} animation drives the panel and notifies after the exit ends`, async () => {
		let exits = 0;
		const drawer = (open: boolean) => (
			<Drawer {...props} open={open} animation={animation} afterClose={() => exits++}>
				内容
			</Drawer>
		);
		const view = render(drawer(true));
		const inner = () => document.querySelector('.semi-sidesheet-inner') as HTMLElement;
		const mask = () => document.querySelector('.semi-sidesheet-mask') as HTMLElement;
		assert.equal(inner().style.animationName, `axc-drawer-${animation === 'fade' ? 'fade' : 'right'}-in`);
		assert.equal(inner().style.animationDuration, '200ms');
		assert.equal(inner().style.animationTimingFunction, 'cubic-bezier(0.16, 1, 0.3, 1)');
		assert.equal(mask().style.animationName, 'axc-drawer-fade-in');
		view.rerender(drawer(false));
		assert.equal(inner().style.animationName, `axc-drawer-${animation === 'fade' ? 'fade' : 'right'}-out`);
		assert.equal(inner().style.animationDuration, '160ms');
		assert.equal(mask().style.animationName, 'axc-drawer-fade-out');
		assert.equal(exits, 0);
		await new Promise((resolve) => setTimeout(resolve, 50));
		assert.equal(exits, 1);
	});
}
test('size defaults to medium and public SideSheet capabilities and style overrides are forwarded', () => {
	const view = render(
		<Drawer
			open
			title="详情"
			onClose={() => {}}
			zIndex={4321}
			getPopupContainer={() => document.body}
			placement="left"
			bodyStyle={{ padding: 7 }}
			headerStyle={{ color: 'red' }}
			style={{ backgroundColor: 'black' }}
			className="host-drawer"
		>
			内容
		</Drawer>,
	);
	const inner = document.querySelector('.semi-sidesheet-inner') as HTMLElement;
	assert.ok(inner, 'the default size renders');
	assert.ok(inner.parentElement!.className.includes('host-drawer'));
	assert.equal((document.querySelector('.semi-portal') as HTMLElement).style.zIndex, '4321');
	assert.equal(inner.style.animationName, 'axc-drawer-left-in');
	assert.equal(inner.style.backgroundColor, 'black');
	assert.equal((document.querySelector('.semi-sidesheet-body') as HTMLElement).style.padding, '7px');
	assert.equal((document.querySelector('.semi-sidesheet-header') as HTMLElement).style.color, 'red');
	view.rerender(
		<Drawer open title="详情" onClose={() => {}} placement="bottom">
			内容
		</Drawer>,
	);
	assert.equal(
		(document.querySelector('.semi-sidesheet-inner') as HTMLElement).style.animationName,
		'axc-drawer-bottom-in',
	);
});

test('maskStyle merges with motion and host values take precedence', () => {
	render(
		<Drawer
			{...props}
			open
			maskStyle={{ backgroundColor: 'red', animationDuration: '750ms', animationName: 'host-mask-in' }}
		>
			内容
		</Drawer>,
	);
	const mask = document.querySelector('.semi-sidesheet-mask') as HTMLElement;
	assert.equal(mask.style.backgroundColor, 'red');
	assert.equal(mask.style.animationName, 'host-mask-in');
	assert.equal(mask.style.animationDuration, '750ms');
	assert.equal(mask.style.animationTimingFunction, 'cubic-bezier(0.16, 1, 0.3, 1)');
});

test('the typed ref exposes the Semi SideSheet instance and clears on unmount', () => {
	const ref = createRef<SideSheet>();
	const view = render(
		<Drawer {...props} open ref={ref}>
			内容
		</Drawer>,
	);
	assert.ok(ref.current instanceof SideSheet);
	assert.equal(ref.current.props.visible, true);
	view.unmount();
	assert.equal(ref.current, null);
});

test('the drawer motion is the host-selected animation whatever the system motion setting', () => {
	const original = window.matchMedia;
	Object.defineProperty(window, 'matchMedia', {
		configurable: true,
		value: () => ({ matches: true, addEventListener() {}, removeEventListener() {} }),
	});
	try {
		const view = render(
			<Drawer {...props} open>
				内容
			</Drawer>,
		);
		const inner = document.querySelector('.semi-sidesheet-inner') as HTMLElement;
		assert.equal(inner.style.animationName, 'axc-drawer-right-in');
		assert.equal(inner.style.animationDuration, '200ms');
		view.rerender(
			<Drawer {...props} open={false}>
				内容
			</Drawer>,
		);
		assert.equal(inner.style.animationName, 'axc-drawer-right-out');
		assert.equal(inner.style.animationDuration, '160ms');
	} finally {
		Object.defineProperty(window, 'matchMedia', { configurable: true, value: original });
	}
});

test('a subtitle shows under the title', () => {
	render(
		<Drawer {...props} open subtitle="编号 D-102 · 已发布">
			详情
		</Drawer>,
	);
	const main = screen.getByText('报告').closest('.axc-drawer-title-main')!;
	assert.ok(main.textContent?.includes('编号 D-102 · 已发布'));
});

test('one Escape closes only the top nested drawer and the next closes the outer drawer', async () => {
	const calls: string[] = [];
	function Host() {
		const [outer, setOuter] = useState(true);
		const [inner, setInner] = useState(true);
		return (
			<>
				<button onClick={() => setOuter(true)}>打开外层</button>
				<Drawer
					{...props}
					open={outer}
					onClose={() => {
						calls.push('outer');
						setOuter(false);
					}}
				>
					外层内容
					<Drawer
						{...props}
						open={inner}
						title="内层"
						onClose={() => {
							calls.push('inner');
							setInner(false);
						}}
					>
						内层内容
					</Drawer>
				</Drawer>
			</>
		);
	}
	render(<Host />);
	fireEvent.keyDown(document.body, { key: 'Escape', keyCode: 27 });
	assert.deepEqual(calls, ['inner']);
	assert.ok(screen.getByText('外层内容'));
	for (const node of document.querySelectorAll('.semi-sidesheet-inner, .semi-sidesheet-mask'))
		fireEvent.animationEnd(node);
	await act(async () => {});
	assert.equal(screen.queryByText('内层内容'), null);
	fireEvent.keyDown(document.body, { key: 'Escape', keyCode: 27 });
	assert.deepEqual(calls, ['inner', 'outer']);
});

for (const top of ['dialog', 'preview'] as const) {
	test(`one Escape closes only the ${top} above a drawer, then the drawer`, async () => {
		const calls: string[] = [];
		function Host() {
			const [outer, setOuter] = useState(true);
			const [overlay, setOverlay] = useState(true);
			const close = () => {
				calls.push(top);
				setOverlay(false);
			};
			return (
				<Drawer
					{...props}
					open={outer}
					onClose={() => {
						calls.push('outer');
						setOuter(false);
					}}
				>
					抽屉内容
					{top === 'dialog' ? (
						<Dialog open={overlay} title="上层对话框" onClose={close}>
							对话框内容
						</Dialog>
					) : (
						<ImagePreview
							open={overlay}
							src="data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Wl6ZQAAAABJRU5ErkJggg=="
							onClose={close}
						/>
					)}
				</Drawer>
			);
		}
		render(<Host />);
		fireEvent.keyDown(document.body, { key: 'Escape', keyCode: 27 });
		assert.deepEqual(calls, [top]);
		assert.ok(screen.getByText('抽屉内容'));
		fireEvent.keyDown(document.body, { key: 'Escape', keyCode: 27 });
		assert.deepEqual(calls, [top, 'outer']);
	});
}

test('a top overlay with closeOnEsc=false consumes Escape without closing either layer', () => {
	const calls: string[] = [];
	render(
		<Drawer {...props} open onClose={() => calls.push('outer')}>
			抽屉内容
			<ImagePreview
				open
				closeOnEsc={false}
				src="data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Wl6ZQAAAABJRU5ErkJggg=="
				onClose={() => calls.push('preview')}
			/>
		</Drawer>,
	);
	fireEvent.keyDown(document.body, { key: 'Escape', keyCode: 27 });
	assert.deepEqual(calls, []);
});

test('Escape restores focus to the opening control after the top overlay closes', async () => {
	function Host() {
		const [open, setOpen] = useState(false);
		return (
			<>
				<button onClick={() => setOpen(true)}>打开焦点抽屉</button>
				<Drawer {...props} open={open} onClose={() => setOpen(false)}>
					焦点内容
				</Drawer>
			</>
		);
	}
	render(<Host />);
	const trigger = screen.getByRole('button', { name: '打开焦点抽屉' });
	trigger.focus();
	fireEvent.click(trigger);
	await waitFor(() => assert.ok(screen.getByText('焦点内容')));
	fireEvent.keyDown(document.body, { key: 'Escape', keyCode: 27 });
	await waitFor(() => assert.equal(document.activeElement, trigger));
});

test('fill layout preserves content controls and close lifecycle when switched to document mode', () => {
	let requests = 0;
	const view = render(
		<Drawer {...props} open contentLayout="fill" onClose={() => requests++}>
			<span>编辑内容</span>
		</Drawer>,
	);
	assert.ok(screen.getByText('编辑内容'));
	assert.equal((document.querySelector('.semi-sidesheet-body') as HTMLElement).style.overflow, 'hidden');
	view.rerender(
		<Drawer {...props} open onClose={() => requests++}>
			<span>编辑内容</span>
		</Drawer>,
	);
	assert.equal((document.querySelector('.semi-sidesheet-body') as HTMLElement).style.overflow, 'auto');
	fireEvent.click(document.querySelector('.semi-sidesheet-close')!);
	assert.equal(requests, 1);
});
test('opening moves focus to the title, Tab stays inside the panel and closing returns focus', async () => {
	function Host() {
		const [open, setOpen] = useState(false);
		return (
			<>
				<button onClick={() => setOpen(true)}>打开表单抽屉</button>
				<button>页面按钮</button>
				<Drawer {...props} open={open} title="编辑文档" onClose={() => setOpen(false)} footer={<button>保存</button>}>
					<input aria-label="标题" />
				</Drawer>
			</>
		);
	}
	render(<Host />);
	const trigger = screen.getByRole('button', { name: '打开表单抽屉' });
	trigger.focus();
	fireEvent.click(trigger);
	await waitFor(() => assert.equal(document.activeElement?.textContent, '编辑文档'));
	assert.ok(screen.getByRole('dialog', { name: '编辑文档' }));
	const save = screen.getByRole('button', { name: '保存' });
	const close = document.querySelector<HTMLElement>('.semi-sidesheet-close')!;
	// Shift+Tab from the title and Tab from the last control wrap around instead of reaching the page.
	assert.equal(fireEvent.keyDown(document.activeElement!, { key: 'Tab', shiftKey: true }), false);
	assert.equal(document.activeElement, save);
	assert.equal(fireEvent.keyDown(save, { key: 'Tab' }), false);
	assert.equal(document.activeElement, close);
	// Inside the panel Tab moves on normally.
	const field = screen.getByRole('textbox', { name: '标题' });
	field.focus();
	assert.equal(fireEvent.keyDown(field, { key: 'Tab' }), true);
	fireEvent.keyDown(document.body, { key: 'Escape', keyCode: 27 });
	await waitFor(() => assert.ok(document.activeElement === trigger, 'focus returns to the opening control'));
});
test('content that focuses itself on open keeps its focus', async () => {
	render(
		<Drawer {...props} open title="搜索">
			<input aria-label="关键词" autoFocus />
		</Drawer>,
	);
	await waitFor(() => assert.ok(document.activeElement === screen.getByRole('textbox', { name: '关键词' })));
});
