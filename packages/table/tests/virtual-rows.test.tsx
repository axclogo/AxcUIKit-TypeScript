import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';
import { act, cleanup, render } from '@testing-library/react';
import { MeasuredRow, RowMeasurementCache } from '../src/virtual-rows.js';
import { BaseTable } from '../src/index.js';
import { reactWarnings } from '../../../tests/helpers/react-warnings.js';

afterEach(cleanup);
test('row measurements use estimates, preserve keys across reorder and prune removed rows', () => {
	const cache = new RowMeasurementCache(30);
	assert.equal(cache.reconcile(['a', 'b']), 0);
	assert.equal(cache.size('a'), 30);
	assert.equal(cache.measure(0, 'a', 90), 0);
	assert.equal(cache.measure(0, 'a', 90.4), undefined);
	assert.equal(cache.size('a'), 90);
	assert.equal(cache.measure(1, 'b', 45), 1);
	assert.equal(cache.reconcile(['a', 'b']), undefined);
	assert.equal(cache.reconcile(['b', 'a']), 0);
	assert.equal(cache.size('b'), 45);
	assert.equal(cache.size('a'), 90);
	assert.equal(cache.reconcile(['b', 'c']), 1);
	assert.equal(cache.size('a'), 30, 'removed keys are pruned');
	assert.equal(cache.size('c'), 30);
});
test('row measurements ignore hidden or invalid geometry', () => {
	const cache = new RowMeasurementCache(30);
	for (const height of [0, -1, Number.NaN, Number.POSITIVE_INFINITY])
		assert.equal(cache.measure(0, 'a', height), undefined);
	assert.equal(cache.size('a'), 30);
});
test('the body row slot removes react-window height and reports real DOM size changes', () => {
	const originalRect = HTMLElement.prototype.getBoundingClientRect;
	const originalObserver = globalThis.ResizeObserver;
	let height = 120;
	let notify!: ResizeObserverCallback;
	let observed: Element | undefined;
	let disconnected = false;
	HTMLElement.prototype.getBoundingClientRect = function () {
		return new DOMRect(0, 0, 500, height);
	};
	class Observer {
		constructor(callback: ResizeObserverCallback) {
			notify = callback;
		}
		observe(element: Element) {
			observed = element;
		}
		disconnect() {
			disconnected = true;
		}
	}
	globalThis.ResizeObserver = Observer as unknown as typeof ResizeObserver;
	try {
		const calls: [number, string, number][] = [];
		const view = render(
			<MeasuredRow
				aria-rowindex={2}
				data-row-key="number:1"
				style={{ position: 'absolute', top: 30, height: 30, width: 500 }}
				onMeasure={(index, key, value) => calls.push([index, key, value])}
			>
				内容
			</MeasuredRow>,
		);
		const row = view.container.firstElementChild as HTMLElement;
		assert.equal(row.style.height, '');
		assert.equal(row.style.top, '30px');
		assert.equal(row.dataset.axcMeasuredRow, 'number:1');
		assert.deepEqual(calls, [[1, 'number:1', 120]]);
		assert.equal(observed, row);
		height = 180;
		act(() => notify([], {} as ResizeObserver));
		assert.deepEqual(calls.at(-1), [1, 'number:1', 180]);
		view.unmount();
		assert.equal(disconnected, true);
	} finally {
		HTMLElement.prototype.getBoundingClientRect = originalRect;
		globalThis.ResizeObserver = originalObserver;
	}
});
test('switching between plain and virtual rows never renders table markup inside the other layout', () => {
	const rows = Array.from({ length: 30 }, (_, id) => ({ id, name: '行 ' + id }));
	const columns = [{ key: 'name', title: '名称' }];
	const nesting = reactWarnings(/validateDOMNesting/, () => {
		const view = render(<BaseTable rows={rows} rowKey="id" columns={columns} />);
		view.rerender(<BaseTable rows={rows} rowKey="id" columns={columns} virtualized height={200} />);
		assert.ok(view.container.querySelector('div.semi-table-row'), 'virtual rows are divs');
		view.rerender(<BaseTable rows={rows} rowKey="id" columns={columns} />);
		assert.ok(view.container.querySelector('tbody tr'), 'plain rows are table rows');
	});
	assert.deepEqual(nesting, []);
});
