/** One top-level Markdown block. `open` is true when the block ends inside an unclosed code fence. */
export interface MarkdownBlock {
	text: string;
	open: boolean;
}
const FENCE = /^\s*(`{3,}|~{3,})/;
const LIST_ITEM = /^\s{0,3}(?:[-*+]|\d{1,9}[.)])\s/;
const INDENTED = /^(?: {2}|\t)/;
/**
 * Split Markdown into top-level blocks at blank lines outside code fences. A blank line inside a list or
 * before an indented continuation line does not split, so list items keep their numbering and nesting.
 */
export function splitBlocks(markdown: string): MarkdownBlock[] {
	const lines = markdown.split('\n');
	const blocks: MarkdownBlock[] = [];
	let current: string[] = [];
	let fence: { char: string; length: number } | undefined;
	const flush = () => {
		if (current.length > 0) blocks.push({ text: current.join('\n'), open: false });
		current = [];
	};
	for (let index = 0; index < lines.length; index += 1) {
		const line = lines[index];
		if (fence) {
			current.push(line);
			const close = new RegExp(`^\\s*${fence.char}{${fence.length},}\\s*$`);
			if (close.test(line)) fence = undefined;
			continue;
		}
		if (line.trim() === '') {
			const next = lines.slice(index + 1).find((candidate) => candidate.trim() !== '');
			if (next === undefined) break;
			const continues = INDENTED.test(next) || (LIST_ITEM.test(current[0] ?? '') && LIST_ITEM.test(next));
			if (continues) current.push(line);
			else flush();
			continue;
		}
		const opening = FENCE.exec(line)?.[1];
		if (opening) fence = { char: opening[0], length: opening.length };
		current.push(line);
	}
	flush();
	if (fence && blocks.length > 0) blocks[blocks.length - 1].open = true;
	return blocks;
}
/** A link reference definition such as `[docs]: https://example.com "Docs"`; footnotes (`[^1]:`) are excluded. */
const DEFINITION = /^ {0,3}\[(?!\^)[^\]]+\]:\s*\S/;
/**
 * Link reference definition lines outside code fences, in order. They are added to every block when it is
 * rendered on its own, so `[text][docs]` resolves even when the definition sits in another block.
 */
export function linkDefinitions(markdown: string): string[] {
	const found: string[] = [];
	let fence: { char: string; length: number } | undefined;
	for (const line of markdown.split('\n')) {
		if (fence) {
			if (new RegExp(`^\\s*${fence.char}{${fence.length},}\\s*$`).test(line)) fence = undefined;
			continue;
		}
		const opening = FENCE.exec(line)?.[1];
		if (opening) fence = { char: opening[0], length: opening.length };
		else if (DEFINITION.test(line)) found.push(line);
	}
	return found;
}
