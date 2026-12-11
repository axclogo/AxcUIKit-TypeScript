import assert from 'node:assert/strict';
import test from 'node:test';
import { UIKitError } from '@axclogo/uikit/shared';
import {
	DiffParseError,
	diffLines,
	diffStats,
	parseUnifiedDiff,
	type DiffHunk,
	type DiffParseIssueCode,
} from '../src/core/index.js';

/** Applies hunks to the old text and returns the new lines (verifies a diff is a correct edit script). */
function apply(before: string[], hunks: DiffHunk[]): string[] {
	const result: string[] = [];
	let pos = 0;
	for (const hunk of hunks) {
		const start = hunk.oldLines === 0 ? hunk.oldStart : hunk.oldStart - 1;
		while (pos < start) result.push(before[pos++]);
		for (const line of hunk.lines) {
			if (line.type === 'add') result.push(line.text);
			else {
				assert.equal(before[pos], line.text);
				pos++;
				if (line.type === 'context') result.push(line.text);
			}
		}
	}
	while (pos < before.length) result.push(before[pos++]);
	return result;
}
const lines = (n: number, f = (i: number) => `line ${i}`): string =>
	Array.from({ length: n }, (_, i) => f(i)).join('\n');

test('diffLines: identical and empty inputs give no hunks', () => {
	assert.deepEqual(diffLines('', ''), []);
	assert.deepEqual(diffLines('a\nb\n', 'a\nb\n'), []);
	assert.deepEqual(diffLines('a\r\nb\r\n', 'a\nb\n'), []);
	assert.deepEqual(diffLines('a\n', 'a'), [
		{
			oldStart: 1,
			oldLines: 1,
			newStart: 1,
			newLines: 1,
			lines: [
				{ type: 'remove', text: 'a' },
				{ type: 'add', text: 'a', noNewline: true },
			],
		},
	]);
});

test('diffLines: a terminal-newline-only change replaces the last line and preserves each side boundary', () => {
	for (const [before, after] of [
		['正文', '正文\n'],
		['正文\n', '正文'],
		['a\r\nb', 'a\r\nb\r\n'],
		['a\r\nb\r\n', 'a\r\nb'],
	]) {
		const hunks = diffLines(before, after, 0);
		assert.equal(hunks.length, 1);
		assert.equal(hunks[0].oldLines, 1);
		assert.equal(hunks[0].newLines, 1);
		const last = before
			.replace(/\r?\n$/, '')
			.split(/\r?\n/)
			.at(-1)!;
		assert.deepEqual(
			hunks[0].lines.map((line) => [line.type, line.text, line.noNewline]),
			[
				['remove', last, before.endsWith('\n') ? undefined : true],
				['add', last, after.endsWith('\n') ? undefined : true],
			],
		);
		assert.deepEqual(diffStats(hunks), { added: 1, removed: 1 });
	}
});

test('diffLines: empty text and a single empty line remain distinct in both directions', () => {
	assert.deepEqual(diffLines('', '\n'), [
		{
			oldStart: 0,
			oldLines: 0,
			newStart: 1,
			newLines: 1,
			lines: [{ type: 'add', text: '' }],
		},
	]);
	assert.deepEqual(diffLines('\n', ''), [
		{
			oldStart: 1,
			oldLines: 1,
			newStart: 0,
			newLines: 0,
			lines: [{ type: 'remove', text: '' }],
		},
	]);
	assert.deepEqual(diffLines('a\n', 'a\n\n')[0].lines, [
		{ type: 'context', text: 'a' },
		{ type: 'add', text: '' },
	]);
	assert.deepEqual(diffLines('a\n\n', 'a\n')[0].lines, [
		{ type: 'context', text: 'a' },
		{ type: 'remove', text: '' },
	]);
});

test('diffLines: terminal-newline changes honor zero, explicit and default context', () => {
	const before = 'a\nb\nc';
	const after = 'a\nb\nc\n';
	assert.deepEqual(diffLines(before, after, 0)[0].lines, [
		{ type: 'remove', text: 'c', noNewline: true },
		{ type: 'add', text: 'c' },
	]);
	assert.deepEqual(diffLines(before, after, 1)[0].lines, [
		{ type: 'context', text: 'b' },
		{ type: 'remove', text: 'c', noNewline: true },
		{ type: 'add', text: 'c' },
	]);
	assert.equal(diffLines(before, after)[0].lines.filter((line) => line.type === 'context').length, 2);
});

test('diffLines: pure add into empty text', () => {
	const hunks = diffLines('', 'a\nb\n');
	assert.deepEqual(hunks, [
		{
			oldStart: 0,
			oldLines: 0,
			newStart: 1,
			newLines: 2,
			lines: [
				{ type: 'add', text: 'a' },
				{ type: 'add', text: 'b' },
			],
		},
	]);
	assert.deepEqual(diffStats(hunks), { added: 2, removed: 0 });
});

test('diffLines: pure remove to empty text', () => {
	const hunks = diffLines('a\nb', '');
	assert.equal(hunks[0].oldStart, 1);
	assert.equal(hunks[0].oldLines, 2);
	assert.equal(hunks[0].newStart, 0);
	assert.equal(hunks[0].newLines, 0);
	assert.deepEqual(diffStats(hunks), { added: 0, removed: 2 });
});

test('diffLines: modify keeps context and orders remove before add', () => {
	const hunks = diffLines('a\nb\nc\nd\ne', 'a\nb\nX\nd\ne', 1);
	assert.deepEqual(hunks, [
		{
			oldStart: 2,
			oldLines: 3,
			newStart: 2,
			newLines: 3,
			lines: [
				{ type: 'context', text: 'b' },
				{ type: 'remove', text: 'c' },
				{ type: 'add', text: 'X' },
				{ type: 'context', text: 'd' },
			],
		},
	]);
});

test('diffLines: default context is 3, zero context allowed, distant changes split, near changes merge', () => {
	const before = lines(30);
	const after = before.replace('line 2\n', 'line 2 changed\n').replace('line 25\n', 'line 25 changed\n');
	const hunks = diffLines(before, after);
	assert.equal(hunks.length, 2);
	assert.equal(hunks[0].oldStart, 1);
	assert.equal(hunks[0].lines.filter((l) => l.type === 'context').length, 5);
	assert.equal(diffLines(before, after, 0).length, 2);
	assert.equal(diffLines(before, after, 0)[0].lines.length, 2);
	assert.equal(diffLines(before, after, 30).length, 1);
	assert.deepEqual(apply(before.split('\n'), hunks), after.split('\n'));
	// Gap of exactly 2 * context unchanged lines merges; one more splits.
	const gap = (n: number) => diffLines(`x\n${lines(n)}\ny`, `X\n${lines(n)}\nY`, 2).length;
	assert.equal(gap(4), 1);
	assert.equal(gap(5), 2);
});

test('diffLines: CRLF is normalised while a missing final terminator is preserved', () => {
	const missingTerminator = diffLines('a\r\nb\r\n', 'a\nb');
	assert.equal(missingTerminator.length, 1);
	assert.deepEqual(missingTerminator[0].lines, [
		{ type: 'context', text: 'a' },
		{ type: 'remove', text: 'b' },
		{ type: 'add', text: 'b', noNewline: true },
	]);
	assert.notDeepEqual(missingTerminator, diffLines('a\r\nb\r\n', 'a\nb\n'));
	const hunks = diffLines('a\r\nb', 'a\r\nc\r\n');
	assert.deepEqual(
		hunks[0].lines.map((l) => `${l.type}:${l.text}`),
		['context:a', 'remove:b', 'add:c'],
	);
});

test('diffLines: rejects invalid context', () => {
	assert.throws(() => diffLines('a', 'b', -1), TypeError);
	assert.throws(() => diffLines('a', 'b', 1.5), TypeError);
});

test('diffLines: produces a correct minimal script on random inputs', () => {
	let seed = 7;
	const random = (n: number) => {
		seed = (seed * 1103515245 + 12345) & 0x7fffffff;
		return seed % n;
	};
	for (let round = 0; round < 300; round++) {
		const a = Array.from({ length: random(12) }, () => String(random(4)));
		const b = Array.from({ length: random(12) }, () => String(random(4)));
		const hunks = diffLines(a.join('\n'), b.join('\n'), random(3));
		assert.deepEqual(apply(a, hunks), b);
		// minimal: removed = |a| - LCS, added = |b| - LCS
		const table = Array.from({ length: a.length + 1 }, () => new Array<number>(b.length + 1).fill(0));
		for (let i = 1; i <= a.length; i++)
			for (let j = 1; j <= b.length; j++)
				table[i][j] = a[i - 1] === b[j - 1] ? table[i - 1][j - 1] + 1 : Math.max(table[i - 1][j], table[i][j - 1]);
		const lcs = table[a.length][b.length];
		assert.deepEqual(diffStats(hunks), { added: b.length - lcs, removed: a.length - lcs });
	}
});

test('diffLines: 5k-line files finish quickly (small edit and completely different)', () => {
	const before = lines(5000);
	const edited = before.replace('line 2500\n', 'changed\n').replace('line 10\n', '');
	let start = performance.now();
	const hunks = diffLines(before, edited);
	assert.ok(performance.now() - start < 2000);
	assert.deepEqual(diffStats(hunks), { added: 1, removed: 2 });
	assert.deepEqual(apply(before.split('\n'), hunks), edited.split('\n'));
	const other = lines(5000, (i) => `other ${i}`);
	start = performance.now();
	const all = diffLines(before, other);
	assert.ok(performance.now() - start < 5000);
	assert.deepEqual(diffStats(all), { added: 5000, removed: 5000 });
});

test('diffStats: empty and mixed hunks', () => {
	assert.deepEqual(diffStats([]), { added: 0, removed: 0 });
});

const sample = ['@@ -1,3 +1,3 @@ function f()', ' a', '-b', '+B', ' c'].join('\n');

test('parseUnifiedDiff: empty input and header-only input give no hunks', () => {
	assert.deepEqual(parseUnifiedDiff(''), []);
	assert.deepEqual(parseUnifiedDiff('diff --git a/x b/x\nindex 1..2 100644\n--- a/x\n+++ b/x\n'), []);
});

test('parseUnifiedDiff: hunk with section heading, LF/CRLF, trailing newline', () => {
	const expected = [
		{
			oldStart: 1,
			oldLines: 3,
			newStart: 1,
			newLines: 3,
			lines: [
				{ type: 'context', text: 'a' },
				{ type: 'remove', text: 'b' },
				{ type: 'add', text: 'B' },
				{ type: 'context', text: 'c' },
			],
		},
	];
	assert.deepEqual(parseUnifiedDiff(sample), expected);
	assert.deepEqual(parseUnifiedDiff(sample + '\n'), expected);
	assert.deepEqual(parseUnifiedDiff(sample.replaceAll('\n', '\r\n') + '\r\n'), expected);
});

test('parseUnifiedDiff: headers without counts default to 1; zero counts', () => {
	assert.deepEqual(parseUnifiedDiff('@@ -3 +3 @@\n-a\n+b'), [
		{
			oldStart: 3,
			oldLines: 1,
			newStart: 3,
			newLines: 1,
			lines: [
				{ type: 'remove', text: 'a' },
				{ type: 'add', text: 'b' },
			],
		},
	]);
	const added = parseUnifiedDiff('@@ -0,0 +1,2 @@\n+x\n+y');
	assert.equal(added[0].oldLines, 0);
	assert.equal(added[0].newLines, 2);
});

test('parseUnifiedDiff: multiple hunks and files; headers ignored; "--- x" content is a removed line', () => {
	const text = [
		'diff --git a/a b/a',
		'--- a/a',
		'+++ b/a',
		'@@ -1,2 +1 @@',
		'--- x',
		' keep',
		'@@ -10 +9,0 @@',
		'-gone',
		'diff --git a/b b/b',
		'new file mode 100644',
		'--- /dev/null',
		'+++ b/b',
		'@@ -0,0 +1 @@',
		'+hello',
	].join('\n');
	const hunks = parseUnifiedDiff(text);
	assert.equal(hunks.length, 3);
	assert.deepEqual(hunks[0].lines[0], { type: 'remove', text: '-- x' });
	assert.equal(hunks[1].newLines, 0);
	assert.deepEqual(hunks[2].lines, [{ type: 'add', text: 'hello' }]);
});

test('parseUnifiedDiff: "\\ No newline at end of file" marks the preceding line', () => {
	const hunks = parseUnifiedDiff('@@ -1 +1 @@\n-a\n\\ No newline at end of file\n+b\n\\ No newline at end of file\n');
	assert.deepEqual(hunks[0].lines, [
		{ type: 'remove', text: 'a', noNewline: true },
		{ type: 'add', text: 'b', noNewline: true },
	]);
	// Marker after a complete hunk, followed by another hunk.
	assert.equal(parseUnifiedDiff('@@ -1 +1 @@\n-a\n+b\n\\ No newline at end of file\n@@ -5 +5 @@\n-c\n+d').length, 2);
});

function fails(text: string, line: number, code: DiffParseIssueCode, pattern?: RegExp): void {
	assert.throws(
		() => parseUnifiedDiff(text),
		(error: unknown) => {
			assert.ok(error instanceof DiffParseError);
			assert.ok(error instanceof UIKitError);
			assert.equal(error.name, 'DiffParseError');
			assert.equal(error.line, line);
			assert.deepEqual(error.issues, [{ code, path: [line - 1], params: { line } }]);
			assert.match(error.message, new RegExp(`^Line ${line}: `));
			if (pattern) assert.match(error.message, pattern);
			return true;
		},
	);
}

test('parseUnifiedDiff: malformed input throws DiffParseError with structured camelCase issues', () => {
	fails('hello', 1, 'unexpectedTextOutsideHunk', /outside a hunk/);
	fails('--- a\n@@ -1 +1\n-a\n+b', 2, 'malformedHunkHeader', /Malformed hunk header/);
	fails('@@ -a +1 @@', 1, 'malformedHunkHeader', /Malformed/);
	fails('@@ -1,2 +1,2 @@\n a\n', 3, 'hunkTooShort', /shorter/);
	fails('@@ -1,2 +1,2 @@\n a\n@@ -5 +5 @@\n-x', 3, 'hunkTooShort', /shorter/);
	fails('@@ -1 +1 @@\n-a\n+b\n+c', 4, 'unexpectedTextOutsideHunk', /outside a hunk/);
	fails('@@ -1 +1 @@\n-a\n-b\n+c', 3, 'hunkTooLong', /longer/);
	fails('@@ -1 +1 @@\n+a\n+b\n-c', 3, 'hunkTooLong', /longer/);
	fails('@@ -1,2 +1,2 @@\n a\n\n b', 3, 'unknownLinePrefix', /Unknown line prefix/);
	fails('@@ -1 +1 @@\n\\ No newline at end of file\n-a\n+b', 2, 'markerWithoutPrecedingLine', /Marker/);
	fails(
		'@@ -1 +1 @@\n-a\n\\ No newline at end of file\n\\ No newline at end of file\n+b',
		4,
		'markerWithoutPrecedingLine',
		/Marker/,
	);
});
