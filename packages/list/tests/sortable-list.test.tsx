import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { createRef, useState } from 'react';
import { SortableList } from '../src/index.js';
afterEach(cleanup);
type Item = { id: string };
const names = () => screen.getAllByRole('listitem').map((el) => el.textContent);
function Host({ moves, orders }: { moves: [number, number][]; orders: unknown[][] }) {
	const [items, setItems] = useState<Item[]>(['a', 'b', 'c'].map((id) => ({ id })));
	return (
		<SortableList
			items={items}
			label="列"
			renderItem={(item) => <span>{item.id}</span>}
			handleLabel={(item) => '移动 ' + item.id}
			onMove={(from, to) => moves.push([from, to])}
			onReorder={(keys) => {
				orders.push(keys);
				setItems(keys.map((id) => ({ id: String(id) })));
			}}
		/>
	);
}
const handle = (key: string) => screen.getByRole('button', { name: '移动 ' + key });
test('ArrowUp and ArrowDown on a handle move the item and keep focus on it', () => {
	const moves: [number, number][] = [];
	const orders: unknown[][] = [];
	render(<Host moves={moves} orders={orders} />);
	handle('b').focus();
	fireEvent.keyDown(handle('b'), { key: 'ArrowDown' });
	assert.deepEqual(names(), ['a', 'c', 'b']);
	assert.deepEqual(moves, [[1, 2]]);
	assert.deepEqual(orders, [['a', 'c', 'b']]);
	assert.equal(document.activeElement, handle('b'));
	fireEvent.keyDown(handle('b'), { key: 'ArrowUp' });
	fireEvent.keyDown(handle('b'), { key: 'ArrowUp' });
	assert.deepEqual(names(), ['b', 'a', 'c']);
});
test('moves past either end and other keys do nothing', () => {
	const moves: [number, number][] = [];
	render(<Host moves={moves} orders={[]} />);
	fireEvent.keyDown(handle('a'), { key: 'ArrowUp' });
	fireEvent.keyDown(handle('c'), { key: 'ArrowDown' });
	fireEvent.keyDown(handle('b'), { key: 'Home' });
	assert.deepEqual(moves, []);
});
test('a single item cannot be moved', () => {
	render(<SortableList items={[{ id: 'only' }]} label="列" renderItem={(item) => item.id} />);
	assert.ok(screen.getByRole('button', { name: '移动 only' }).hasAttribute('disabled'));
});
test('dragging a handle onto another item reorders by the half it is dropped on', () => {
	const orders: unknown[][] = [];
	render(<Host moves={[]} orders={orders} />);
	const transfer = new DataTransfer();
	// Drag image rendering requires a browser.
	transfer.setDragImage = () => {};
	const row = (key: string) => handle(key).closest('.axc-sortable-item') as HTMLElement;
	function drag(key: string, target: string, y: number) {
		row(target).getBoundingClientRect = () => new DOMRect(0, 0, 100, 40);
		fireEvent.dragStart(handle(key), { dataTransfer: transfer });
		// The DOM test runtime uses Event for DragEvent and discards pointer coordinates.
		for (const type of ['dragover', 'drop']) {
			const event = new MouseEvent(type, { bubbles: true, cancelable: true, clientY: y });
			Object.defineProperty(event, 'dataTransfer', { value: transfer });
			fireEvent(row(target), event);
			if (type === 'dragover')
				assert.equal(row(target).dataset.drop, key === target ? undefined : y >= 20 ? 'after' : 'before');
		}
		fireEvent.dragEnd(handle(key));
	}
	drag('a', 'c', 30);
	assert.deepEqual(orders.at(-1), ['b', 'c', 'a']);
	drag('a', 'c', 5);
	assert.deepEqual(orders.at(-1), ['b', 'a', 'c']);
	const count = orders.length;
	drag('b', 'b', 30);
	assert.equal(orders.length, count);
	assert.equal(row('b').dataset.dragging, undefined);
});
test('drag events without a source and leaving the list are ignored', () => {
	const orders: unknown[][] = [];
	render(<Host moves={[]} orders={orders} />);
	const row = handle('a').closest('.axc-sortable-item')!;
	fireEvent.dragOver(row);
	fireEvent.drop(row);
	fireEvent.dragLeave(screen.getByRole('group', { name: '列' }), { relatedTarget: document.body });
	assert.deepEqual(orders, []);
});
test('root props, styles and ref pass through', () => {
	const ref = createRef<HTMLDivElement>();
	const view = render(
		<SortableList
			ref={ref}
			items={[{ id: 'a' }, { id: 'b' }]}
			label="列"
			renderItem={(item) => item.id}
			className="extra"
			id="sortable-list"
			data-host="sortable"
			style={{ width: 280 }}
		/>,
	);
	const root = view.container.querySelector<HTMLElement>('.axc-sortable-list')!;
	assert.equal(ref.current, root);
	assert.equal(root.id, 'sortable-list');
	assert.equal(root.dataset.host, 'sortable');
	assert.equal(root.style.width, '280px');
	assert.ok(root.classList.contains('extra'));
});

test('a list without a handle label names handles by key and getKey works for items without id', () => {
	render(<SortableList items={['x', 'y']} getKey={(item) => item} label="列" renderItem={(item) => item} />);
	assert.ok(screen.getByRole('button', { name: '移动 y' }));
});
test('canReorder hides a handle and rejects disabled sources and drop targets', () => {
	const orders: unknown[][] = [];
	render(
		<SortableList
			items={['a', 'b', 'c', 'd'].map((id) => ({ id }))}
			label="列"
			renderItem={(item) => item.id}
			canReorder={(item) => item.id !== 'b'}
			onReorder={(keys) => orders.push(keys)}
		/>,
	);
	assert.equal(screen.queryByRole('button', { name: '移动 b' }), null);
	fireEvent.keyDown(handle('a'), { key: 'ArrowDown' });
	fireEvent.keyDown(handle('c'), { key: 'ArrowUp' });
	assert.deepEqual(orders, []);
	fireEvent.keyDown(handle('c'), { key: 'ArrowDown' });
	assert.deepEqual(orders, [['a', 'b', 'd', 'c']]);
	const transfer = new DataTransfer();
	transfer.setDragImage = () => {};
	const source = handle('a').closest('.axc-sortable-item') as HTMLElement;
	const target = screen.getByText('b').closest('.axc-sortable-item') as HTMLElement;
	fireEvent.dragStart(handle('a'), { dataTransfer: transfer });
	fireEvent.dragOver(target, { dataTransfer: transfer });
	fireEvent.drop(target, { dataTransfer: transfer });
	assert.equal(orders.length, 1);
	assert.equal(target.dataset.drop, undefined);
	assert.notEqual(source, target);
});
