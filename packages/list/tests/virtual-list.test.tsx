import assert from 'node:assert/strict';
import { afterEach, beforeEach, test } from 'node:test';
import { createRef } from 'react';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { VirtualList, type KeyProps } from '../src/index.js';
import { installGeometry, type Geometry } from './geometry.js';
type Row = { id: number; text: string };
const rows = (count: number, from = 0): Row[] =>
	Array.from({ length: count }, (_, i) => ({ id: from + i, text: 'row ' + (from + i) }));
let geometry: Geometry;
beforeEach(() => {
	geometry = installGeometry({ viewport: 200, itemHeight: () => 50 });
});
afterEach(() => {
	cleanup();
	geometry.restore();
});
const settle = () => act(async () => {});
const scroller = (view: { container: HTMLElement }) =>
	view.container.querySelector<HTMLElement>('.axc-virtual-list-scroll')!;
const indexes = (view: { container: HTMLElement }) =>
	Array.from(view.container.querySelectorAll<HTMLElement>('[data-index]')).map((el) => Number(el.dataset.index));
const list = (items: Row[], extra: Partial<Parameters<typeof VirtualList<Row>>[0]> = {}) => (
	<VirtualList items={items} renderItem={(item) => <div>{item.text}</div>} estimateSize={50} height={200} {...extra} />
);
test('thousands of items render only a window around the viewport', async () => {
	const view = render(list(rows(5000)));
	await settle();
	const first = indexes(view);
	assert.ok(first.length > 0 && first.length < 30, 'rendered ' + first.length);
	assert.equal(first[0], 0);
	assert.equal(
		scroller(view).firstElementChild && (scroller(view).firstElementChild as HTMLElement).style.height,
		'250000px',
	);
	await geometry.scrollTo(scroller(view), 100000);
	const moved = indexes(view);
	assert.ok(moved.length < 30);
	assert.ok(moved.includes(2000));
	assert.ok(screen.getByText('row 2000'));
	assert.equal(screen.queryByText('row 0'), null);
});
test('variable heights are measured and shift the following items', async () => {
	geometry.restore();
	geometry = installGeometry({ viewport: 200, itemHeight: (i) => (i === 0 ? 150 : 50) });
	const view = render(list(rows(20), { overscan: 1 }));
	await settle();
	const space = scroller(view).firstElementChild as HTMLElement;
	assert.equal(space.style.height, 150 + 19 * 50 + 'px');
	const second = view.container.querySelector<HTMLElement>('[data-index="1"]')!;
	assert.equal(second.style.transform, 'translateY(150px)');
});
test('follow keeps the bottom while at the bottom and renders appended rows', async () => {
	const view = render(list(rows(20), { follow: true }));
	await settle();
	const el = scroller(view);
	assert.equal(geometry.top(el), 1000 - 200);
	view.rerender(list(rows(25), { follow: true }));
	await settle();
	assert.equal(geometry.top(el), 1250 - 200);
	assert.ok(screen.getByText('row 24'));
	assert.equal(screen.queryByRole('button', { name: /回到底部/ }), null);
});
test('within 80px of the bottom still follows', async () => {
	const view = render(list(rows(20), { follow: true }));
	await settle();
	const el = scroller(view);
	await geometry.scrollTo(el, 800 - 80);
	view.rerender(list(rows(21), { follow: true }));
	await settle();
	assert.equal(geometry.top(el), 1050 - 200);
});
test('after scrolling up follow stops and 回到底部 returns to the bottom', async () => {
	const changes: boolean[] = [];
	const view = render(list(rows(20), { follow: true, onAtBottomChange: (v) => changes.push(v) }));
	await settle();
	const el = scroller(view);
	await geometry.scrollTo(el, 800 - 81);
	assert.deepEqual(changes, [false]);
	view.rerender(list(rows(30), { follow: true, onAtBottomChange: (v) => changes.push(v) }));
	await settle();
	assert.equal(geometry.top(el), 719);
	fireEvent.click(screen.getByRole('button', { name: /回到底部/ }));
	await settle();
	assert.equal(geometry.top(el), 1500 - 200);
	assert.deepEqual(changes, [false, true]);
	assert.equal(screen.queryByRole('button', { name: /回到底部/ }), null);
});
test('without follow the list stays put and shows no 回到底部 button', async () => {
	const view = render(list(rows(20)));
	await settle();
	const el = scroller(view);
	assert.equal(geometry.top(el), 0);
	await geometry.scrollTo(el, 300);
	view.rerender(list(rows(30)));
	await settle();
	assert.equal(geometry.top(el), 300);
	assert.equal(screen.queryByRole('button', { name: /回到底部/ }), null);
});
test('restoreKey remembers the scroll offset per key', async () => {
	const view = render(list(rows(40), { restoreKey: 'a' }));
	await settle();
	const el = scroller(view);
	await geometry.scrollTo(el, 600);
	view.rerender(list(rows(40, 100), { restoreKey: 'b' }));
	await settle();
	assert.equal(geometry.top(el), 0);
	await geometry.scrollTo(el, 250);
	view.rerender(list(rows(40), { restoreKey: 'a' }));
	await settle();
	assert.equal(geometry.top(el), 600);
	view.rerender(list(rows(40, 100), { restoreKey: 'b' }));
	await settle();
	assert.equal(geometry.top(el), 250);
});
test('restoreKey with follow restores a bottom position to the new bottom and opens new keys at the bottom', async () => {
	const view = render(list(rows(20), { follow: true, restoreKey: 'a' }));
	await settle();
	const el = scroller(view);
	view.rerender(list(rows(10, 50), { follow: true, restoreKey: 'b' }));
	await settle();
	assert.equal(geometry.top(el), 300);
	view.rerender(list(rows(30), { follow: true, restoreKey: 'a' }));
	await settle();
	assert.equal(geometry.top(el), 1300);
});
test('scroll container takes role and aria props, and root props and ref pass through', async () => {
	const ref = createRef<HTMLDivElement>();
	const keyProps: KeyProps<string> = { getKey: (item) => item };
	const view = render(
		<VirtualList
			{...keyProps}
			items={['x', 'y']}
			renderItem={(item) => <span>{item}</span>}
			role="log"
			aria-live="polite"
			aria-label="消息"
			className="extra"
			id="virtual-list"
			data-host="list"
			style={{ width: 300 }}
			ref={ref}
		/>,
	);
	await settle();
	const el = screen.getByRole('log', { name: '消息' });
	const root = view.container.querySelector<HTMLElement>('.axc-virtual-list')!;
	assert.equal(el.getAttribute('aria-live'), 'polite');
	assert.equal(ref.current, root);
	assert.equal(root.id, 'virtual-list');
	assert.equal(root.dataset.host, 'list');
	assert.equal(root.style.width, '300px');
	assert.ok(root.classList.contains('extra'));
	assert.ok(screen.getByText('y'));
});

test('scrolling and unrelated renders reuse the key measurements; equal-length reorder refreshes them', async () => {
	const items = rows(5000);
	let keyReads = 0;
	const getKey = (item: Row) => {
		keyReads++;
		return item.id;
	};
	const view = render(list(items, { getKey }));
	await settle();
	keyReads = 0;
	view.rerender(list(items, { getKey, className: 'updated' }));
	await settle();
	assert.ok(keyReads < 100, `unrelated render read ${keyReads} keys for 5000 unchanged rows`);
	keyReads = 0;
	await geometry.scrollTo(scroller(view), 100000);
	assert.ok(keyReads < 200, `scroll read ${keyReads} keys instead of just the visible window`);
	assert.ok(screen.getByText('row 2000'));
	const reversed = [...items].reverse();
	view.rerender(list(reversed, { getKey }));
	await settle();
	assert.ok(screen.getByText('row 2999'), 'same-length reorder must invalidate key measurements');
	view.rerender(list(reversed, { getKey: (item) => 'new-' + item.id }));
	await settle();
	assert.ok(screen.getByText('row 2999'), 'changing the key strategy keeps the correct rows');
});
