import assert from 'node:assert/strict';
import { test, afterEach } from 'node:test';
import { cleanup, fireEvent, render } from '@testing-library/react';
import { BaseTable, DataTreeTable } from '../src/index.js';

afterEach(cleanup);
function drop(handle: HTMLElement, target: HTMLElement, y: number) {
	const pointer = { pointerId: 1, clientX: 10, clientY: y };
	handle.setPointerCapture = () => {};
	target.getBoundingClientRect = () => new DOMRect(0, 0, 100, 90);
	const descriptor = Object.getOwnPropertyDescriptor(document, 'elementFromPoint');
	Object.defineProperty(document, 'elementFromPoint', { configurable: true, value: () => target });
	try {
		fireEvent.pointerDown(handle, pointer);
		fireEvent.pointerMove(handle, pointer);
		fireEvent.pointerUp(handle, pointer);
	} finally {
		if (descriptor) Object.defineProperty(document, 'elementFromPoint', descriptor);
		else Reflect.deleteProperty(document, 'elementFromPoint');
	}
}
test('a rejected flat drop preserves input order and does not switch to an approved adjacent position', async () => {
	const rows = Object.freeze([{ id: 'a' }, { id: 'b' }]);
	const moves: string[] = [];
	const view = render(
		<BaseTable
			rows={rows}
			rowKey="id"
			columns={[{ key: 'id' }]}
			rowDragDrop={{
				allowedPositions: ['before', 'after'],
				canDrop: (d) => d.position === 'after',
				onDrop: (d) => {
					moves.push(d.position);
				},
			}}
		/>,
	);
	const target = view.getByRole('gridcell', { name: /b/ }).closest('tr')!,
		handle = view.getByRole('button', { name: '移动行 a' });
	drop(handle, target, 2);
	await Promise.resolve();
	assert.deepEqual(moves, []);
	drop(handle, target, 85);
	await Promise.resolve();
	assert.deepEqual(moves, ['after']);
	assert.deepEqual(
		rows.map((r) => r.id),
		['a', 'b'],
	);
});
test('an explicit drop resolver can choose another approved preferred position', async () => {
	const moves: string[] = [];
	const view = render(
		<BaseTable
			rows={[{ id: 'a' }, { id: 'b' }]}
			rowKey="id"
			columns={[{ key: 'id' }]}
			rowDragDrop={{
				allowedPositions: ['before', 'after'],
				canDrop: (drop) => drop.position === 'after',
				resolveDropPosition: (_drop, preferred) => preferred.find((position) => position === 'after'),
				onDrop: (drop) => {
					moves.push(drop.position);
				},
			}}
		/>,
	);
	const target = view.getByRole('gridcell', { name: /b/ }).closest('tr')!;
	drop(view.getByRole('button', { name: '移动行 a' }), target, 2);
	await Promise.resolve();
	assert.deepEqual(moves, ['after']);
});

test('tree before, inside and after describe sibling index, parent and depth without mutating the tree', async () => {
	type Item = { id: string; children?: Item[] };
	const nodes: Item[] = [{ id: 'A', children: [{ id: 'B' }] }, { id: 'C' }, { id: 'D' }];
	const moves: unknown[] = [];
	const view = render(
		<DataTreeTable
			nodes={nodes}
			childrenKey="children"
			rowKey="id"
			columns={[{ key: 'id' }]}
			defaultExpandAll
			rowDragDrop={{
				maxDepth: 1,
				onDrop: (m) => {
					moves.push([m.position, m.target.rowKey, m.target.depth, m.target.index]);
				},
			}}
		/>,
	);
	const handle = (key: string) => view.getByRole('button', { name: '移动行 ' + key });
	const row = (key: string) => handle(key).closest('tr')!;
	for (const y of [5, 45, 85]) {
		drop(handle('D'), row('A'), y);
		await Promise.resolve();
	}
	assert.deepEqual(moves, [
		['before', 'A', 0, 0],
		['inside', 'A', 0, 0],
		['after', 'A', 0, 0],
	]);
	drop(handle('A'), row('B'), 45);
	await Promise.resolve();
	assert.equal(moves.length, 3);
	assert.deepEqual(
		nodes.map((n) => n.id),
		['A', 'C', 'D'],
	);
});
test('resize clamps to the column bounds and reports one final width map', () => {
	const commits: unknown[] = [];
	const view = render(
		<BaseTable
			rows={[{ id: 'A' }]}
			rowKey="id"
			selection={{}}
			columns={[
				{ key: 'id', width: 60, minWidth: 50, maxWidth: 80 },
				{ key: 'other', resizable: false },
			]}
			columnSizing={{ onResizeEnd: (...args) => commits.push(args) }}
		/>,
	);
	const handle = view.getByRole('columnheader', { name: 'id' }).querySelector('.axc-table-resize-handle')!;
	assert.equal(view.getByRole('columnheader', { name: 'other' }).querySelector('.axc-table-resize-handle'), null);
	fireEvent.pointerDown(handle, { clientX: 5, clientY: 5, pointerId: 1 });
	fireEvent.pointerMove(handle, { clientX: 100, clientY: 5, pointerId: 1 });
	assert.equal(view.container.querySelectorAll('col')[1].style.width, '80px');
	assert.deepEqual(commits, []);
	fireEvent.pointerUp(handle, { clientX: 100, clientY: 5, pointerId: 1 });
	assert.deepEqual(commits, [['id', 80, { id: 80, other: 160 }]]);
});

test('columns without a declared width resize by keyboard and commit on Enter', () => {
	const commits: unknown[] = [];
	const view = render(
		<BaseTable
			rows={[{ id: 'A' }]}
			rowKey="id"
			columns={[{ key: 'id' }]}
			columnSizing={{ onResizeEnd: (...args) => commits.push(args) }}
		/>,
	);
	const handle = view.getByRole('separator', { name: '调整列宽' });
	assert.equal(handle.getAttribute('aria-valuenow'), '160');
	fireEvent.keyDown(handle, { key: 'ArrowRight' });
	assert.equal(view.container.querySelector('col')?.style.width, '161px');
	fireEvent.keyDown(handle, { key: 'Enter' });
	assert.deepEqual(commits, [['id', 161, { id: 161 }]]);
});

test('cancelled pointer and keyboard resizes restore the pre-drag width without committing', () => {
	const commits: unknown[] = [];
	const view = render(
		<BaseTable
			rows={[{ id: 'A' }]}
			rowKey="id"
			columns={[{ key: 'id', width: 60 }]}
			columnSizing={{ onResizeEnd: (...args) => commits.push(args) }}
		/>,
	);
	const handle = view.getByRole('separator', { name: '调整列宽' });
	fireEvent.pointerDown(handle, { clientX: 5, pointerId: 1 });
	fireEvent.pointerMove(handle, { clientX: 30, pointerId: 1 });
	assert.equal(view.container.querySelector('col')?.style.width, '85px');
	fireEvent.pointerCancel(handle, { pointerId: 1 });
	assert.equal(view.container.querySelector('col')?.style.width, '60px');
	fireEvent.keyDown(handle, { key: 'ArrowRight' });
	assert.equal(view.container.querySelector('col')?.style.width, '61px');
	fireEvent.keyDown(handle, { key: 'Escape' });
	assert.equal(view.container.querySelector('col')?.style.width, '60px');
	fireEvent.pointerDown(handle, { clientX: 5, pointerId: 2 });
	fireEvent.pointerMove(handle, { clientX: 30, pointerId: 2 });
	fireEvent.pointerUp(handle, { clientX: 30, pointerId: 2 });
	fireEvent.pointerDown(handle, { clientX: 5, pointerId: 3 });
	fireEvent.pointerMove(handle, { clientX: 40, pointerId: 3 });
	fireEvent.lostPointerCapture(handle, { pointerId: 3 });
	assert.equal(view.container.querySelector('col')?.style.width, '85px');
	assert.deepEqual(commits, [['id', 85, { id: 85 }]]);
});
