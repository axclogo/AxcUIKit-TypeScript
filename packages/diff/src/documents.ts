import type { DiffHunk } from './core/index.js';

/** Documents compared by the viewer. */
export interface DiffDocuments {
	before: string;
	after: string;
}

/** Header line of a hunk, as in a unified diff. */
function hunkHeader(hunk: DiffHunk): string {
	return `@@ -${hunk.oldStart},${hunk.oldLines} +${hunk.newStart},${hunk.newLines} @@`;
}

/**
 * Builds the two sides of a hunks-only diff. Every hunk starts with its `@@` header line, identical on both sides,
 * so hunks are separated by an unchanged marker. Removed lines appear only before, added lines only after.
 */
export function documentsFromHunks(hunks: readonly DiffHunk[]): DiffDocuments {
	const before: string[] = [];
	const after: string[] = [];
	for (const hunk of hunks) {
		const header = hunkHeader(hunk);
		before.push(header);
		after.push(header);
		for (const line of hunk.lines) {
			if (line.type !== 'add') before.push(line.text);
			if (line.type !== 'remove') after.push(line.text);
		}
	}
	return { before: before.join('\n'), after: after.join('\n') };
}

const prefixes = { context: ' ', add: '+', remove: '-' } as const;

/** Formats hunks as unified diff text (without file headers), the text copied for a hunks-only diff. */
export function hunksToText(hunks: readonly DiffHunk[]): string {
	const lines: string[] = [];
	for (const hunk of hunks) {
		lines.push(hunkHeader(hunk));
		for (const line of hunk.lines) {
			lines.push(prefixes[line.type] + line.text);
			if (line.noNewline) lines.push('\\ No newline at end of file');
		}
	}
	return lines.join('\n');
}
