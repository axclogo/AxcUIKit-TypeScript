/** Names of the 16 ANSI colors; `bright*` are the 90–97 / 100–107 variants. */
export type AnsiColor =
	| 'black'
	| 'red'
	| 'green'
	| 'yellow'
	| 'blue'
	| 'magenta'
	| 'cyan'
	| 'white'
	| 'brightBlack'
	| 'brightRed'
	| 'brightGreen'
	| 'brightYellow'
	| 'brightBlue'
	| 'brightMagenta'
	| 'brightCyan'
	| 'brightWhite';

/** A run of text with one style. Style fields are absent when not set. */
export interface AnsiSpan {
	/** Text in this run, with supported escape sequences removed. */
	text: string;
	/** Optional foreground color. */
	fg?: AnsiColor;
	/** Optional background color. */
	bg?: AnsiColor;
	/** True when the run uses bold text. */
	bold?: true;
}

/** Result of `trimLines`. */
export interface TrimmedLines {
	/** Retained lines, in their original order. */
	lines: string[];
	/** Number of leading lines dropped. */
	omitted: number;
}

const colors: readonly AnsiColor[] = ['black', 'red', 'green', 'yellow', 'blue', 'magenta', 'cyan', 'white'];
const brightColors: readonly AnsiColor[] = [
	'brightBlack',
	'brightRed',
	'brightGreen',
	'brightYellow',
	'brightBlue',
	'brightMagenta',
	'brightCyan',
	'brightWhite',
];

interface Style {
	fg?: AnsiColor;
	bg?: AnsiColor;
	bold?: true;
}

/** Applies SGR parameters to `style`; unsupported codes (including 38/48 extended colors) are skipped. */
function applyCodes(style: Style, codes: number[]): void {
	for (let i = 0; i < codes.length; i++) {
		const code = codes[i];
		if (code === 0) {
			delete style.fg;
			delete style.bg;
			delete style.bold;
		} else if (code === 1) style.bold = true;
		else if (code === 22) delete style.bold;
		else if (code >= 30 && code <= 37) style.fg = colors[code - 30];
		else if (code >= 90 && code <= 97) style.fg = brightColors[code - 90];
		else if (code === 39) delete style.fg;
		else if (code >= 40 && code <= 47) style.bg = colors[code - 40];
		else if (code >= 100 && code <= 107) style.bg = brightColors[code - 100];
		else if (code === 49) delete style.bg;
		else if (code === 38 || code === 48) i += codes[i + 1] === 5 ? 2 : codes[i + 1] === 2 ? 4 : 0;
	}
}

/**
 * Parses SGR escape sequences (`ESC [ params m`) of one line into styled spans.
 *
 * Supported: 0 reset, 1 bold, 22 normal weight, 30–37 / 90–97 foreground, 39 default foreground, 40–47 / 100–107
 * background, 49 default background. A well-formed SGR sequence is always consumed; codes it contains that are not
 * supported (underline, 256/true color, ...) are ignored. Anything else that starts with ESC (other CSI sequences,
 * lone or truncated ESC, bad parameter characters) is kept as literal text. Text is otherwise unchanged. Adjacent
 * runs with the same style are merged and empty runs are omitted, so an empty line gives `[]`. Never throws.
 */
export function parseAnsi(line: string): AnsiSpan[] {
	const spans: AnsiSpan[] = [];
	const style: Style = {};
	let buffer = '';
	const flush = (): void => {
		if (buffer === '') return;
		const last = spans[spans.length - 1];
		if (last && last.fg === style.fg && last.bg === style.bg && last.bold === style.bold) last.text += buffer;
		else spans.push({ text: buffer, ...style });
		buffer = '';
	};
	let i = 0;
	while (i < line.length) {
		const escape = line.indexOf('\u001b', i);
		if (escape === -1) {
			buffer += line.slice(i);
			break;
		}
		buffer += line.slice(i, escape);
		i = escape;
		let end = escape + 2;
		if (line[escape + 1] === '[') {
			while (end < line.length && /[0-9;]/.test(line[end])) end++;
		}
		if (line[escape + 1] === '[' && line[end] === 'm') {
			flush();
			const params = line.slice(escape + 2, end);
			applyCodes(style, params === '' ? [0] : params.split(';').map((part) => (part === '' ? 0 : Number(part))));
			i = end + 1;
		} else {
			buffer += '\u001b';
			i = escape + 1;
		}
	}
	flush();
	return spans;
}

/**
 * Splits text into lines on `\n` or `\r\n`. One trailing terminator does not add an empty last line, so `'a\n'` gives
 * `['a']`, `'a\n\n'` gives `['a', '']` and `''` gives `[]`. A lone `\r` is kept in the line.
 */
export function splitLines(text: string): string[] {
	if (text === '') return [];
	const lines = text.split(/\r?\n/);
	if (lines[lines.length - 1] === '') lines.pop();
	return lines;
}

/**
 * Keeps the last `maxLines` lines. `omitted` is the number of dropped leading lines. Returns `lines` itself when
 * nothing is dropped.
 *
 * @throws {TypeError} If `maxLines` is not a non-negative integer.
 */
export function trimLines(lines: string[], maxLines: number): TrimmedLines {
	if (!Number.isInteger(maxLines) || maxLines < 0) throw new TypeError('maxLines must be a non-negative integer');
	if (lines.length <= maxLines) return { lines, omitted: 0 };
	return { lines: lines.slice(lines.length - maxLines), omitted: lines.length - maxLines };
}
