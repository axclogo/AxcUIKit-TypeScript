import { UIKitError, type Issue } from '@axclogo/uikit/shared';
export { UIKitError, type Issue, type IssuePath } from '@axclogo/uikit/shared';

/** Kind of a diff line: unchanged context, an added line or a removed line. */
export type DiffLineType = 'context' | 'add' | 'remove';

/** One line of a hunk. `text` has no line terminator. */
export interface DiffLine {
	/** Whether this line is unchanged context, an addition or a removal. */
	type: DiffLineType;
	/** Line text without its line terminator. */
	text: string;
	/** True when this side's last line has no terminator, from text comparison or a parser's no-newline marker. */
	noNewline?: true;
}

/** A contiguous group of changes with its surrounding context, as in a unified diff. */
export interface DiffHunk {
	/** 1-based first old line; for a hunk without old lines, the number of the old line before it (0 at the top). */
	oldStart: number;
	/** Number of lines on the old side. */
	oldLines: number;
	/** 1-based first new line; for a hunk without new lines, the number of the new line before it (0 at the top). */
	newStart: number;
	/** Number of lines on the new side. */
	newLines: number;
	/** Ordered context, removed and added lines in this hunk. */
	lines: DiffLine[];
}

/** Added and removed line counts of a set of hunks. */
export interface DiffStats {
	/** Number of added lines. */
	added: number;
	/** Number of removed lines. */
	removed: number;
}

/** Stable, language-neutral reason for a unified-diff parse failure. */
export type DiffParseIssueCode =
	| 'malformedHunkHeader'
	| 'hunkTooShort'
	| 'markerWithoutPrecedingLine'
	| 'unknownLinePrefix'
	| 'hunkTooLong'
	| 'unexpectedTextOutsideHunk';

/** One parse problem, including its zero-based input-line path and one-based line number. */
export type DiffParseIssue = Issue<DiffParseIssueCode> & { params: { line: number } };

const parseMessages: Record<DiffParseIssueCode, string> = {
	malformedHunkHeader: 'Malformed hunk header',
	hunkTooShort: 'Hunk is shorter than its header declares',
	markerWithoutPrecedingLine: 'Marker without a preceding line',
	unknownLinePrefix: 'Unknown line prefix in hunk',
	hunkTooLong: 'Hunk is longer than its header declares',
	unexpectedTextOutsideHunk: 'Unexpected text outside a hunk',
};

/** Thrown by `parseUnifiedDiff` for malformed input. Hosts can branch on the camelCase issue code. */
export class DiffParseError extends UIKitError {
	/** Structured parse issue with the input location. */
	declare readonly issues: readonly DiffParseIssue[];
	/** 1-based line of the input where the problem was found. */
	readonly line: number;
	/** Creates a parse error for a stable issue code and one-based input line. */
	constructor(code: DiffParseIssueCode, line: number) {
		super(`Line ${line}: ${parseMessages[code]}`, [{ code, path: [line - 1], params: { line } }]);
		this.name = 'DiffParseError';
		this.line = line;
	}
}

const hunkHeader = /^@@ -(\d+)(?:,(\d+))? \+(\d+)(?:,(\d+))? @@(?: .*)?$/;
const fileHeader =
	/^(?:diff |index |--- |\+\+\+ |old mode |new mode |new file mode |deleted file mode |similarity index |dissimilarity index |rename from |rename to |copy from |copy to )/;
const noNewlineMarker = '\\ No newline at end of file';

/** Splits text into lines on `\n` or `\r\n`. A single trailing terminator does not add an empty line; `''` gives `[]`. */
function splitText(text: string): string[] {
	if (text === '') return [];
	const lines = text.split(/\r?\n/);
	if (lines[lines.length - 1] === '') lines.pop();
	return lines;
}

/**
 * Parses unified diff text into hunks.
 *
 * File headers (`diff `, `index `, `--- `, `+++ `, mode, rename and similarity lines) are recognised only between
 * hunks and are ignored; hunks of several files are returned as one flat list. Hunk headers may omit a count
 * (`@@ -3 +3 @@` means 1) and may carry a trailing section heading. Hunk bodies are read by their declared counts, so a
 * removed line such as `--- x` is never mistaken for a header. `\ No newline at end of file` sets `noNewline` on the
 * preceding line. Both `\n` and `\r\n` terminators are accepted. Empty input gives `[]`.
 *
 * @throws {DiffParseError} For text outside hunks that is not a file header, malformed `@@` headers, unknown line
 * prefixes (including empty lines inside a hunk), a marker without a preceding line, and hunks whose body is shorter
 * or longer than the counts in the header.
 */
export function parseUnifiedDiff(text: string): DiffHunk[] {
	const input = splitText(text);
	const hunks: DiffHunk[] = [];
	let index = 0;
	while (index < input.length) {
		const raw = input[index];
		const lineNumber = index + 1;
		if (raw.startsWith('@@')) {
			const match = hunkHeader.exec(raw);
			if (!match) throw new DiffParseError('malformedHunkHeader', lineNumber);
			const hunk: DiffHunk = {
				oldStart: Number(match[1]),
				oldLines: match[2] === undefined ? 1 : Number(match[2]),
				newStart: Number(match[3]),
				newLines: match[4] === undefined ? 1 : Number(match[4]),
				lines: [],
			};
			index += 1;
			let oldSeen = 0;
			let newSeen = 0;
			while (oldSeen < hunk.oldLines || newSeen < hunk.newLines || input[index] === noNewlineMarker) {
				if (index >= input.length) throw new DiffParseError('hunkTooShort', index + 1);
				const body = input[index];
				if (body === noNewlineMarker) {
					const last = hunk.lines[hunk.lines.length - 1];
					if (!last || last.noNewline) throw new DiffParseError('markerWithoutPrecedingLine', index + 1);
					last.noNewline = true;
				} else {
					const prefix = body[0];
					const lineText = body.slice(1);
					if (prefix === ' ') {
						oldSeen += 1;
						newSeen += 1;
						hunk.lines.push({ type: 'context', text: lineText });
					} else if (prefix === '-') {
						oldSeen += 1;
						hunk.lines.push({ type: 'remove', text: lineText });
					} else if (prefix === '+') {
						newSeen += 1;
						hunk.lines.push({ type: 'add', text: lineText });
					} else {
						throw new DiffParseError(body.startsWith('@@') ? 'hunkTooShort' : 'unknownLinePrefix', index + 1);
					}
					if (oldSeen > hunk.oldLines || newSeen > hunk.newLines) throw new DiffParseError('hunkTooLong', index + 1);
				}
				index += 1;
			}
			hunks.push(hunk);
		} else if (fileHeader.test(raw)) {
			index += 1;
		} else {
			throw new DiffParseError('unexpectedTextOutsideHunk', lineNumber);
		}
	}
	return hunks;
}

interface Snake {
	x: number;
	y: number;
	u: number;
	v: number;
}

interface TextLine {
	text: string;
	noNewline?: true;
}
/** Splits compared text while keeping the last line's terminator state; CRLF and LF are equivalent. */
function splitDiffText(text: string): TextLine[] {
	if (text === '') return [];
	const lines = text.split(/\r?\n/);
	const terminated = lines.at(-1) === '';
	if (terminated) lines.pop();
	return lines.map((line, index) => ({
		text: line,
		...(!terminated && index === lines.length - 1 ? { noNewline: true as const } : {}),
	}));
}
function sourceLine(type: DiffLineType, line: TextLine): DiffLine {
	return { type, text: line.text, ...(line.noNewline ? { noNewline: true as const } : {}) };
}

/** Finds the middle snake of the shortest edit script between `a[aLo,aHi)` and `b[bLo,bHi)` (linear space). */
function middleSnake(a: number[], aLo: number, aHi: number, b: number[], bLo: number, bHi: number): Snake {
	const n = aHi - aLo;
	const m = bHi - bLo;
	const delta = n - m;
	const odd = (delta & 1) === 1;
	const max = Math.ceil((n + m) / 2);
	const offset = max + 1;
	const vf = new Int32Array(2 * max + 3);
	const vb = new Int32Array(2 * max + 3);
	for (let d = 0; d <= max; d++) {
		for (let k = -d; k <= d; k += 2) {
			let x =
				k === -d || (k !== d && vf[offset + k - 1] < vf[offset + k + 1]) ? vf[offset + k + 1] : vf[offset + k - 1] + 1;
			let y = x - k;
			const x0 = x;
			const y0 = y;
			while (x < n && y < m && a[aLo + x] === b[bLo + y]) {
				x++;
				y++;
			}
			vf[offset + k] = x;
			const rk = delta - k;
			if (odd && rk >= -(d - 1) && rk <= d - 1 && x + vb[offset + rk] >= n) return { x: x0, y: y0, u: x, v: y };
		}
		for (let k = -d; k <= d; k += 2) {
			let x =
				k === -d || (k !== d && vb[offset + k - 1] < vb[offset + k + 1]) ? vb[offset + k + 1] : vb[offset + k - 1] + 1;
			let y = x - k;
			const x0 = x;
			const y0 = y;
			while (x < n && y < m && a[aLo + n - 1 - x] === b[bLo + m - 1 - y]) {
				x++;
				y++;
			}
			vb[offset + k] = x;
			const fk = delta - k;
			if (!odd && fk >= -d && fk <= d && x + vf[offset + fk] >= n) return { x: n - x, y: m - y, u: n - x0, v: m - y0 };
		}
	}
	throw new Error('Unreachable: middle snake not found');
}

/** Marks removed lines of `a` and added lines of `b` for the ranges, recursing on the middle snake. */
function markEdits(
	a: number[],
	aLo: number,
	aHi: number,
	b: number[],
	bLo: number,
	bHi: number,
	removed: Uint8Array,
	added: Uint8Array,
): void {
	while (aLo < aHi && bLo < bHi && a[aLo] === b[bLo]) {
		aLo++;
		bLo++;
	}
	while (aLo < aHi && bLo < bHi && a[aHi - 1] === b[bHi - 1]) {
		aHi--;
		bHi--;
	}
	if (aLo === aHi) {
		added.fill(1, bLo, bHi);
		return;
	}
	if (bLo === bHi) {
		removed.fill(1, aLo, aHi);
		return;
	}
	const { x, y, u, v } = middleSnake(a, aLo, aHi, b, bLo, bHi);
	markEdits(a, aLo, aLo + x, b, bLo, bLo + y, removed, added);
	markEdits(a, aLo + u, aHi, b, bLo + v, bHi, removed, added);
}

/**
 * Diffs two texts line by line with a minimal (Myers, linear-space) edit script and groups the changes into hunks.
 *
 * Lines are split on `\n` or `\r\n`, which are equivalent. The final terminator is part of the comparison: changing
 * only that terminator replaces the last line and marks the unterminated side with `noNewline`. Changed regions
 * closer than twice `context` lines are merged into one hunk. Identical inputs (including two empty strings) give `[]`.
 *
 * @param context Number of unchanged lines kept around each change. Defaults to 3.
 * @throws {TypeError} If `context` is not a non-negative integer.
 */
export function diffLines(before: string, after: string, context = 3): DiffHunk[] {
	if (!Number.isInteger(context) || context < 0) throw new TypeError('context must be a non-negative integer');
	const oldLines = splitDiffText(before);
	const newLines = splitDiffText(after);
	const ids = new Map<string, number>();
	const toIds = (lines: TextLine[]): number[] =>
		lines.map((line) => {
			const key = JSON.stringify([line.text, line.noNewline === true]);
			let id = ids.get(key);
			if (id === undefined) {
				id = ids.size;
				ids.set(key, id);
			}
			return id;
		});
	const a = toIds(oldLines);
	const b = toIds(newLines);
	const removed = new Uint8Array(a.length);
	const added = new Uint8Array(b.length);
	markEdits(a, 0, a.length, b, 0, b.length, removed, added);

	interface Op {
		line: DiffLine;
		oldIndex: number;
		newIndex: number;
	}
	const ops: Op[] = [];
	let i = 0;
	let j = 0;
	while (i < a.length || j < b.length) {
		if (i < a.length && removed[i]) {
			ops.push({ line: sourceLine('remove', oldLines[i]), oldIndex: i, newIndex: j });
			i++;
		} else if (j < b.length && added[j]) {
			ops.push({ line: sourceLine('add', newLines[j]), oldIndex: i, newIndex: j });
			j++;
		} else {
			ops.push({ line: sourceLine('context', oldLines[i]), oldIndex: i, newIndex: j });
			i++;
			j++;
		}
	}

	const hunks: DiffHunk[] = [];
	let cursor = 0;
	while (cursor < ops.length) {
		if (ops[cursor].line.type === 'context') {
			cursor++;
			continue;
		}
		const start = Math.max(0, cursor - context);
		// Extend while the next change begins within 2 * context unchanged lines.
		let end = cursor;
		let scan = cursor;
		while (scan < ops.length) {
			if (ops[scan].line.type !== 'context') {
				end = scan;
				scan++;
			} else if (scan - end > 2 * context) {
				break;
			} else {
				scan++;
			}
		}
		const stop = Math.min(ops.length, end + 1 + context);
		const slice = ops.slice(start, stop);
		const oldCount = slice.filter((op) => op.line.type !== 'add').length;
		const newCount = slice.filter((op) => op.line.type !== 'remove').length;
		hunks.push({
			oldStart: oldCount === 0 ? slice[0].oldIndex : slice[0].oldIndex + 1,
			oldLines: oldCount,
			newStart: newCount === 0 ? slice[0].newIndex : slice[0].newIndex + 1,
			newLines: newCount,
			lines: slice.map((op) => op.line),
		});
		cursor = stop;
	}
	return hunks;
}

/** Counts added and removed lines across hunks. */
export function diffStats(hunks: readonly DiffHunk[]): DiffStats {
	let added = 0;
	let removed = 0;
	for (const hunk of hunks)
		for (const line of hunk.lines) {
			if (line.type === 'add') added++;
			else if (line.type === 'remove') removed++;
		}
	return { added, removed };
}
