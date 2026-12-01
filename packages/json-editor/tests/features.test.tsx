import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { useState, type ReactNode } from 'react';
import {
	JsonConfigurationError,
	JsonObjectEditor,
	ParamObjectEditor,
	jsonSchemaToField,
	type FileInputProps,
	type JsonContent,
	type JsonFieldDefinition,
	type JsonObjectEditorProps,
	type JsonValue,
} from '../src';
import {
	button,
	change,
	combo,
	input,
	mode,
	pick,
	selectedText,
	setSource,
	source,
	sourceText,
	switchOf,
} from './helpers';
afterEach(cleanup);
const files = new Map<string, File>();
function renderFile({ label, describedBy, value, path, onChange, disabled }: FileInputProps): ReactNode {
	return (
		<input
			aria-label={label}
			aria-describedby={describedBy}
			data-path={JSON.stringify(path)}
			data-value={value}
			type="file"
			disabled={disabled}
			onChange={(event) => {
				const file = event.currentTarget.files?.[0];
				if (!file) return;
				const reference = 'host:' + file.name;
				files.set(reference, file);
				onChange(reference);
			}}
		/>
	);
}
const getFileName = (reference: string) => files.get(reference)?.name ?? reference;
function Host({
	initial,
	onValue,
	...props
}: Omit<JsonObjectEditorProps, 'content' | 'onChange'> & {
	initial: JsonValue;
	onValue?: (content: JsonContent) => void;
}) {
	const [content, setContent] = useState<JsonContent>({ kind: 'value', value: initial });
	return (
		<JsonObjectEditor
			{...props}
			content={content}
			onChange={(next) => {
				setContent(next);
				onValue?.(next);
			}}
		/>
	);
}
for (const initial of [{ x: '' }, [], '', 0, false, null]) {
	test(`root ${JSON.stringify(initial)} edits and switches modes without losing falsy values`, async () => {
		const changes: JsonContent[] = [];
		const valid: JsonValue[] = [];
		render(
			<Host
				initial={initial}
				onValue={(next) => changes.push(next)}
				onValidValueChange={(value) => valid.push(value)}
			/>,
		);
		assert.equal(screen.queryByRole('textbox', { name: 'JSON' }), null);
		fireEvent.click(mode('JSON'));
		const editor = await source();
		assert.equal(sourceText(editor), JSON.stringify(initial, null, 2));
		for (const text of ['null', 'false', '0', '""', '[]', '{}']) {
			setSource(await source(), text + ' ');
			assert.deepEqual(valid.at(-1), JSON.parse(text));
			fireEvent.click(mode('参数'));
			assert.equal(screen.queryByRole('textbox', { name: 'JSON' }), null);
			fireEvent.click(mode('JSON'));
			assert.equal(sourceText(await source()), text);
		}
		const current = await source();
		setSource(current, '{');
		assert.equal(mode('参数').disabled, true);
		const count = valid.length;
		setSource(current, '1e999');
		assert.equal(mode('参数').disabled, true);
		assert.equal(valid.length, count);
		setSource(current, '0');
		fireEvent.click(mode('参数'));
		change(input('值'), '-');
		assert.equal(mode('JSON').disabled, true);
		assert.deepEqual(valid.at(-1), 0);
		change(input('值'), '2');
		assert.deepEqual(changes.at(-1), { kind: 'value', value: 2 });
		await pick('类型 · 值', '数组');
		fireEvent.click(button('添加 · 值'));
		change(input('1'), 'item');
		assert.deepEqual(valid.at(-1), ['item']);
		await pick('类型 · 值', '布尔值');
		fireEvent.click(switchOf('值'));
		assert.equal(valid.at(-1), true);
		await pick('类型 · 值', '空值');
		assert.equal(valid.at(-1), null);
		assert.equal(screen.queryByRole('button', { name: '删除 · 值' }), null);
	});
	for (const access of ['readOnly', 'disabled'] as const) {
		test(`${access} applies to root ${JSON.stringify(initial)} and its source mode`, async () => {
			const edits: JsonContent[] = [];
			const view = render(<Host initial={initial} {...{ [access]: true }} onValue={(next) => edits.push(next)} />);
			if (access === 'disabled') {
				assert.equal(combo('类型 · 值').getAttribute('aria-disabled'), 'true');
				assert.equal(mode('JSON').disabled, true);
				view.rerender(<Host initial={initial} disabled mode="json" onValue={(next) => edits.push(next)} />);
				assert.equal((await source()).getAttribute('aria-disabled'), 'true');
			} else {
				assert.equal(screen.queryByRole('combobox', { name: '类型 · 值' }), null);
				fireEvent.click(mode('JSON'));
				assert.equal((await source()).getAttribute('aria-readonly'), 'true');
				fireEvent.click(mode('参数'));
			}
			assert.deepEqual(edits, []);
		});
	}
}
const nestedSchema = {
	type: 'object',
	additionalProperties: false,
	properties: {
		config: {
			type: 'object',
			properties: {
				rows: {
					type: 'array',
					items: {
						type: 'object',
						required: ['count'],
						properties: {
							count: { type: 'number', title: 'Count', description: 'Number of copies', default: 3 },
							choice: { enum: [null, false, 0, '', { x: 1 }, [2]], title: 'Choice' },
							date: { type: 'string', format: 'date', title: 'Day' },
						},
						additionalProperties: false,
					},
				},
			},
		},
	},
};
const nested = jsonSchemaToField(nestedSchema);
const nestedValue = { config: { rows: [{ loose: 'keep' }], free: { text: 'schema-free' } }, hidden: true };
test('generated nested metadata edits defaults, required labels, structured enums and schema-free descendants', async () => {
	const values: JsonValue[] = [];
	render(<Host initial={nestedValue} rootField={nested} onValidValueChange={(value) => values.push(value)} />);
	assert.equal(input('Count').placeholder, '3');
	assert.equal(input('Count').value, '');
	assert.equal(screen.getByLabelText('必填').textContent, '*');
	assert.equal(
		document.getElementById(input('Count').getAttribute('aria-describedby') ?? '')?.textContent,
		'Number of copies',
	);
	assert.equal(input('text').value, 'schema-free');
	assert.equal(screen.queryByRole('textbox', { name: 'loose' }), null);
	assert.deepEqual(values, []);
	fireEvent.click(button('添加 · Count'));
	assert.equal(input('Count').value, '3');
	change(input('text'), 'edited');
	for (const [label, value] of [
		['null', null],
		['false', false],
		['0', 0],
		['', ''],
		['{"x":1}', { x: 1 }],
		['[2]', [2]],
	] as const) {
		await pick('Choice', label);
		assert.deepEqual(values.at(-1), {
			config: { rows: [{ loose: 'keep', count: 3, choice: value }], free: { text: 'edited' } },
			hidden: true,
		});
	}
	change(input('Count'), '1e');
	assert.equal(mode('JSON').disabled, true);
	change(input('Count'), '4');
	fireEvent.click(button('删除 · Count'));
	assert.equal(input('Count').value, ''); // Required is a marker, not a validation gate.
	fireEvent.click(mode('JSON'));
	const editor = await source();
	setSource(editor, '{');
	assert.equal(mode('参数').disabled, true);
	setSource(editor, '{"config":{"rows":[{"count":"wrong type","choice":17}]}}');
	fireEvent.click(mode('参数'));
	assert.equal(input('Count').value, 'wrong type');
	assert.equal(selectedText('Choice'), '17');
	change(input('Count'), 'still a string');
	assert.deepEqual(values.at(-1), { config: { rows: [{ count: 'still a string', choice: 17 }] } });
});
for (const access of ['readOnly', 'disabled'] as const) {
	test(`generated nested metadata honor ${access}`, () => {
		render(
			<Host
				initial={{ config: { rows: [{ count: 3, choice: null }] } }}
				rootField={nested}
				{...{ [access]: true }}
				onValue={() => assert.fail('unexpected edit')}
			/>,
		);
		assert.equal(input('Count')[access], true);
		if (access === 'readOnly') {
			assert.equal(screen.queryByRole('button', { name: '删除 · Count' }), null);
			assert.equal(screen.queryByRole('combobox', { name: 'Choice' }), null);
			assert.ok(screen.getByText('null'));
			fireEvent.click(mode('JSON'));
			fireEvent.click(mode('参数'));
		} else {
			assert.equal(combo('Choice').getAttribute('aria-disabled'), 'true');
			assert.equal(button('添加 · rows').disabled, true);
			assert.equal(mode('JSON').disabled, true);
		}
	});
}
test('root array item defaults and formats keep date strings unchanged', async () => {
	const values: JsonContent[] = [];
	const rootField = jsonSchemaToField({
		type: 'array',
		items: { type: 'string', format: 'date-time', default: '2026-11-25T13:00:00+08:00' },
	});
	render(<Host initial={[]} rootField={rootField} onValue={(next) => values.push(next)} />);
	fireEvent.click(button('添加 · 值'));
	assert.deepEqual(values.at(-1), { kind: 'value', value: ['2026-11-25T13:00:00+08:00'] });
	fireEvent.click(mode('JSON'));
	assert.match(sourceText(await source()), /2026-11-25T13:00:00\+08:00/);
});
const fileField: JsonFieldDefinition = {
	type: 'object',
	fields: [{ name: 'docs', type: 'array', items: { type: 'file', label: 'Document', description: 'Pick a document' } }],
};
test('file prop stores references, shows names read-only with Typography.Text, and follows source edits', async () => {
	const values: JsonContent[] = [];
	const props = {
		initial: { docs: ['host:old'] },
		rootField: fileField,
		renderFileInput: renderFile,
		getFileName,
		onValue: (next: JsonContent) => values.push(next),
	};
	const view = render(<Host {...props} />);
	const picker = screen.getByLabelText<HTMLInputElement>('Document');
	assert.equal(picker.type, 'file');
	assert.equal(picker.dataset.path, '["docs",0]');
	assert.equal(document.getElementById(picker.getAttribute('aria-describedby') ?? '')?.textContent, 'Pick a document');
	const file = new File(['hello'], 'report.txt');
	fireEvent.change(picker, { target: { files: [file] } });
	assert.equal(files.get('host:report.txt'), file);
	assert.deepEqual(values.at(-1), { kind: 'value', value: { docs: ['host:report.txt'] } });
	fireEvent.click(mode('JSON'));
	const editor = await source();
	assert.match(sourceText(editor), /host:report.txt/);
	setSource(editor, '{');
	assert.equal(mode('参数').disabled, true);
	setSource(editor, '{"docs":[42]}');
	fireEvent.click(mode('参数'));
	assert.equal(input('Document').value, '42'); // Host owns type validation.
	await pick('类型 · Document', '字符串');
	assert.equal(screen.getByLabelText<HTMLInputElement>('Document').type, 'file');
	fireEvent.change(screen.getByLabelText('Document'), { target: { files: [file] } });
	view.rerender(<Host {...props} readOnly />);
	const name = screen.getByText('report.txt');
	assert.ok(name.classList.contains('semi-typography'));
	assert.equal(view.container.querySelector('input[type=file]'), null);
	const count = values.length;
	fireEvent.click(mode('JSON'));
	assert.equal((await source()).getAttribute('aria-readonly'), 'true');
	fireEvent.click(mode('参数'));
	view.rerender(<Host {...props} disabled />);
	assert.equal(screen.getByLabelText<HTMLInputElement>('Document').disabled, true);
	assert.equal(button('删除 · Document').disabled, true);
	assert.equal(mode('JSON').disabled, true);
	assert.equal(values.length, count);
});
test('read-only file fields show the reference itself when the host gives no name lookup', () => {
	render(
		<ParamObjectEditor
			value={{ a: 'ref-1' }}
			onChange={() => {}}
			readOnly
			renderFileInput={renderFile}
			fields={[{ name: 'a', type: 'file' }]}
		/>,
	);
	assert.ok(screen.getByText('ref-1').classList.contains('semi-typography'));
});
test('missing file props and duplicate nested field names produce structured TypeErrors even in source mode', () => {
	for (const access of [{}, { readOnly: true }, { disabled: true }]) {
		assert.throws(
			() =>
				render(
					<JsonObjectEditor
						{...access}
						content={{ kind: 'text', text: '{}' }}
						mode="json"
						rootField={fileField}
						onChange={() => {}}
					/>,
				),
			(error) => {
				assert.ok(error instanceof JsonConfigurationError);
				assert.ok(error instanceof TypeError);
				assert.deepEqual(error.issues, [
					{ code: 'missing_file_input', path: ['fields', 'docs', 'items'], params: { prop: 'renderFileInput' } },
				]);
				return true;
			},
		);
	}
	assert.throws(
		() =>
			render(
				<ParamObjectEditor
					value={{}}
					onChange={() => {}}
					fields={[{ name: 'x', fields: [{ name: 'same' }, { name: 'same' }] }]}
				/>,
			),
		(error) => {
			assert.ok(error instanceof JsonConfigurationError);
			assert.deepEqual(error.issues, [
				{ code: 'duplicate_field', path: ['fields', 'x', 'fields', 'same'], params: { name: 'same' } },
			]);
			return true;
		},
	);
});
test('root toggles are controlled, retain absent names, and never edit data across rename, deletion or mode switches', async () => {
	const changes: JsonContent[] = [];
	const keys: string[][] = [];
	const props = {
		initial: { a: 'keep', nested: { a: 'child' } },
		disabledKeys: ['ghost', 'a', 'ghost'],
		onDisabledKeysChange: (next: string[]) => keys.push(next),
		onValue: (next: JsonContent) => changes.push(next),
	};
	const view = render(<Host {...props} />);
	assert.equal(screen.getAllByRole('switch', { name: /^启用 · / }).length, 1);
	assert.equal(switchOf('启用 · a').getAttribute('aria-checked'), 'false');
	fireEvent.click(switchOf('启用 · a'));
	assert.deepEqual(keys, [['ghost', 'ghost']]);
	assert.equal(changes.length, 0);
	assert.ok(switchOf('启用 · a')); // Host has not accepted the new controlled list.
	view.rerender(<Host {...props} disabledKeys={keys[0]} />);
	fireEvent.click(switchOf('停用 · nested'));
	assert.deepEqual(keys.at(-1), ['ghost', 'ghost', 'nested']);
	const rootKey = screen.getAllByRole<HTMLInputElement>('textbox', { name: '参数名' })[0];
	change(rootKey, 'renamed');
	fireEvent.click(button('删除 · renamed'));
	assert.deepEqual(changes.at(-1), { kind: 'value', value: { nested: { a: 'child' } } });
	assert.equal(keys.length, 2);
	fireEvent.click(mode('JSON'));
	const editor = await source();
	setSource(editor, 'invalid');
	assert.equal(mode('参数').disabled, true);
	setSource(editor, '[1]');
	fireEvent.click(mode('参数'));
	assert.equal(screen.queryByRole('switch', { name: /停用|启用/ }), null);
	fireEvent.click(mode('JSON'));
	setSource(await source(), '{"a":"returned"}');
	fireEvent.click(mode('参数'));
	view.rerender(<Host {...props} readOnly />);
	assert.equal(screen.queryByRole('switch', { name: /停用|启用/ }), null);
	assert.ok(document.querySelector('[data-inactive]'));
	view.rerender(<Host {...props} disabled />);
	assert.equal(switchOf('启用 · a').getAttribute('aria-disabled'), 'true');
	fireEvent.click(switchOf('启用 · a'));
	assert.equal(keys.length, 2);
	view.rerender(
		<ParamObjectEditor
			value={{ a: 1 }}
			onChange={() => assert.fail('unexpected edit')}
			disabledKeys={['a']}
			fields={[{ name: 'a', label: 'A' }]}
			onDisabledKeysChange={(next) => keys.push(next)}
		/>,
	);
	fireEvent.click(switchOf('启用 · A'));
	assert.deepEqual(keys.at(-1), []);
});
test('standalone roots retain numeric drafts and array identity across external refreshes', () => {
	let value: JsonValue = ['first', 'second'];
	const props = () => ({
		value: structuredClone(value),
		onChange: (next: JsonValue) => {
			value = next;
		},
	});
	const view = render(<ParamObjectEditor {...props()} />);
	const second = input('2');
	second.focus();
	change(second, 'edited');
	value = ['inserted', 'first', 'edited'];
	view.rerender(<ParamObjectEditor {...props()} />);
	assert.equal(input('3'), second);
	assert.equal(document.activeElement, second);
	value = 0;
	view.rerender(<ParamObjectEditor {...props()} />);
	change(input('值'), '-');
	assert.equal(value, 0);
	assert.equal(input('值').getAttribute('aria-invalid'), 'true');
	view.rerender(<ParamObjectEditor {...props()} />);
	assert.equal(input('值').value, '-');
	change(input('值'), '-0');
	assert.ok(Object.is(value, -0));
	value = false;
	view.rerender(<ParamObjectEditor {...props()} />);
	fireEvent.click(switchOf('值'));
	assert.equal(value, true);
	value = null;
	view.rerender(<ParamObjectEditor {...props()} />);
	assert.ok(screen.getByText('空值', { selector: '.semi-typography' }));
});
test('manual metadata and schema additionalProperties apply at every object depth without dropping extras', () => {
	const metadata: JsonFieldDefinition = {
		type: 'object',
		additionalProperties: false,
		fields: [
			{
				name: 'outer',
				type: 'object',
				additionalProperties: {
					type: 'object',
					label: 'Extra',
					required: true,
					fields: [{ name: 'note', label: 'Note', multiline: true, default: 'hint' }],
					additionalProperties: false,
				},
			},
		],
	};
	let value: JsonValue = { outer: { dynamic: { hidden: 5 } }, rootExtra: true };
	const props = () => ({
		value,
		rootField: metadata,
		onChange: (next: JsonValue) => {
			value = next;
		},
	});
	const view = render(<ParamObjectEditor {...props()} />);
	assert.equal(input('Note').tagName, 'TEXTAREA');
	assert.equal(input('Note').placeholder, 'hint');
	assert.equal(screen.queryByLabelText('必填'), null); // Extra parameters are named by their key only.
	assert.equal(screen.queryByRole('switch', { name: 'rootExtra' }), null);
	fireEvent.click(button('添加 · Note'));
	assert.deepEqual(value, { outer: { dynamic: { hidden: 5, note: 'hint' } }, rootExtra: true });
	view.rerender(<ParamObjectEditor {...props()} allowExtraParams />);
	assert.equal(switchOf('rootExtra').getAttribute('aria-checked'), 'true');
	assert.equal(screen.queryByRole('textbox', { name: 'hidden' }), null);
	view.rerender(<ParamObjectEditor {...props()} readOnly />);
	assert.equal(input('Note').readOnly, true);
	view.rerender(<ParamObjectEditor {...props()} disabled />);
	assert.equal(input('Note').disabled, true);
	const schemaMetadata = jsonSchemaToField({ type: 'object', additionalProperties: { type: 'number', default: 7 } });
	view.rerender(
		<ParamObjectEditor
			value={{}}
			onChange={(next) => {
				value = next;
			}}
			rootField={schemaMetadata}
		/>,
	);
	fireEvent.click(button('添加 · 参数'));
	change(input('参数名'), 'extra');
	assert.deepEqual(value, { extra: 7 });
	change(input('extra'), '-');
	assert.deepEqual(value, { extra: 7 });
	assert.equal(input('extra').getAttribute('aria-invalid'), 'true');
});
test('missing and root file values use the host prop without coercion and round-trip as strings', async () => {
	const values: JsonContent[] = [];
	const view = render(
		<Host
			initial={{}}
			fields={[{ name: 'upload', type: 'file' }]}
			renderFileInput={renderFile}
			onValue={(next) => values.push(next)}
		/>,
	);
	assert.equal(values.length, 0);
	assert.equal(screen.getByLabelText<HTMLInputElement>('upload').dataset.value, undefined);
	fireEvent.change(screen.getByLabelText('upload'), { target: { files: [new File(['data'], 'new.txt')] } });
	assert.deepEqual(values.at(-1), { kind: 'value', value: { upload: 'host:new.txt' } });
	view.unmount();
	render(
		<Host
			initial="host:new.txt"
			rootField={{ type: 'file' }}
			renderFileInput={renderFile}
			onValue={(next) => values.push(next)}
		/>,
	);
	fireEvent.change(screen.getByLabelText('值'), { target: { files: [new File(['root'], 'root.txt')] } });
	assert.deepEqual(values.at(-1), { kind: 'value', value: 'host:root.txt' });
	fireEvent.click(mode('JSON'));
	assert.equal(sourceText(await source()), '"host:root.txt"');
	fireEvent.click(mode('参数'));
	assert.equal(screen.getByLabelText<HTMLInputElement>('值').type, 'file');
});
test('file prop distinguishes unnamed draft paths from existing empty-string property names', () => {
	const changes: JsonValue[] = [];
	render(
		<ParamObjectEditor
			value={{ '': 'host:empty' }}
			onChange={(value) => changes.push(value)}
			renderFileInput={renderFile}
			rootField={{ type: 'object', additionalProperties: { type: 'file', label: 'Attachment' } }}
		/>,
	);
	assert.equal(screen.getByLabelText<HTMLInputElement>('值').dataset.path, '[""]');
	fireEvent.click(button('添加 · 参数'));
	const unnamed = screen.getAllByLabelText<HTMLInputElement>('值')[1];
	assert.equal(unnamed.dataset.path, undefined);
	fireEvent.change(unnamed, { target: { files: [new File(['draft'], 'draft.txt')] } });
	assert.equal(changes.length, 0);
	change(screen.getAllByRole('textbox', { name: '参数名' })[1], 'named');
	assert.equal(unnamed.dataset.path, '["named"]');
	assert.deepEqual(changes, [{ '': 'host:empty', named: 'host:draft.txt' }]);
});
test('empty select placeholders preserve missing values and roots have no clear action', async () => {
	const changes: JsonValue[] = [];
	const view = render(
		<ParamObjectEditor
			value={{}}
			onChange={(value) => changes.push(value)}
			fields={[{ name: 'choice', default: '', options: [{ value: '', label: 'Empty string' }] }]}
		/>,
	);
	assert.equal(selectedText('choice'), '');
	assert.equal(changes.length, 0);
	await pick('choice', 'Empty string');
	assert.deepEqual(changes.at(-1), { choice: '' });
	view.rerender(
		<ParamObjectEditor
			value={{ choice: '' }}
			onChange={(value) => changes.push(value)}
			fields={[{ name: 'choice', default: '', options: [{ value: '', label: 'Empty string' }] }]}
		/>,
	);
	fireEvent.mouseEnter(combo('choice'));
	await act(async () => fireEvent.click(combo('choice').querySelector('.semi-select-clear')!));
	assert.deepEqual(changes.at(-1), {});
	view.rerender(
		<ParamObjectEditor
			value={false}
			onChange={(value) => changes.push(value)}
			rootField={{ options: [{ value: null }, { value: false }, { value: 0 }] }}
		/>,
	);
	fireEvent.mouseEnter(combo('值'));
	assert.equal(combo('值').querySelector('.semi-select-clear'), null);
	await pick('值', 'null');
	assert.equal(changes.at(-1), null);
});
test('rows show icon actions, option fields skip the type picker, and adding to a collapsed list expands it', () => {
	let value: JsonValue = { tags: ['a'], mode: 'x' };
	const props = () => ({
		value,
		onChange: (next: JsonValue) => {
			value = next;
		},
		fields: [
			{ name: 'tags', type: 'array' as const, items: { type: 'string' as const } },
			{ name: 'mode', options: [{ value: 'x', label: 'X' }] },
		],
	});
	const view = render(<ParamObjectEditor {...props()} />);
	const remove = button('删除 · tags');
	assert.equal(remove.textContent, '');
	assert.ok(remove.querySelector('svg'));
	assert.equal(screen.queryByRole('combobox', { name: '类型 · mode' }), null);
	assert.equal(selectedText('mode'), 'X');
	assert.deepEqual(
		Array.from(view.container.querySelectorAll('.axc-json-head > span'), (cell) => cell.textContent),
		['参数名', '类型', '值', ''],
	);
	fireEvent.click(button('收起 · tags'));
	assert.equal(screen.queryByRole('textbox', { name: '1' }), null);
	fireEvent.click(button('添加 · tags'));
	assert.deepEqual(value, { tags: ['a', ''], mode: 'x' });
	view.rerender(<ParamObjectEditor {...props()} />);
	assert.equal(button('收起 · tags').getAttribute('aria-expanded'), 'true');
	assert.equal(input('2').value, '');
});
test('field descriptions sit behind an info icon and still describe the value control', () => {
	const view = render(
		<ParamObjectEditor
			value={{ title: 'Guide' }}
			onChange={() => {}}
			fields={[{ name: 'title', label: 'Title', description: 'Shown in lists' }]}
		/>,
	);
	const info = view.container.querySelector('.axc-json-info');
	assert.ok(info);
	const description = document.getElementById(input('Title').getAttribute('aria-describedby') ?? '');
	assert.equal(description?.textContent, 'Shown in lists');
});
test('required markers and key errors use tooltips, never extra rows', async () => {
	render(<ParamObjectEditor value={{ a: '1' }} onChange={() => {}} fields={[{ name: 'title', required: true }]} />);
	const star = screen.getByLabelText('必填');
	assert.equal(star.textContent, '*');
	assert.equal(star.nextElementSibling?.textContent, 'title');
	await act(async () => fireEvent.mouseEnter(star));
	await waitFor(() =>
		assert.ok([...document.querySelectorAll('.semi-tooltip-content')].some((node) => node.textContent === '必填')),
	);
	fireEvent.click(button('添加 · 额外参数'));
	const before = document.querySelectorAll('.axc-json-line').length;
	change(screen.getAllByRole<HTMLInputElement>('textbox', { name: '参数名' })[1], 'a');
	assert.equal(document.querySelectorAll('.axc-json-line').length, before);
	assert.equal(
		screen.getAllByRole<HTMLInputElement>('textbox', { name: '参数名' })[0].getAttribute('aria-invalid'),
		'true',
	);
});
