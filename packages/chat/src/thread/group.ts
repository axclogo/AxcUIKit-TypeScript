import type { ChatPart } from '../core/index.js';
type Tool = Extract<ChatPart, { type: 'tool' }>;
/** A single part, or a run of two or more consecutive tool parts. */
export type PartItem = { kind: 'part'; part: ChatPart } | { kind: 'tools'; id: string; parts: Tool[] };
/** Groups consecutive tool parts. A lone tool part stays a single part. */
export function groupParts(parts: readonly ChatPart[]): PartItem[] {
	const items: PartItem[] = [];
	let run: Tool[] = [];
	const flush = () => {
		if (run.length === 1) items.push({ kind: 'part', part: run[0] });
		else if (run.length > 1) items.push({ kind: 'tools', id: run[0].id, parts: run });
		run = [];
	};
	for (const part of parts) {
		if (part.type === 'tool') run.push(part);
		else {
			flush();
			items.push({ kind: 'part', part });
		}
	}
	flush();
	return items;
}
