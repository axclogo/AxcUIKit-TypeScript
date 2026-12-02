import assert from 'node:assert/strict';
import test from 'node:test';
import { parseAnsi, splitLines, trimLines } from '../src/core/index.js';

const E = '\u001b';

test('parseAnsi: plain and empty lines', () => {
	assert.deepEqual(parseAnsi(''), []);
	assert.deepEqual(parseAnsi('hello'), [{ text: 'hello' }]);
	assert.deepEqual(parseAnsi(`${E}[31m${E}[0m`), []);
});

test('parseAnsi: foreground 30-37', () => {
	const names = ['black', 'red', 'green', 'yellow', 'blue', 'magenta', 'cyan', 'white'];
	names.forEach((name, i) => assert.deepEqual(parseAnsi(`${E}[${30 + i}mx`), [{ text: 'x', fg: name }]));
});

test('parseAnsi: bright foreground 90-97 and background 100-107', () => {
	const names = ['Black', 'Red', 'Green', 'Yellow', 'Blue', 'Magenta', 'Cyan', 'White'];
	names.forEach((name, i) => {
		assert.deepEqual(parseAnsi(`${E}[${90 + i}mx`), [{ text: 'x', fg: `bright${name}` }]);
		assert.deepEqual(parseAnsi(`${E}[${100 + i}mx`), [{ text: 'x', bg: `bright${name}` }]);
	});
});

test('parseAnsi: background 40-47', () => {
	const names = ['black', 'red', 'green', 'yellow', 'blue', 'magenta', 'cyan', 'white'];
	names.forEach((name, i) => assert.deepEqual(parseAnsi(`${E}[${40 + i}mx`), [{ text: 'x', bg: name }]));
});

test('parseAnsi: combined codes, bold, 22, 39/49 and 0 resets', () => {
	assert.deepEqual(parseAnsi(`${E}[1;31;42mA${E}[22mB${E}[39mC${E}[49mD${E}[1;32mE${E}[0mF${E}[mG`), [
		{ text: 'A', fg: 'red', bg: 'green', bold: true },
		{ text: 'B', fg: 'red', bg: 'green' },
		{ text: 'C', bg: 'green' },
		{ text: 'D' },
		{ text: 'E', fg: 'green', bold: true },
		{ text: 'FG' },
	]);
});

test('parseAnsi: same-style runs merge; empty parameter means reset', () => {
	assert.deepEqual(parseAnsi(`a${E}[31;0mb${E}[31m${E}[31mc`), [{ text: 'ab' }, { text: 'c', fg: 'red' }]);
	assert.deepEqual(parseAnsi(`${E}[31m${E}[1;;mx`), [{ text: 'x' }]);
});

test('parseAnsi: unknown codes are ignored and text is kept', () => {
	assert.deepEqual(parseAnsi(`${E}[4mu${E}[3;31mi`), [{ text: 'u' }, { text: 'i', fg: 'red' }]);
	assert.deepEqual(parseAnsi(`${E}[38;5;1mx${E}[48;2;1;1;1my${E}[38mz`), [{ text: 'xyz' }]);
	assert.deepEqual(parseAnsi(`${E}[38;5;196;1mx`), [{ text: 'x', bold: true }]);
	assert.deepEqual(parseAnsi(`${E}[99999999999999999999mx`), [{ text: 'x' }]);
});

test('parseAnsi: truncated or malformed escapes stay literal and never throw', () => {
	assert.deepEqual(parseAnsi(`ab${E}`), [{ text: `ab${E}` }]);
	assert.deepEqual(parseAnsi(`ab${E}[`), [{ text: `ab${E}[` }]);
	assert.deepEqual(parseAnsi(`ab${E}[31`), [{ text: `ab${E}[31` }]);
	assert.deepEqual(parseAnsi(`${E}[3x1mz`), [{ text: `${E}[3x1mz` }]);
	assert.deepEqual(parseAnsi(`${E}]0;title\u0007x`), [{ text: `${E}]0;title\u0007x` }]);
	assert.deepEqual(parseAnsi(`${E}[2Kx`), [{ text: `${E}[2Kx` }]);
	assert.deepEqual(parseAnsi(`${E}${E}[31mx`), [{ text: E }, { text: 'x', fg: 'red' }]);
});

test('parseAnsi: style persists across text and a literal ESC keeps the current style', () => {
	assert.deepEqual(parseAnsi(`${E}[31mred${E}[2Kmore`), [{ text: `red${E}[2Kmore`, fg: 'red' }]);
});

test('splitLines: terminators and trailing newline', () => {
	assert.deepEqual(splitLines(''), []);
	assert.deepEqual(splitLines('a'), ['a']);
	assert.deepEqual(splitLines('a\nb'), ['a', 'b']);
	assert.deepEqual(splitLines('a\r\nb\r\n'), ['a', 'b']);
	assert.deepEqual(splitLines('a\n'), ['a']);
	assert.deepEqual(splitLines('a\n\n'), ['a', '']);
	assert.deepEqual(splitLines('\n'), ['']);
	assert.deepEqual(splitLines('a\rb\nc'), ['a\rb', 'c']);
});

test('trimLines: keeps the last N lines', () => {
	const lines = ['a', 'b', 'c', 'd'];
	assert.deepEqual(trimLines(lines, 2), { lines: ['c', 'd'], omitted: 2 });
	assert.equal(trimLines(lines, 4).lines, lines);
	assert.deepEqual(trimLines(lines, 10), { lines, omitted: 0 });
	assert.deepEqual(trimLines(lines, 0), { lines: [], omitted: 4 });
	assert.deepEqual(trimLines([], 3), { lines: [], omitted: 0 });
	assert.throws(() => trimLines(lines, -1), TypeError);
	assert.throws(() => trimLines(lines, 1.5), TypeError);
});

test('large input: 100k lines split, trim and parse quickly', () => {
	const text = Array.from({ length: 100_000 }, (_, i) => `${E}[32m${i}${E}[0m line`).join('\n') + '\n';
	const start = performance.now();
	const lines = splitLines(text);
	const { lines: kept, omitted } = trimLines(lines, 1000);
	const spans = kept.map(parseAnsi);
	assert.equal(lines.length, 100_000);
	assert.equal(omitted, 99_000);
	assert.deepEqual(spans[999], [{ text: '99999', fg: 'green' }, { text: ' line' }]);
	assert.ok(performance.now() - start < 2000);
});
