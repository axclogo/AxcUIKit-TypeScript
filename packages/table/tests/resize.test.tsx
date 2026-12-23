import assert from 'node:assert/strict';
import test from 'node:test';
import { act, cleanup, render } from '@testing-library/react';
import { BaseTable } from '../src/BaseTable.js';

type Callback = (entries: ResizeObserverEntry[], observer: ResizeObserver) => void;

class Observer {
	static all: Observer[] = [];
	observed = new Set<Element>();
	disconnected = false;
	constructor(readonly callback: Callback) {
		Observer.all.push(this);
	}
	observe(element: Element) {
		this.observed.add(element);
	}
	unobserve(element: Element) {
		this.observed.delete(element);
	}
	disconnect() {
		this.disconnected = true;
		this.observed.clear();
	}
}

test('fillHeight rebinds its observer to a replacement frame and keeps measuring the current header', () => {
	const original = globalThis.ResizeObserver;
	const originalRect = HTMLElement.prototype.getBoundingClientRect;
	Observer.all = [];
	globalThis.ResizeObserver = Observer as unknown as typeof ResizeObserver;
	let height = 300;
	let header = 40;
	HTMLElement.prototype.getBoundingClientRect = function () {
		const value = this.tagName === 'THEAD' ? header : this.classList.contains('axc-table') ? height : 0;
		return { height: value, width: 800, top: 0, left: 0, right: 800, bottom: value, x: 0, y: 0, toJSON: () => ({}) };
	};
	try {
		const props = { rows: [{ id: 1 }], rowKey: 'id' as const, columns: [{ key: 'id' }], fillHeight: true as const };
		const view = render(<BaseTable {...props} key="first" virtualized />);
		const firstFrame = view.container.querySelector('.axc-table')!;
		const observer = Observer.all.find((item) => item.observed.has(firstFrame) && item.observed.size === 2)!;
		assert.ok(observer.observed.has(firstFrame.querySelector('thead')!));
		assert.equal(view.container.querySelector<HTMLElement>('.semi-table-body')?.style.height, '260px');
		height = 360;
		act(() => observer.callback([], observer as unknown as ResizeObserver));
		assert.equal(view.container.querySelector<HTMLElement>('.semi-table-body')?.style.height, '320px');
		view.rerender(<BaseTable {...props} key="replacement" virtualized />);
		const replacement = view.container.querySelector('.axc-table')!;
		assert.notEqual(replacement, firstFrame);
		assert.ok(observer.disconnected);
		const next = Observer.all.find((item) => item.observed.has(replacement) && item.observed.size === 2)!;
		assert.ok(next.observed.has(replacement.querySelector('thead')!));
		header = 60;
		act(() => next.callback([], next as unknown as ResizeObserver));
		assert.equal(view.container.querySelector<HTMLElement>('.semi-table-body')?.style.height, '300px');
		view.unmount();
		assert.ok(next.disconnected);
	} finally {
		cleanup();
		HTMLElement.prototype.getBoundingClientRect = originalRect;
		globalThis.ResizeObserver = original;
	}
});
