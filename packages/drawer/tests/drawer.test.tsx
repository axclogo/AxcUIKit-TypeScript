import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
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
	assert.equal((document.querySelector('.semi-sidesheet-inner') as HTMLElement).style.width, '555px');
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
test('an unknown size throws', () => {
	assert.throws(
		() =>
			render(
				<Drawer {...props} open size={'huge' as 'small'}>
					x
				</Drawer>,
			),
		TypeError,
	);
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
		assert.equal(inner().style.animationName, `axc-drawer-${animation}-in`);
		assert.equal(inner().style.animationDuration, '200ms');
		assert.equal(inner().style.animationTimingFunction, 'cubic-bezier(0.16, 1, 0.3, 1)');
		assert.equal(mask().style.animationName, 'axc-drawer-fade-in');
		view.rerender(drawer(false));
		assert.equal(inner().style.animationName, `axc-drawer-${animation}-out`);
		assert.equal(inner().style.animationDuration, '160ms');
		assert.equal(mask().style.animationName, 'axc-drawer-fade-out');
		assert.equal(exits, 0);
		await new Promise((resolve) => setTimeout(resolve, 50));
		assert.equal(exits, 1);
	});
}
test('a subtitle shows under the title', () => {
	render(
		<Drawer {...props} open subtitle="编号 D-102 · 已发布">
			详情
		</Drawer>,
	);
	const main = screen.getByText('报告').closest('.axc-drawer-title-main')!;
	assert.ok(main.textContent?.includes('编号 D-102 · 已发布'));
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
