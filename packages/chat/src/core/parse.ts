import type { IssuePath } from '@axclogo/uikit/shared';
import type { ChatIssue, ChatIssueCode, ChatMessage } from './types.js';
import { ChatValidationError } from './errors.js';

type Check = (value: unknown, path: IssuePath, issues: ChatIssue[]) => void;
interface Field {
	check: Check;
	optional: boolean;
}
type Shape = Record<string, Field>;
type Dict = Record<string, unknown>;
const ISO = /^(\d{4})-(\d{2})-(\d{2})T([01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d+)?(?:Z|[+-](?:[01]\d|2[0-3]):[0-5]\d)$/;
function object(value: unknown): value is Dict {
	return value !== null && typeof value === 'object' && !Array.isArray(value);
}
function add(issues: ChatIssue[], code: ChatIssueCode, path: IssuePath) {
	issues.push({ code, path });
}
const id: Check = (value, path, issues) => {
	if (typeof value !== 'string' || value === '') add(issues, 'type', path);
};
const string: Check = (value, path, issues) => {
	if (typeof value !== 'string') add(issues, 'type', path);
};
const boolean: Check = (value, path, issues) => {
	if (typeof value !== 'boolean') add(issues, 'type', path);
};
const any: Check = () => {};
const date: Check = (value, path, issues) => {
	const match = typeof value === 'string' ? ISO.exec(value) : null;
	if (match) {
		const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])];
		const calendar = new Date(Date.UTC(year, month - 1, day));
		if (calendar.getUTCFullYear() === year && calendar.getUTCMonth() === month - 1 && calendar.getUTCDate() === day)
			return;
	}
	add(issues, 'date', path);
};
/** A finite number that is not negative; `whole` also requires an integer. */
function number(whole: boolean): Check {
	return (value, path, issues) => {
		if (typeof value !== 'number') add(issues, 'type', path);
		else if (!Number.isFinite(value) || value < 0 || (whole && !Number.isInteger(value))) add(issues, 'range', path);
	};
}
function literal(...allowed: string[]): Check {
	return (value, path, issues) => {
		if (!allowed.includes(value as string)) add(issues, 'enum', path);
	};
}
function list(item: Check): Check {
	return (value, path, issues) => {
		if (!Array.isArray(value)) return add(issues, 'type', path);
		value.forEach((entry: unknown, index) => item(entry, [...path, index], issues));
	};
}
const req = (check: Check): Field => ({ check, optional: false });
const opt = (check: Check): Field => ({ check, optional: true });
/** Validate one object against a shape. Unknown keys are issues; optional keys may be absent or undefined. */
function shaped(fields: Shape): Check {
	return (value, path, issues) => {
		if (!object(value)) return add(issues, 'type', path);
		for (const key of Object.keys(value)) if (!Object.hasOwn(fields, key)) add(issues, 'unknownKey', [...path, key]);
		for (const [key, field] of Object.entries(fields)) {
			const child = [...path, key];
			if (value[key] === undefined && !(field.check === any && key in value)) {
				if (!field.optional) add(issues, 'required', child);
			} else field.check(value[key], child, issues);
		}
	};
}
const status = literal('pending', 'running', 'done', 'failed', 'aborted');
const artifact = shaped({
	id: req(id),
	title: req(id),
	kind: req(id),
	size: opt(number(false)),
	viewUrl: opt(id),
	downloadUrl: opt(id),
});
const partShapes: Record<string, Check> = {
	text: shaped({ id: req(id), type: req(any), text: req(string) }),
	reasoning: shaped({ id: req(id), type: req(any), text: req(string), status: req(status), title: opt(string) }),
	tool: shaped({
		id: req(id),
		type: req(any),
		toolCallId: req(id),
		toolName: req(id),
		title: opt(string),
		status: req(status),
		args: opt(any),
		argsPreview: opt(string),
		summary: opt(string),
		output: opt(any),
		error: opt(string),
		durationMs: opt(number(false)),
		artifacts: opt(list(artifact)),
	}),
	artifact: shaped({ id: req(id), type: req(any), artifact: req(artifact), summary: opt(string) }),
	notice: shaped({ id: req(id), type: req(any), tone: req(literal('info', 'warning', 'error')), text: req(string) }),
	error: shaped({ id: req(id), type: req(any), message: req(string), retryable: req(boolean) }),
	custom: shaped({ id: req(id), type: req(any), kind: req(id), data: req(any) }),
};
const attachment = shaped({
	id: req(id),
	name: req(id),
	contentType: req(id),
	url: req(id),
	size: opt(number(false)),
});
const usage = shaped({
	inputTokens: req(number(true)),
	outputTokens: req(number(true)),
	cachedTokens: opt(number(true)),
});
const actions = shaped({
	copy: opt(boolean),
	retry: opt(boolean),
	regenerate: opt(boolean),
	edit: opt(boolean),
	fork: opt(boolean),
	feedback: opt(boolean),
});
/** A part: dispatch on `type`, then check the shape of that type. Also rejects ids repeated within the message. */
const parts: Check = (value, path, issues) => {
	if (!Array.isArray(value)) return add(issues, 'type', path);
	const seen = new Set<unknown>();
	value.forEach((part: unknown, index) => {
		const at = [...path, index];
		const kind = object(part) ? part.type : undefined;
		if (!object(part)) add(issues, 'type', at);
		else if (typeof kind !== 'string' || !Object.hasOwn(partShapes, kind)) add(issues, 'enum', [...at, 'type']);
		else partShapes[kind](part, at, issues);
		if (object(part) && typeof part.id === 'string' && part.id !== '') {
			if (seen.has(part.id)) add(issues, 'duplicateId', [...at, 'id']);
			seen.add(part.id);
		}
	});
};
const message = shaped({
	id: req(id),
	role: req(literal('user', 'assistant', 'system')),
	actorId: req(id),
	showName: opt(boolean),
	createdAt: req(date),
	status: req(literal('pending', 'streaming', 'done', 'failed', 'aborted')),
	parts: req(parts),
	attachments: opt(list(attachment)),
	usage: opt(usage),
	actions: opt(actions),
});
/**
 * Validate unknown data as a chat message list without coercion, defaults or cloning.
 *
 * The policy is strict: unknown keys, wrong types, unknown part types and literals, non-ISO or
 * impossible `createdAt` values, negative or fractional token counts, and repeated message or part
 * ids are all reported. Every issue is collected in document order; `custom` data, tool `args` and
 * tool `output` are accepted as any value. On success the very same objects are returned.
 *
 * @throws {ChatValidationError} when one or more validation issues are found.
 */
export function parseChatMessages(input: unknown): ChatMessage[] {
	const issues: ChatIssue[] = [];
	if (!Array.isArray(input)) throw new ChatValidationError([{ code: 'type', path: ['messages'] }]);
	const seen = new Set<unknown>();
	input.forEach((entry: unknown, index) => {
		const path: IssuePath = ['messages', index];
		message(entry, path, issues);
		if (object(entry) && typeof entry.id === 'string' && entry.id !== '') {
			if (seen.has(entry.id)) add(issues, 'duplicateId', [...path, 'id']);
			seen.add(entry.id);
		}
	});
	if (issues.length > 0) throw new ChatValidationError(issues);
	return input as ChatMessage[];
}
