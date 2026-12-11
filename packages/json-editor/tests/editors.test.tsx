import './setup.js';
import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { createRef, useState, type CSSProperties } from 'react';
import { JsonEditor, JsonTreeEditor, type JsonContent, type JsonField, type JsonObject, type JsonValue } from '../src';
import { CodeMirrorSourceEditor, type CodeEditorHandle } from '../src/codemirror';
import { button, change, combo, input, mode, pick, setSource, source, sourceText } from './helpers';
afterEach(async () => {
	await act(async () => cleanup());
});
test('keeps nested input identity, focus and expansion during polling, edits and schema refreshes', () => {
	const fields: JsonField[] = [
		{ name: 'auth', dataType: 'object' },
		{ name: 'count', dataType: 'number' },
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
	const view = render(<JsonTreeEditor {...props()} />);
	const original = input('cookie');
	act(() => original.focus());
	for (let index = 0; index < 12; index++) {
		view.rerender(<JsonTreeEditor {...props()} />);
		assert.equal(document.activeElement, original);
		change(original, 'typed-' + index);
		assert.equal(input('cookie'), original);
	}
	assert.deepEqual(value, { auth: { cookie: 'typed-11' }, count: 1 });
	value = { count: 2, auth: { cookie: 'external' } };
	fields.push({ name: 'added', default: 'hint' });
	view.rerender(<JsonTreeEditor {...props()} />);
	assert.equal(input('cookie'), original);
	assert.equal(document.activeElement, original);
	assert.equal(original.value, 'external');
	assert.equal(input('added').placeholder, 'hint');
	assert.equal(input('added').value, '');
	fireEvent.click(button('收起 · auth'));
	value = { count: 2, auth: { cookie: 'updated while collapsed' } };
	view.rerender(<JsonTreeEditor {...props()} />);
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
		fields: [{ name: 'data', dataType: 'object' as const }],
	});
	const view = render(<JsonTreeEditor {...props()} />);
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
	view.rerender(<JsonTreeEditor {...props()} />);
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
		fields: [{ name: 'count', dataType: 'number' as const, required: true }],
	});
	const view = render(<JsonTreeEditor {...props()} />);
	const count = input('count');
	act(() => count.focus());
	change(count, '-');
	assert.equal(input('count'), count);
	assert.equal(count.value, '-');
	assert.equal(count.getAttribute('aria-invalid'), 'true');
	assert.deepEqual(value, { other: true });
	value = { other: false };
	view.rerender(<JsonTreeEditor {...props()} />);
	assert.equal(input('count'), count);
	assert.equal(document.activeElement, count);
	assert.equal(count.value, '-');
	change(count, '1e');
	assert.equal(count.value, '1e');
	change(count, '-1.5e2');
	assert.deepEqual(value, { count: -150, other: false });
	view.rerender(<JsonTreeEditor {...props()} />);
	assert.equal(count.value, '-1.5e2');
	value = { count: 42, other: false };
	view.rerender(<JsonTreeEditor {...props()} />);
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
		fields: [{ name: 'list', dataType: 'array' as const }],
	});
	const view = render(<JsonTreeEditor {...props()} />);
	const original = input('2');
	act(() => original.focus());
	change(original, 'edited');
	value = { list: ['incoming', 'first', 'edited'] };
	view.rerender(<JsonTreeEditor {...props()} />);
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
	const view = render(<JsonTreeEditor {...props()} allowExtraParams={false} />);
	await pick('mode', 'empty');
	assert.deepEqual(value, { mode: '', noExtraEdits: {}, flags: [] });
	view.rerender(<JsonTreeEditor {...props()} allowExtraParams={false} />);
	await pick('flags', 'zero');
	view.rerender(<JsonTreeEditor {...props()} allowExtraParams={false} />);
	await pick('flags', 'false');
	assert.deepEqual(value, { mode: '', noExtraEdits: {}, flags: [0, false] });
	view.rerender(<JsonTreeEditor {...props()} allowExtraParams={false} />);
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
			<JsonEditor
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
	const view = render(<JsonEditor {...props} content={{ kind: 'value', value: { x: 'first' } }} mode="params" />);
	assert.equal(input('x').readOnly, true);
	fireEvent.click(mode('JSON'));
	assert.deepEqual(modes, ['json']);
	assert.deepEqual(changes, []);
	assert.equal(input('x').value, 'first');
	view.rerender(<JsonEditor {...props} content={{ kind: 'text', text: '[' }} mode="params" />);
	const editor = await source();
	assert.equal(sourceText(editor), '[');
	assert.equal(editor.getAttribute('aria-readonly'), 'true');
	assert.equal(mode('参数').disabled, true);
	view.rerender(<JsonEditor {...props} content={{ kind: 'text', text: '{"x":"external"}' }} mode="json" disabled />);
	assert.equal(sourceText(editor), '{"x":"external"}');
	assert.equal(editor.getAttribute('aria-disabled'), 'true');
	assert.equal(mode('参数').disabled, true);
	fireEvent.click(mode('参数'));
	assert.deepEqual(modes, ['json']);
});
test('the optional CodeMirror adapter exposes source, native props, imperative access and access controls', () => {
	const props = {
		label: 'JSON data',
		value: '{"key":"value"}',
		onChange: () => assert.fail('unexpected edit'),
		height: 160,
	};
	const ref = createRef<CodeEditorHandle>();
	const view = render(
		<CodeMirrorSourceEditor
			{...props}
			ref={ref}
			theme="dark"
			data-testid="source-frame"
			className="custom-source"
			style={{ width: 320 }}
		/>,
	);
	const editor = () => screen.getByRole('textbox', { name: props.label });
	const frame = screen.getByTestId('source-frame');
	assert.equal(editor().textContent, props.value);
	assert.equal(frame.style.width, '320px');
	assert.ok(frame.classList.contains('custom-source'));
	assert.ok(ref.current?.getView());
	act(() => ref.current?.focus());
	assert.equal(document.activeElement, editor());
	view.rerender(<CodeMirrorSourceEditor {...props} ref={ref} readOnly />);
	assert.equal(editor().getAttribute('aria-readonly'), 'true');
	view.rerender(<CodeMirrorSourceEditor {...props} ref={ref} disabled />);
	assert.equal(editor().getAttribute('aria-disabled'), 'true');
	assert.equal(editor().getAttribute('tabindex'), '-1');
});

test('public editors forward native div attributes, public style variables and refs consistently', () => {
	const treeRef = createRef<HTMLDivElement>();
	const treeStyle = { '--axc-json-radius': '2px' } as CSSProperties;
	const tree = render(
		<JsonTreeEditor
			ref={treeRef}
			value={0}
			onChange={() => {}}
			id="tree-editor"
			data-testid="tree-editor"
			className="custom-tree"
			style={treeStyle}
			aria-label="Custom tree"
		/>,
	);
	const treeRoot = screen.getByTestId('tree-editor');
	assert.equal(treeRef.current, treeRoot);
	assert.equal(treeRoot.id, 'tree-editor');
	assert.equal(treeRoot.style.getPropertyValue('--axc-json-radius'), '2px');
	assert.ok(treeRoot.classList.contains('custom-tree'));
	assert.equal(screen.getByRole('region', { name: 'Custom tree' }), treeRoot);
	tree.unmount();

	const jsonRef = createRef<HTMLDivElement>();
	render(
		<JsonEditor
			ref={jsonRef}
			content={{ kind: 'value', value: false }}
			onChange={() => {}}
			id="json-editor"
			data-testid="json-editor"
			className="custom-json"
			style={{ width: 360 }}
		/>,
	);
	const jsonRoot = screen.getByTestId('json-editor');
	assert.equal(jsonRef.current, jsonRoot);
	assert.equal(jsonRoot.id, 'json-editor');
	assert.equal(jsonRoot.style.width, '360px');
	assert.ok(jsonRoot.classList.contains('custom-json'));
});
test('a new parameter shows only the key input, never the label, marker or description of its parent field', () => {
	render(
		<JsonTreeEditor
			value={{}}
			onChange={() => {}}
			rootField={{
				dataType: 'object',
				additionalProperties: { dataType: 'string', label: 'Parent label', required: true, description: 'Parent hint' },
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
test('every declared field shows its type, including option, multiple-option and file fields', () => {
	const fields: JsonField[] = [
		{ name: 'status', label: '状态', options: [{ value: 'draft' }, { value: 'published' }] },
		{ name: 'level', label: '级别', options: [{ value: 1 }, { value: 2 }] },
		{ name: 'channels', label: '渠道', multiple: true, options: [{ value: 'web' }, { value: 'app' }] },
		{ name: 'mixed', label: '混合', options: [{ value: 'a' }, { value: 1 }] },
		{ name: 'cover', label: '封面', dataType: 'file' },
	];
	render(
		<JsonTreeEditor
			value={{ status: 'draft', channels: ['web'], cover: 'file-1' }}
			fields={fields}
			renderFileInput={() => null}
			onChange={() => {}}
		/>,
	);
	const typeOf = (label: string) =>
		[...document.querySelectorAll('.axc-json-line')]
			.find((line) => line.querySelector('.axc-json-name')?.textContent?.startsWith(label))
			?.querySelector('.axc-json-type')?.textContent;
	assert.equal(typeOf('状态'), '字符串');
	assert.equal(typeOf('级别'), '数字', 'an absent field reads the type its options share');
	assert.equal(typeOf('渠道'), '数组');
	assert.equal(typeOf('混合'), '字符串', 'mixed options fall back to the declared type');
	assert.equal(typeOf('封面'), '文件');
});
