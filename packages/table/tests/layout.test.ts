import assert from 'node:assert/strict';
import test from 'node:test';
import { getTableContentWidth, getTableFillerWidth, getTableScrollWidth } from '../src/core/layout.js';

test('native layout helpers report content, scroll and filler widths', () => {
	const original = globalThis.getComputedStyle;
	globalThis.getComputedStyle = () => ({ paddingLeft: '20px', paddingRight: '20px' }) as CSSStyleDeclaration;
	try {
		const element = document.createElement('div');
		Object.defineProperties(element, {
			clientWidth: { value: 800 },
			scrollWidth: { value: 1200 },
		});
		element.style.padding = '10px 20px';
		assert.equal(getTableContentWidth(element), 760);
		assert.equal(getTableScrollWidth(element), 1200);
		assert.equal(getTableFillerWidth(element, 900), 0);
		assert.equal(getTableFillerWidth(element, 500), 260);
	} finally {
		globalThis.getComputedStyle = original;
	}
});
