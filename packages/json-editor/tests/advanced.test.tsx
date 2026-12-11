import './setup.js';
import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { UIKitError } from '@axclogo/uikit/shared';
import {
	JsonConfigurationError,
	JsonEditor,
	jsonSchemaToField,
	type JsonContent,
	type JsonField,
	type JsonFieldDefinition,
	type JsonValue,
} from '../src';
import { change, input } from './helpers';
afterEach(async () => {
	await act(async () => cleanup());
});
const fields: JsonField[] = [
	{ name: 'title', label: '标题' },
	{ name: 'timeout', label: '超时', dataType: 'number', advanced: true, required: true },
	{ name: 'note', label: '备注', advanced: true },
	{
		name: 'owner',
		label: '负责人',
		fields: [
			{ name: 'name', label: '姓名' },
			{ name: 'token', label: '令牌', advanced: true },
		],
	},
];
const initial = { title: 't', timeout: 5, note: 'n', owner: { name: 'a', token: 'k' } };
function Host({
	value = initial,
	items = fields,
	...props
}: {
	value?: JsonValue;
	items?: JsonField[];
	readOnly?: boolean;
	disabled?: boolean;
}) {
	const [content, setContent] = useState<JsonContent>({ kind: 'value', value });
	return (
		<>
			<JsonEditor fields={items} content={content} onChange={setContent} {...props} />
			<output data-testid="out">{content.kind === 'value' ? JSON.stringify(content.value) : content.text}</output>
		</>
	);
}
// DOM order: the nested owner section comes before the root section.
const closed = () => screen.getAllByRole('button', { name: '展开 · 高级配置' });
const openRoot = () => fireEvent.click(closed().at(-1)!);
const collapseRoot = () => fireEvent.click(screen.getAllByRole('button', { name: '收起 · 高级配置' }).at(-1)!);
const out = () => screen.getByTestId('out').textContent;
test('groups advanced fields under a collapsed header with a count', () => {
	render(<Host />);
	assert.ok(screen.getByText('高级配置（2）'));
	assert.ok(screen.getByText('高级配置（1）'));
	assert.equal(closed().length, 2);
	assert.equal(closed()[0].getAttribute('aria-expanded'), 'false');
	assert.equal(screen.queryByText('超时'), null);
	assert.equal(screen.queryByText('备注'), null);
	assert.ok(screen.getByText('标题'));
});
test('expands and collapses without changing data', () => {
	render(<Host />);
	const before = out();
	openRoot();
	assert.ok(screen.getByText('超时'));
	assert.ok(screen.getByText('备注'));
	assert.equal(screen.getAllByRole('button', { name: '收起 · 高级配置' }).length, 1);
	assert.equal(closed().length, 1);
	change(input('备注'), 'changed');
	assert.equal(out(), JSON.stringify({ ...initial, note: 'changed' }));
	collapseRoot();
	assert.equal(screen.queryByText('备注'), null);
	openRoot();
	assert.equal((input('备注') as HTMLInputElement).value, 'changed');
	assert.notEqual(before, out());
});
test('keeps key order and shows the required star on advanced fields', () => {
	render(<Host />);
	openRoot();
	const star = screen.getByLabelText('必填');
	const line = star.closest('.axc-json-line')!;
	assert.ok(line.textContent?.includes('超时'));
	change(input('标题'), 'x');
	assert.deepEqual(Object.keys(JSON.parse(out()!)), ['title', 'timeout', 'note', 'owner']);
});
test('marks a collapsed section with an error and clears it on expand', () => {
	render(<Host />);
	openRoot();
	change(input('超时'), '-');
	collapseRoot();
	const title = screen.getByText('高级配置（2）');
	assert.equal(title.closest('[data-invalid]') !== null, true);
	openRoot();
	assert.equal(screen.getByText('高级配置（2）').closest('[data-invalid]'), null);
	assert.equal(screen.getByText('高级配置（1）').closest('[data-invalid]'), null);
});
test('read-only keeps sections toggleable without editing and disabled blocks the toggle', () => {
	const view = render(<Host readOnly />);
	openRoot();
	assert.ok(screen.getByText('备注'));
	view.unmount();
	render(<Host disabled />);
	assert.ok(closed().every((item) => item.hasAttribute('disabled')));
});
test('absent advanced fields still count and no section appears without them', () => {
	render(<Host value={{}} />);
	assert.ok(screen.getByText('高级配置（2）'));
	cleanup();
	render(<Host items={[{ name: 'a' }]} />);
	assert.equal(screen.queryByText(/高级配置/), null);
});
function issues(render_: () => unknown) {
	try {
		render_();
	} catch (error) {
		assert.ok(error instanceof UIKitError && error instanceof JsonConfigurationError);
		return error.issues;
	}
	assert.fail('expected a TypeError');
}
const rejected = (rootField: JsonFieldDefinition) =>
	issues(() => render(<JsonEditor rootField={rootField} content={{ kind: 'value', value: {} }} onChange={() => {}} />));
test('advanced outside an object property throws a structured UIKitError', (context) => {
	context.mock.method(console, 'error', () => {});
	const params = { prop: 'advanced' };
	assert.deepEqual(rejected({ advanced: true }), [{ code: 'invalidAdvancedField', path: [], params }]);
	assert.deepEqual(rejected({ dataType: 'array', items: { advanced: true } }), [
		{ code: 'invalidAdvancedField', path: ['items'], params },
	]);
	assert.deepEqual(rejected({ additionalProperties: { advanced: false } }), [
		{ code: 'invalidAdvancedField', path: ['additionalProperties'], params },
	]);
	assert.deepEqual(rejected({ fields: [{ name: 'a', items: { advanced: true } }] }), [
		{ code: 'invalidAdvancedField', path: ['fields', 'a', 'items'], params },
	]);
});
test('schema conversion never emits advanced', () => {
	const field = jsonSchemaToField({ type: 'object', properties: { a: { type: 'string' } } });
	assert.equal(field.fields?.[0].advanced, undefined);
});
