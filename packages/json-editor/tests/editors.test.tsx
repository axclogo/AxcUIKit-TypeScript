import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { useState } from 'react';
import {
	JsonObjectEditor,
	ParamObjectEditor,
	type JsonContent,
	type JsonField,
	type JsonObject,
	type JsonValue,
} from '../src';
import { CodeMirrorSourceEditor } from '../src/codemirror';
import { button, change, combo, input, mode, pick, setSource, source, sourceText } from './helpers';
afterEach(cleanup);
test('keeps nested input identity, focus and expansion during polling, edits and schema refreshes', () => {
	const fields: JsonField[] = [
		{ name: 'auth', type: 'object' },
		{ name: 'count', type: 'number' },
	];
	let value: JsonObject = { auth: { cookie: 'initial' }, count: 1 };
	const props = () => ({
		value: structuredClone(value),
		onChange: (next: JsonValue) => {
			assert.ok(next !== null && typeof next === 'object' && !Array.isArray(next));
			value = next;
		},
		fields: structuredClone(fields),
	});
	const view = render(<ParamObjectEditor {...props()} schemaMode="rows" />);
	const original = input('cookie');
	original.focus();
	for (let index = 0; index < 12; index++) {
		view.rerender(<ParamObjectEditor {...props()} schemaMode="rows" />);
		assert.equal(document.activeElement, original);
		change(original, 'typed-' + index);
		assert.equal(input('cookie'), original);
	}
	assert.deepEqual(value, { auth: { cookie: 'typed-11' }, count: 1 });
	value = { count: 2, auth: { cookie: 'external' } };
	fields.push({ name: 'added', default: 'hint' });
	view.rerender(<ParamObjectEditor {...props()} schemaMode="form" />);
	assert.equal(input('cookie'), original);
	assert.equal(document.activeElement, original);
	assert.equal(original.value, 'external');
	assert.equal(input('added').placeholder, 'hint');
	assert.equal(input('added').value, '');
	fireEvent.click(button('收起 · auth'));
	value = { count: 2, auth: { cookie: 'updated while collapsed' } };
	view.rerender(<ParamObjectEditor {...props()} />);
	assert.equal(screen.queryByRole('textbox', { name: 'cookie' }), null);
	fireEvent.click(button('展开 · auth'));
	assert.equal(input('cookie').value, 'updated while collapsed');
});
test('unfinished nested rows stay internal, duplicate keys mark the key input, and explicit empties survive', async () => {
	let value: JsonObject = { data: { '': '', taken: 'original' }, other: [false, 0, null, [], {}] };
	const props = () => ({
		value: structuredClone(value),
		onChange: (next: JsonValue) => {
			assert.ok(next !== null && typeof next === 'object' && !Array.isArray(next));
			value = next;
		},
		fields: [{ name: 'data', type: 'object' as const }],
	});
	const view = render(<ParamObjectEditor {...props()} />);
	fireEvent.click(button('添加 · data'));
	const rowGroup = button('添加 · data').closest<HTMLElement>('.axc-json-row');
	assert.ok(rowGroup);
	const rows = within(rowGroup);
	const newKey = rows.getAllByRole<HTMLInputElement>('textbox', { name: '参数名' }).at(-1);
	const draftInput = rows.getAllByRole<HTMLInputElement>('textbox', { name: '值' }).at(-1);
	assert.ok(newKey);
	assert.ok(draftInput);
	assert.equal(newKey.placeholder, '参数名');
	change(draftInput, 'draft');
	view.rerender(<ParamObjectEditor {...props()} />);
	assert.equal(draftInput.value, 'draft');
	assert.deepEqual(value.data, { '': '', taken: 'original' });
	change(newKey, 'taken');
	assert.equal(newKey.getAttribute('aria-invalid'), 'true');
	assert.equal(screen.queryByRole('alert'), null);
	assert.ok(newKey.closest('.semi-input-wrapper-error'));
	// The message lives in a tooltip, not in an extra row.
	fireEvent.mouseEnter(newKey.closest('.axc-json-hint')!);
	assert.ok(await screen.findAllByText('参数名重复'));
	assert.deepEqual(value.data, { '': '', taken: 'original' });
	change(newKey, ' __proto__ ');
	assert.equal(newKey.getAttribute('aria-invalid'), null);
	assert.deepEqual(value, {
		data: { '': '', taken: 'original', ' __proto__ ': 'draft' },
		other: [false, 0, null, [], {}],
	});
	assert.equal(rows.getAllByRole<HTMLInputElement>('textbox', { name: '参数名' }).at(-1), newKey);
});
test('numeric drafts survive unrelated external changes and use the original field control', () => {
	let value: JsonObject = { other: true };
	const props = () => ({
		value: structuredClone(value),
		onChange: (next: JsonValue) => {
			assert.ok(next !== null && typeof next === 'object' && !Array.isArray(next));
			value = next;
		},
		fields: [{ name: 'count', type: 'number' as const, required: true }],
	});
	const view = render(<ParamObjectEditor {...props()} />);
	const count = input('count');
	count.focus();
	change(count, '-');
	assert.equal(input('count'), count);
	assert.equal(count.value, '-');
	assert.equal(count.getAttribute('aria-invalid'), 'true');
	assert.deepEqual(value, { other: true });
	value = { other: false };
	view.rerender(<ParamObjectEditor {...props()} />);
	assert.equal(input('count'), count);
	assert.equal(document.activeElement, count);
	assert.equal(count.value, '-');
	change(count, '1e');
	assert.equal(count.value, '1e');
	change(count, '-1.5e2');
	assert.deepEqual(value, { count: -150, other: false });
	view.rerender(<ParamObjectEditor {...props()} />);
	assert.equal(count.value, '-1.5e2');
	value = { count: 42, other: false };
	view.rerender(<ParamObjectEditor {...props()} />);
	assert.equal(count.value, '42');
	assert.equal(document.activeElement, count);
});
test('array editing retains the focused child when an external refresh inserts or replaces entries', async () => {
	let value: JsonObject = { list: ['first', 'second'] };
	const props = () => ({
		value: structuredClone(value),
		onChange: (next: JsonValue) => {
			assert.ok(next !== null && typeof next === 'object' && !Array.isArray(next));
			value = next;
		},
		fields: [{ name: 'list', type: 'array' as const }],
	});
	const view = render(<ParamObjectEditor {...props()} />);
	const original = input('2');
	original.focus();
	change(original, 'edited');
	value = { list: ['incoming', 'first', 'edited'] };
	view.rerender(<ParamObjectEditor {...props()} />);
	assert.equal(input('3'), original);
	assert.equal(document.activeElement, original);
	assert.equal(original.value, 'edited');
	fireEvent.click(button('添加 · list'));
	assert.deepEqual(value.list, ['incoming', 'first', 'edited', '']);
	await pick('类型 · 4', '对象');
	assert.deepEqual(value.list, ['incoming', 'first', 'edited', {}]);
	fireEvent.click(button('删除 · 4'));
	assert.deepEqual(value.list, ['incoming', 'first', 'edited']);
});
test('typed select options distinguish empty strings, zero, false and missing values', async () => {
	let value: JsonObject = { noExtraEdits: {}, flags: [] };
	const options = [
		{ value: '', label: 'empty' },
		{ value: 0, label: 'zero' },
		{ value: false, label: 'false' },
	];
	const fields: JsonField[] = [
		{ name: 'mode', options },
		{ name: 'flags', options, multiple: true },
		{ name: 'empty', default: '' },
	];
	const props = () => ({
		value: structuredClone(value),
		onChange: (next: JsonValue) => {
			assert.ok(next !== null && typeof next === 'object' && !Array.isArray(next));
			value = next;
		},
		fields,
	});
	const view = render(<ParamObjectEditor {...props()} allowExtraParams={false} />);
	await pick('mode', 'empty');
	assert.deepEqual(value, { mode: '', noExtraEdits: {}, flags: [] });
	view.rerender(<ParamObjectEditor {...props()} allowExtraParams={false} />);
	await pick('flags', 'zero');
	view.rerender(<ParamObjectEditor {...props()} allowExtraParams={false} />);
	await pick('flags', 'false');
	assert.deepEqual(value, { mode: '', noExtraEdits: {}, flags: [0, false] });
	view.rerender(<ParamObjectEditor {...props()} allowExtraParams={false} />);
	fireEvent.mouseEnter(combo('mode'));
	fireEvent.click(combo('mode').querySelector('.semi-select-clear')!);
	assert.deepEqual(value, { noExtraEdits: {}, flags: [0, false] });
	fireEvent.click(button('添加 · empty'));
	assert.deepEqual(value, { noExtraEdits: {}, flags: [0, false], empty: '' });
});
test('source mode formats once, tracks invalid edits and preserves external or unfixed text', async () => {
	const changes: JsonContent[] = [];
	const valid: { value: JsonValue; content: JsonContent }[] = [];
	function Host() {
		const [content, setContent] = useState<JsonContent>({ kind: 'value', value: { nested: {}, zero: 0 } });
		return (
			<JsonObjectEditor
				content={content}
				onChange={(next) => {
					changes.push(next);
					setContent(next);
				}}
				onValidValueChange={(value, content) => {
					valid.push({ value, content });
				}}
			/>
		);
	}
	render(<Host />);
	const zero = input('zero');
	change(zero, '-');
	assert.equal(mode('JSON').disabled, true);
	change(zero, '0');
	assert.equal(mode('JSON').disabled, false);
	fireEvent.click(mode('JSON'));
	assert.deepEqual(changes, [{ kind: 'text', text: '{\n  "nested": {},\n  "zero": 0\n}' }]);
	const editor = await source();
	setSource(editor, '{');
	assert.equal(sourceText(editor), '{');
	assert.equal(mode('参数').disabled, true);
	assert.equal(screen.getByRole('alert').textContent, '请输入有效的 JSON');
	assert.equal(valid.length, 0);
	const text = '{"nested":{},"zero":0,"s":""}  ';
	setSource(editor, text);
	assert.equal(sourceText(editor), text);
	assert.deepEqual(valid, [{ value: { nested: {}, zero: 0, s: '' }, content: { kind: 'text', text } }]);
	fireEvent.click(mode('参数'));
	assert.equal(input('s').value, '');
	assert.equal(changes.length, 3);
	change(input('s'), 'tree edit');
	assert.deepEqual(valid.at(-1)?.content, { kind: 'value', value: { nested: {}, zero: 0, s: 'tree edit' } });
});
test('externally controlled mode and content override presentation and switches respect readOnly and disabled', async () => {
	const modes: string[] = [];
	const changes: JsonContent[] = [];
	const props = {
		onChange: (content: JsonContent) => changes.push(content),
		onModeChange: (next: string) => modes.push(next),
		readOnly: true,
	};
	const view = render(<JsonObjectEditor {...props} content={{ kind: 'value', value: { x: 'first' } }} mode="params" />);
	assert.equal(input('x').readOnly, true);
	fireEvent.click(mode('JSON'));
	assert.deepEqual(modes, ['json']);
	assert.deepEqual(changes, []);
	assert.equal(input('x').value, 'first');
	view.rerender(<JsonObjectEditor {...props} content={{ kind: 'text', text: '[' }} mode="params" />);
	const editor = await source();
	assert.equal(sourceText(editor), '[');
	assert.equal(editor.getAttribute('aria-readonly'), 'true');
	assert.equal(mode('参数').disabled, true);
	view.rerender(
		<JsonObjectEditor {...props} content={{ kind: 'text', text: '{"x":"external"}' }} mode="json" disabled />,
	);
	assert.equal(sourceText(editor), '{"x":"external"}');
	assert.equal(editor.getAttribute('aria-disabled'), 'true');
	assert.equal(mode('参数').disabled, true);
	fireEvent.click(mode('参数'));
	assert.deepEqual(modes, ['json']);
});
test('the optional CodeMirror adapter exposes source, accessible labeling and access controls', () => {
	const props = {
		label: 'JSON data',
		value: '{"key":"value"}',
		onChange: () => assert.fail('unexpected edit'),
		height: 160,
	};
	const view = render(<CodeMirrorSourceEditor {...props} theme="dark" readOnly />);
	const editor = () => screen.getByRole('textbox', { name: props.label });
	assert.equal(editor().textContent, props.value);
	assert.equal(editor().getAttribute('aria-readonly'), 'true');
	view.rerender(<CodeMirrorSourceEditor {...props} disabled />);
	assert.equal(editor().getAttribute('aria-disabled'), 'true');
	assert.equal(editor().getAttribute('tabindex'), '-1');
});
test('a new parameter shows only the key input, never the label, marker or description of its parent field', () => {
	render(
		<ParamObjectEditor
			value={{}}
			onChange={() => {}}
			rootField={{
				type: 'object',
				additionalProperties: { type: 'string', label: 'Parent label', required: true, description: 'Parent hint' },
			}}
		/>,
	);
	fireEvent.click(button('添加 · 参数'));
	const key = input('参数名');
	assert.equal(key.placeholder, '参数名');
	const line = key.closest<HTMLElement>('.axc-json-name');
	assert.ok(line);
	assert.equal(screen.queryByText('Parent label'), null);
	assert.equal(screen.queryByLabelText('必填'), null);
	assert.equal(line.querySelector('.axc-json-info'), null);
	assert.equal(line.closest('.axc-json-line')?.querySelector('.axc-json-type')?.textContent, '字符串');
});
