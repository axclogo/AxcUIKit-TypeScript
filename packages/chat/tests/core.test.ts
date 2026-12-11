import assert from 'node:assert/strict';
import test from 'node:test';
import { UIKitError } from '@axclogo/uikit/shared';
import {
	applyChatEvent,
	ChatEventError,
	ChatValidationError,
	formatDuration,
	formatTokens,
	formatUsage,
	parseChatMessages,
	safeHref,
	type ChatIssue,
	type ChatMessage,
	type ChatPart,
} from '../src/core/index.js';
const artifact = { id: 'f1', title: 'report', kind: 'file', size: 10, viewUrl: '/v', downloadUrl: '/d' };
const parts: ChatPart[] = [
	{ id: 'p1', type: 'text', text: 'hello' },
	{ id: 'p2', type: 'reasoning', text: 'hmm', status: 'running', title: 'Think' },
	{
		id: 'p3',
		type: 'tool',
		toolCallId: 'c1',
		toolName: 'search',
		title: 'Search',
		status: 'done',
		args: { q: 1 },
		argsPreview: '{"q":1}',
		summary: 'ok',
		output: [1, null],
		error: 'none',
		durationMs: 12.5,
		artifacts: [artifact],
	},
	{ id: 'p4', type: 'artifact', artifact, summary: 's' },
	{ id: 'p5', type: 'notice', tone: 'warning', text: 'careful' },
	{ id: 'p6', type: 'error', message: 'boom', retryable: true },
	{ id: 'p7', type: 'custom', kind: 'chart', data: null },
];
const full: ChatMessage = {
	id: 'm1',
	role: 'assistant',
	actorId: 'a1',
	createdAt: '2024-02-29T10:00:00.123+08:00',
	status: 'done',
	parts,
	attachments: [{ id: 'x', name: 'a.png', contentType: 'image/png', url: 'blob:x', size: 0 }],
	usage: { inputTokens: 1, outputTokens: 0, cachedTokens: 2 },
	actions: { copy: true, retry: false, regenerate: true, edit: true, fork: true, feedback: true },
};
const minimal: ChatMessage = {
	id: 'm2',
	role: 'user',
	actorId: 'u',
	createdAt: '2024-01-01T00:00:00Z',
	status: 'pending',
	parts: [],
};
function clone<T>(value: T): T {
	return structuredClone(value);
}
function issues(input: unknown): readonly ChatIssue[] {
	try {
		parseChatMessages(input);
	} catch (error) {
		assert.ok(error instanceof ChatValidationError, 'expected ChatValidationError');
		return error.issues;
	}
	assert.fail('expected validation issues');
}
/** A message edited without type checks, so tests can break the contract on purpose. */
type Draft = ReturnType<typeof JSON.parse>;
/** Parse one message mutated by `change` and return its issues. */
function mutated(change: (message: Draft) => void): readonly ChatIssue[] {
	const message = clone(full) as unknown as Draft;
	change(message);
	return issues([message]);
}
test('validation and event errors share the UIKit structured error base', () => {
	assert.throws(
		() => parseChatMessages(null),
		(error: unknown) => error instanceof UIKitError && error instanceof ChatValidationError,
	);
	assert.throws(
		() => applyChatEvent([], { type: 'message.remove', id: 'missing' }),
		(error: unknown) =>
			error instanceof UIKitError &&
			error instanceof ChatEventError &&
			error.code === 'unknownMessage' &&
			error.issues[0].code === 'unknownMessage',
	);
});

test('every valid shape is accepted and returned as provided', () => {
	const input = [full, minimal];
	const result = parseChatMessages(input);
	assert.equal(result, input);
	assert.equal(result[0], full);
	assert.deepEqual(parseChatMessages([]), []);
	for (const role of ['user', 'assistant', 'system'])
		assert.equal(parseChatMessages([{ ...minimal, role }]).length, 1, role);
	for (const status of ['pending', 'streaming', 'done', 'failed', 'aborted'])
		assert.equal(parseChatMessages([{ ...minimal, status }]).length, 1, status);
	for (const status of ['pending', 'running', 'done', 'failed', 'aborted'])
		assert.equal(
			parseChatMessages([{ ...minimal, parts: [{ id: 'r', type: 'reasoning', text: '', status }] }]).length,
			1,
			status,
		);
	for (const createdAt of ['2024-01-01T00:00:00Z', '2024-12-31T23:59:59.9-05:30', '2023-02-28T12:00:00+00:00'])
		assert.equal(parseChatMessages([{ ...minimal, createdAt }]).length, 1, createdAt);
	for (const tone of ['info', 'warning', 'error'])
		assert.equal(
			parseChatMessages([{ ...minimal, parts: [{ id: 'n', type: 'notice', tone, text: '' }] }]).length,
			1,
			tone,
		);
});
test('optional values and any-typed payloads may take any value', () => {
	const tool = (extra: object): unknown[] => [
		{ ...minimal, parts: [{ id: 't', type: 'tool', toolCallId: 'c', toolName: 'n', status: 'pending', ...extra }] },
	];
	for (const value of [undefined, null, 0, '', [], { a: 1 }])
		assert.equal(parseChatMessages(tool({ args: value, output: value })).length, 1);
	assert.equal(parseChatMessages(tool({ title: undefined, durationMs: undefined })).length, 1);
	const custom = (data: unknown) => [{ ...minimal, parts: [{ id: 'c', type: 'custom', kind: 'k', data }] }];
	for (const data of [undefined, 1, 'x', null]) assert.equal(parseChatMessages(custom(data)).length, 1);
});
test('non-array input is a single issue at the root', () => {
	for (const input of [null, undefined, {}, 'x', 1])
		assert.deepEqual(issues(input), [{ code: 'type', path: ['messages'] }]);
});
test('messages must be objects with the required fields', () => {
	assert.deepEqual(issues([null, 3, []]), [
		{ code: 'type', path: ['messages', 0] },
		{ code: 'type', path: ['messages', 1] },
		{ code: 'type', path: ['messages', 2] },
	]);
	assert.deepEqual(
		issues([{}]),
		['id', 'role', 'actorId', 'createdAt', 'status', 'parts'].map((key) => ({
			code: 'required',
			path: ['messages', 0, key],
		})),
	);
	assert.deepEqual(
		mutated((m) => {
			m.id = '';
			m.actorId = 3;
			m.role = 'bot';
			m.status = 'ok';
			m.parts = {};
		}),
		[
			{ code: 'type', path: ['messages', 0, 'id'] },
			{ code: 'enum', path: ['messages', 0, 'role'] },
			{ code: 'type', path: ['messages', 0, 'actorId'] },
			{ code: 'enum', path: ['messages', 0, 'status'] },
			{ code: 'type', path: ['messages', 0, 'parts'] },
		],
	);
});
test('unknown keys are rejected at every level', () => {
	assert.deepEqual(
		mutated((m) => {
			m.extra = 1;
			m.parts[0].extra = 1;
			m.attachments[0].extra = 1;
			m.usage.extra = 1;
			m.actions.extra = 1;
			m.parts[2].artifacts[0].extra = 1;
			m.parts[3].artifact.extra = 1;
		}),
		[
			{ code: 'unknownKey', path: ['messages', 0, 'extra'] },
			{ code: 'unknownKey', path: ['messages', 0, 'parts', 0, 'extra'] },
			{ code: 'unknownKey', path: ['messages', 0, 'parts', 2, 'artifacts', 0, 'extra'] },
			{ code: 'unknownKey', path: ['messages', 0, 'parts', 3, 'artifact', 'extra'] },
			{ code: 'unknownKey', path: ['messages', 0, 'attachments', 0, 'extra'] },
			{ code: 'unknownKey', path: ['messages', 0, 'usage', 'extra'] },
			{ code: 'unknownKey', path: ['messages', 0, 'actions', 'extra'] },
		],
	);
	const withDetail = [{ ...minimal, parts: [{ id: 'p', type: 'text', text: '', detail: 'x' }] }];
	assert.deepEqual(issues(withDetail), [{ code: 'unknownKey', path: ['messages', 0, 'parts', 0, 'detail'] }]);
});
test('a part of another type does not accept fields of a different type', () => {
	const text = [{ ...minimal, parts: [{ id: 'p', type: 'text', text: 'a', status: 'done' }] }];
	assert.deepEqual(issues(text), [{ code: 'unknownKey', path: ['messages', 0, 'parts', 0, 'status'] }]);
});
test('part types: unknown, missing, non-object and wrong fields', () => {
	const at = (part: unknown) => issues([{ ...minimal, parts: [part] }]);
	assert.deepEqual(at({ id: 'p', type: 'video' }), [{ code: 'enum', path: ['messages', 0, 'parts', 0, 'type'] }]);
	assert.deepEqual(at({ id: 'p' }), [{ code: 'enum', path: ['messages', 0, 'parts', 0, 'type'] }]);
	assert.deepEqual(at({ id: 'p', type: 'toString' }), [{ code: 'enum', path: ['messages', 0, 'parts', 0, 'type'] }]);
	assert.deepEqual(at({ id: 'p', type: 3 }), [{ code: 'enum', path: ['messages', 0, 'parts', 0, 'type'] }]);
	assert.deepEqual(at('text'), [{ code: 'type', path: ['messages', 0, 'parts', 0] }]);
	assert.deepEqual(at({ type: 'text', text: 1 }), [
		{ code: 'required', path: ['messages', 0, 'parts', 0, 'id'] },
		{ code: 'type', path: ['messages', 0, 'parts', 0, 'text'] },
	]);
	assert.deepEqual(at({ id: 'p', type: 'reasoning', text: '', status: 'live', title: 1 }), [
		{ code: 'enum', path: ['messages', 0, 'parts', 0, 'status'] },
		{ code: 'type', path: ['messages', 0, 'parts', 0, 'title'] },
	]);
	assert.deepEqual(at({ id: 'p', type: 'tool', toolCallId: '', toolName: 1, status: 'x', artifacts: {} }), [
		{ code: 'type', path: ['messages', 0, 'parts', 0, 'toolCallId'] },
		{ code: 'type', path: ['messages', 0, 'parts', 0, 'toolName'] },
		{ code: 'enum', path: ['messages', 0, 'parts', 0, 'status'] },
		{ code: 'type', path: ['messages', 0, 'parts', 0, 'artifacts'] },
	]);
	assert.deepEqual(
		at({
			id: 'p',
			type: 'tool',
			toolCallId: 'c',
			toolName: 'n',
			status: 'done',
			durationMs: -1,
			artifacts: [null],
		}),
		[
			{ code: 'range', path: ['messages', 0, 'parts', 0, 'durationMs'] },
			{ code: 'type', path: ['messages', 0, 'parts', 0, 'artifacts', 0] },
		],
	);
	assert.deepEqual(at({ id: 'p', type: 'artifact' }), [
		{ code: 'required', path: ['messages', 0, 'parts', 0, 'artifact'] },
	]);
	assert.deepEqual(at({ id: 'p', type: 'artifact', artifact: { id: 'a', title: 'a', kind: '' }, summary: 1 }), [
		{ code: 'type', path: ['messages', 0, 'parts', 0, 'artifact', 'kind'] },
		{ code: 'type', path: ['messages', 0, 'parts', 0, 'summary'] },
	]);
	assert.deepEqual(at({ id: 'p', type: 'notice', tone: 'loud', text: 'x' }), [
		{ code: 'enum', path: ['messages', 0, 'parts', 0, 'tone'] },
	]);
	assert.deepEqual(at({ id: 'p', type: 'error', message: 'x', retryable: 'yes' }), [
		{ code: 'type', path: ['messages', 0, 'parts', 0, 'retryable'] },
	]);
	assert.deepEqual(at({ id: 'p', type: 'error', message: 'x' }), [
		{ code: 'required', path: ['messages', 0, 'parts', 0, 'retryable'] },
	]);
	assert.deepEqual(at({ id: 'p', type: 'custom', kind: 'k' }), [
		{ code: 'required', path: ['messages', 0, 'parts', 0, 'data'] },
	]);
	assert.deepEqual(at({ id: 'p', type: 'custom', data: 1 }), [
		{ code: 'required', path: ['messages', 0, 'parts', 0, 'kind'] },
	]);
});
test('duplicate message ids and duplicate part ids within a message', () => {
	assert.deepEqual(issues([minimal, { ...minimal }, { ...minimal, id: 'other' }]), [
		{ code: 'duplicateId', path: ['messages', 1, 'id'] },
	]);
	const twice = {
		...minimal,
		parts: [
			{ id: 'p', type: 'text', text: '' },
			{ id: 'p', type: 'notice', tone: 'info', text: '' },
		],
	};
	assert.deepEqual(issues([twice]), [{ code: 'duplicateId', path: ['messages', 0, 'parts', 1, 'id'] }]);
	// The same part id in different messages is fine.
	const other = { ...twice, id: 'm9', parts: [twice.parts[0]] };
	assert.equal(parseChatMessages([{ ...twice, parts: [twice.parts[0]] }, other]).length, 2);
});
test('createdAt must be an ISO 8601 timestamp with a time zone', () => {
	for (const createdAt of [
		'yesterday',
		'2024-01-01',
		'2024-01-01 10:00:00Z',
		'2024-01-01T10:00:00',
		'2024-01-01T10:00Z',
		'2024-13-01T00:00:00Z',
		'2024-02-30T00:00:00Z',
		'2023-02-29T00:00:00Z',
		'2024-01-01T24:00:00Z',
		'2024-01-01T10:60:00Z',
		'2024-01-01T10:00:00+25:00',
		1704067200000,
		null,
	])
		assert.deepEqual(
			mutated((m) => (m.createdAt = createdAt)),
			[{ code: 'date', path: ['messages', 0, 'createdAt'] }],
			String(createdAt),
		);
});
test('usage and sizes must be non-negative finite numbers; token counts are integers', () => {
	assert.deepEqual(
		mutated((m) => {
			m.usage = { inputTokens: -1, outputTokens: 1.5, cachedTokens: Number.NaN };
		}),
		[
			{ code: 'range', path: ['messages', 0, 'usage', 'inputTokens'] },
			{ code: 'range', path: ['messages', 0, 'usage', 'outputTokens'] },
			{ code: 'range', path: ['messages', 0, 'usage', 'cachedTokens'] },
		],
	);
	assert.deepEqual(
		mutated((m) => (m.usage = { inputTokens: '1' })),
		[
			{ code: 'type', path: ['messages', 0, 'usage', 'inputTokens'] },
			{ code: 'required', path: ['messages', 0, 'usage', 'outputTokens'] },
		],
	);
	assert.deepEqual(
		mutated((m) => {
			m.attachments[0].size = -5;
			m.parts[2].artifacts[0].size = Infinity;
		}),
		[
			{ code: 'range', path: ['messages', 0, 'parts', 2, 'artifacts', 0, 'size'] },
			// The fixture shares one artifact object between parts 2 and 3.
			{ code: 'range', path: ['messages', 0, 'parts', 3, 'artifact', 'size'] },
			{ code: 'range', path: ['messages', 0, 'attachments', 0, 'size'] },
		],
	);
	assert.deepEqual(
		mutated((m) => (m.usage = null)),
		[{ code: 'type', path: ['messages', 0, 'usage'] }],
	);
});
test('attachments and actions are validated', () => {
	assert.deepEqual(
		mutated((m) => {
			m.attachments = [{ id: 'x', name: '', contentType: 1 }, 7];
			m.actions.copy = 'yes';
		}),
		[
			{ code: 'type', path: ['messages', 0, 'attachments', 0, 'name'] },
			{ code: 'type', path: ['messages', 0, 'attachments', 0, 'contentType'] },
			{ code: 'required', path: ['messages', 0, 'attachments', 0, 'url'] },
			{ code: 'type', path: ['messages', 0, 'attachments', 1] },
			{ code: 'type', path: ['messages', 0, 'actions', 'copy'] },
		],
	);
	assert.deepEqual(
		mutated((m) => (m.attachments = 'none')),
		[{ code: 'type', path: ['messages', 0, 'attachments'] }],
	);
});
test('valid values are never coerced, cloned or defaulted', () => {
	const input = [clone(full)];
	const before = JSON.stringify(input);
	const result = parseChatMessages(input);
	assert.equal(result[0], input[0]);
	assert.equal(JSON.stringify(input), before);
});
const base = (): ChatMessage[] => [
	{ ...minimal, id: 'a' },
	{
		...minimal,
		id: 'b',
		role: 'assistant',
		status: 'streaming',
		parts: [
			{ id: 't', type: 'text', text: 'he' },
			{ id: 'r', type: 'reasoning', text: 'a', status: 'running' },
			{ id: 'k', type: 'tool', toolCallId: 'c', toolName: 'n', status: 'running' },
			{ id: 'k2', type: 'tool', toolCallId: 'c2', toolName: 'n', status: 'done', argsPreview: '{' },
			{ id: 'n', type: 'notice', tone: 'info', text: 'x' },
		],
	},
	{ ...minimal, id: 'c' },
];
function frozen<T>(value: T): T {
	if (value && typeof value === 'object') for (const item of Object.values(value)) frozen(item);
	return Object.freeze(value);
}
test('message.upsert appends or replaces in place without touching other messages', () => {
	const start = frozen(base());
	const added = applyChatEvent(start, { type: 'message.upsert', message: { ...minimal, id: 'd' } });
	assert.deepEqual(
		added.map((m) => m.id),
		['a', 'b', 'c', 'd'],
	);
	assert.equal(added[0], start[0]);
	const next = { ...minimal, id: 'b', status: 'done' as const };
	const replaced = applyChatEvent(start, { type: 'message.upsert', message: next });
	assert.deepEqual(
		replaced.map((m) => m.id),
		['a', 'b', 'c'],
	);
	assert.equal(replaced[1], next);
	assert.equal(replaced[0], start[0]);
	assert.equal(replaced[2], start[2]);
	assert.notEqual(replaced, start);
});
test('message.remove removes one message and throws for an unknown id', () => {
	const start = frozen(base());
	const result = applyChatEvent(start, { type: 'message.remove', id: 'b' });
	assert.deepEqual(
		result.map((m) => m.id),
		['a', 'c'],
	);
	assert.equal(result[1], start[2]);
	assert.throws(
		() => applyChatEvent(start, { type: 'message.remove', id: 'zz' }),
		(e) => e instanceof ChatEventError && e.code === 'unknownMessage',
	);
});
test('part.upsert appends or replaces a part and throws for an unknown message', () => {
	const start = frozen(base());
	const part: ChatPart = { id: 'new', type: 'text', text: 'x' };
	const added = applyChatEvent(start, { type: 'part.upsert', messageId: 'b', part });
	assert.deepEqual(
		added[1].parts.map((p) => p.id),
		['t', 'r', 'k', 'k2', 'n', 'new'],
	);
	assert.equal(added[0], start[0]);
	assert.equal(added[2], start[2]);
	assert.equal(added[1].parts[0], start[1].parts[0]);
	const swap: ChatPart = { id: 'r', type: 'reasoning', text: 'z', status: 'done' };
	const replaced = applyChatEvent(start, { type: 'part.upsert', messageId: 'b', part: swap });
	assert.equal(replaced[1].parts[1], swap);
	assert.equal(replaced[1].parts.length, 5);
	assert.throws(() => applyChatEvent(start, { type: 'part.upsert', messageId: 'zz', part }), ChatEventError);
});
test('part.delta appends text, reasoning text and argsPreview', () => {
	const start = frozen(base());
	const delta = (partId: string, field: 'text' | 'argsPreview', text: string) =>
		applyChatEvent(start, { type: 'part.delta', messageId: 'b', partId, field, text });
	const text = delta('t', 'text', 'llo');
	assert.deepEqual(text[1].parts[0], { id: 't', type: 'text', text: 'hello' });
	assert.equal(text[1].parts[1], start[1].parts[1]);
	assert.equal(text[0], start[0]);
	assert.deepEqual(delta('r', 'text', 'b')[1].parts[1], { id: 'r', type: 'reasoning', text: 'ab', status: 'running' });
	assert.equal((delta('k', 'argsPreview', '{"a"')[1].parts[2] as { argsPreview: string }).argsPreview, '{"a"');
	assert.equal((delta('k2', 'argsPreview', '}')[1].parts[3] as { argsPreview: string }).argsPreview, '{}');
	assert.equal(delta('t', 'text', '')[1].parts[0].type, 'text');
});
test('part.delta throws for unknown ids and for a type or field mismatch', () => {
	const start = frozen(base());
	const run = (messageId: string, partId: string, field: 'text' | 'argsPreview') => () =>
		applyChatEvent(start, { type: 'part.delta', messageId, partId, field, text: 'x' });
	assert.throws(run('zz', 't', 'text'), (e) => e instanceof ChatEventError && e.code === 'unknownMessage');
	assert.throws(run('b', 'zz', 'text'), (e) => e instanceof ChatEventError && e.code === 'unknownPart');
	for (const [part, field] of [
		['t', 'argsPreview'],
		['r', 'argsPreview'],
		['k', 'text'],
		['n', 'text'],
		['n', 'argsPreview'],
	] as const)
		assert.throws(
			run('b', part, field),
			(e) => e instanceof ChatEventError && e.code === 'invalidDelta',
			`${part}.${field}`,
		);
});
test('message.finish sets the status and settles unfinished parts', () => {
	const start = frozen(base());
	for (const status of ['done', 'aborted', 'failed'] as const) {
		const result = applyChatEvent(start, { type: 'message.finish', messageId: 'b', status });
		assert.equal(result[1].status, status);
		assert.deepEqual(
			result[1].parts.map((p) => ('status' in p ? p.status : undefined)),
			[undefined, status, status, 'done', undefined],
		);
		assert.equal(result[1].parts[0], start[1].parts[0]);
		assert.equal(result[1].parts[3], start[1].parts[3]);
		assert.equal(result[0], start[0]);
		assert.equal(result[2], start[2]);
	}
	assert.throws(
		() => applyChatEvent(start, { type: 'message.finish', messageId: 'zz', status: 'done' }),
		ChatEventError,
	);
});
test('message.finish with an error appends one non-retryable error part', () => {
	const start = frozen(base());
	const once = applyChatEvent(start, { type: 'message.finish', messageId: 'b', status: 'failed', error: 'bad' });
	const last = once[1].parts.at(-1);
	assert.deepEqual(last, { id: 'error:b', type: 'error', message: 'bad', retryable: false });
	assert.equal(once[1].parts.length, 6);
	const twice = applyChatEvent(once, { type: 'message.finish', messageId: 'b', status: 'failed', error: 'worse' });
	assert.equal(twice[1].parts.length, 6);
	assert.deepEqual(twice[1].parts.at(-1), { id: 'error:b', type: 'error', message: 'worse', retryable: false });
});
test('applyChatEvent never mutates its inputs', () => {
	const start = base();
	const snapshot = JSON.stringify(start);
	const events = [
		{ type: 'message.upsert', message: minimal },
		{ type: 'message.remove', id: 'a' },
		{ type: 'part.upsert', messageId: 'b', part: { id: 'q', type: 'text', text: '' } },
		{ type: 'part.delta', messageId: 'b', partId: 't', field: 'text', text: 'x' },
		{ type: 'message.finish', messageId: 'b', status: 'failed', error: 'e' },
	] as const;
	for (const event of events) applyChatEvent(start, event);
	assert.equal(JSON.stringify(start), snapshot);
});
test('safeHref allows http(s), mailto, root-relative paths and anchors', () => {
	for (const href of [
		'http://example.com',
		'https://example.com/a?b=1#c',
		'HTTPS://EXAMPLE.COM',
		'mailto:a@b.com',
		'MAILTO:a@b.com',
		'/path',
		'/',
		'/a/b?c#d',
		'#a',
		'#',
	])
		assert.equal(safeHref(href), href, href);
});
test('safeHref denies other schemes, protocol-relative, relative and malformed values', () => {
	for (const href of [
		'',
		'javascript:alert(1)',
		'JavaScript:alert(1)',
		' javascript:alert(1)',
		'java\nscript:alert(1)',
		'java\tscript:alert(1)',
		'\u0000javascript:alert(1)',
		'data:text/html,x',
		'vbscript:x',
		'file:///etc/passwd',
		'ftp://example.com',
		'tel:123',
		'//evil.com',
		'//evil.com/a',
		'/\\evil.com',
		'\\\\evil.com',
		'a/b',
		'./a',
		'../a',
		'a.html',
		'example.com',
		'?q=1',
		'mailto:',
		'http:',
		'http://',
		'https:///path',
		'http://exa mple.com',
		'/a b',
	])
		assert.equal(safeHref(href), undefined, JSON.stringify(href));
});
test('formatTokens', () => {
	const cases: [number, string][] = [
		[0, '0'],
		[1, '1'],
		[999, '999'],
		[999.4, '999'],
		[1000, '1k'],
		[1049, '1k'],
		[1050, '1.1k'],
		[1234, '1.2k'],
		[12345, '12.3k'],
		[999499, '999.5k'],
		[999950, '1M'],
		[999999, '1M'],
		[1_000_000, '1M'],
		[1_500_000, '1.5M'],
		[2_000_000_000, '2B'],
		[1_234_000_000_000, '1234B'],
	];
	for (const [count, expected] of cases) assert.equal(formatTokens(count), expected, String(count));
});
test('formatUsage', () => {
	assert.equal(
		formatUsage({ inputTokens: 1234, outputTokens: 340, cachedTokens: 800 }),
		'输入 1.2k · 输出 340 · 缓存 800',
	);
	assert.equal(formatUsage({ inputTokens: 0, outputTokens: 0 }), '输入 0 · 输出 0');
	assert.equal(formatUsage({ inputTokens: 5, outputTokens: 1, cachedTokens: 0 }), '输入 5 · 输出 1 · 缓存 0');
});
test('formatDuration', () => {
	const cases: [number, string][] = [
		[0, '0ms'],
		[850, '850ms'],
		[999, '999ms'],
		[1000, '1s'],
		[1500, '1.5s'],
		[12000, '12s'],
		[59940, '59.9s'],
		[59950, '1min'],
		[60000, '1min'],
		[65000, '1min 5s'],
		[120000, '2min'],
		[3_600_000, '60min'],
	];
	for (const [ms, expected] of cases) assert.equal(formatDuration(ms), expected, String(ms));
});
