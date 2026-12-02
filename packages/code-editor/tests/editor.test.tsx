import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { CodeBlock, CodeEditor } from '../src/index.js';
import { json } from '@codemirror/lang-json';
import { EditorView } from '@uiw/react-codemirror';
afterEach(cleanup);
test('external text, accessibility and extension changes update the existing source control', () => {
	const onChange = () => assert.fail('external updates must not emit');
	const view = render(<CodeEditor label="Source" value="{}" describedBy="error" invalid onChange={onChange} />);
	const textbox = view.getByRole('textbox', { name: 'Source' });
	assert.equal(textbox.getAttribute('aria-invalid'), 'true');
	assert.equal(textbox.getAttribute('aria-describedby'), 'error');
	view.rerender(<CodeEditor label="Source" value="[0]" language={json()} readOnly onChange={onChange} />);
	assert.equal(view.getByRole('textbox'), textbox);
	assert.equal(textbox.textContent, '[0]');
	assert.equal(textbox.getAttribute('aria-readonly'), 'true');
	view.rerender(<CodeEditor label="Source" value="[0]" disabled />);
	assert.equal(textbox.getAttribute('tabindex'), '-1');
	assert.equal(textbox.getAttribute('contenteditable'), 'false');
});

test('invalid and disabled states mark the editor frame', () => {
	const view = render(<CodeEditor label="Source" value="a" invalid autoGrow minHeight={80} maxHeight={300} />);
	const frame = () => view.container.querySelector('.cm-editor')!;
	assert.ok(frame().hasAttribute('data-invalid'));
	view.rerender(<CodeEditor label="Source" value="a" disabled autoGrow minHeight={80} maxHeight="300px" />);
	assert.ok(frame().hasAttribute('data-disabled'));
});
test('registered shortcuts deliver one event to the latest callback', () => {
	const calls: string[] = [];
	const view = render(<CodeEditor label="SQL" value="select 1" onRun={() => calls.push('old')} />);
	const textbox = view.getByRole('textbox', { name: 'SQL' });
	view.rerender(
		<CodeEditor label="SQL" value="select 2" onRun={() => calls.push('run')} onSave={() => calls.push('save')} />,
	);
	fireEvent.keyDown(textbox, { key: 'Enter', ctrlKey: true });
	fireEvent.keyDown(textbox, { key: 's', ctrlKey: true });
	assert.deepEqual(calls, ['run', 'save']);
	view.rerender(<CodeEditor label="SQL" value="select 2" />);
	const save = new KeyboardEvent('keydown', { key: 's', ctrlKey: true, bubbles: true, cancelable: true });
	fireEvent(textbox, save);
	assert.equal(save.defaultPrevented, false);
	assert.deepEqual(calls, ['run', 'save']);
});
test('read-only drops the gutter, keeps the text selectable and read-only, and editing restores the gutter', () => {
	const view = render(<CodeEditor label="Source" value={'a\nb'} language={json()} readOnly />);
	const textbox = view.getByRole('textbox', { name: 'Source' });
	const cm = EditorView.findFromDOM(view.container.querySelector('.cm-editor') as HTMLElement)!;
	assert.equal(view.container.querySelector('.cm-gutters'), null);
	assert.equal(view.container.querySelector('.cm-activeLine'), null);
	assert.equal(cm.state.readOnly, true);
	assert.notEqual(getComputedStyle(textbox).userSelect, 'none');
	cm.dispatch({ selection: { anchor: 0, head: 3 } });
	assert.equal(cm.state.sliceDoc(cm.state.selection.main.from, cm.state.selection.main.to), 'a\nb');
	view.rerender(<CodeEditor label="Source" value={'a\nb'} language={json()} />);
	assert.ok(view.container.querySelector('.cm-gutters'));
	assert.equal(
		EditorView.findFromDOM(view.container.querySelector('.cm-editor') as HTMLElement)!.state.readOnly,
		false,
	);
});
test('read-only grows with the content unless a height is given', () => {
	const view = render(<CodeEditor label="Source" value="a" readOnly />);
	const height = () => getComputedStyle(view.container.querySelector('.cm-editor') as HTMLElement).height;
	assert.notEqual(height(), '220px');
	view.rerender(<CodeEditor label="Source" value="a" readOnly height={100} />);
	assert.equal(height(), '100px');
	view.rerender(<CodeEditor label="Source" value="a" />);
	assert.equal(height(), '220px');
});
test('user edits reach the latest onChange and are ignored without one', () => {
	const seen: string[] = [];
	const view = render(<CodeEditor label="Source" value="a" onChange={(text) => seen.push('old:' + text)} />);
	const cm = () => EditorView.findFromDOM(view.container.querySelector('.cm-editor') as HTMLElement)!;
	view.rerender(<CodeEditor label="Source" value="a" onChange={(text) => seen.push(text)} />);
	cm().dispatch({ changes: { from: 1, insert: 'b' } });
	assert.deepEqual(seen, ['ab']);
	view.rerender(<CodeEditor label="Source" value="ab" />);
	cm().dispatch({ changes: { from: 2, insert: 'c' } });
	assert.deepEqual(seen, ['ab']);
});
test('disabled editors ignore shortcuts and an explicit theme, word wrap, placeholder and extensions apply', () => {
	const calls: string[] = [];
	const marker = EditorView.contentAttributes.of({ 'data-extra': 'yes' });
	const view = render(
		<CodeEditor label="Q" value="" disabled onRun={() => calls.push('run')} onSave={() => calls.push('save')} />,
	);
	const textbox = view.getByRole('textbox', { name: 'Q' });
	fireEvent.keyDown(textbox, { key: 'Enter', ctrlKey: true });
	fireEvent.keyDown(textbox, { key: 's', ctrlKey: true });
	assert.deepEqual(calls, []);
	view.rerender(
		<CodeEditor
			label="Q"
			value=""
			theme="dark"
			wordWrap
			placeholder="输入 SQL"
			autoFocus
			className="host"
			extensions={[marker]}
		/>,
	);
	assert.equal(view.getByRole('textbox', { name: 'Q' }).getAttribute('data-extra'), 'yes');
	assert.ok(view.container.querySelector('.host'));
	assert.ok(view.container.querySelector('.cm-lineWrapping'));
	assert.equal(view.container.querySelector('.cm-placeholder')?.textContent, '输入 SQL');
	assert.equal(view.container.querySelector('.cm-editor')?.hasAttribute('data-invalid'), false);
});
test('CodeBlock shows read-only code with a language label and copies it', async () => {
	const copied: string[] = [];
	const view = render(
		<CodeBlock code={'{"a":1}'} languageLabel="json" language={json()} onCopy={(code) => copied.push(code)} wordWrap />,
	);
	assert.ok(view.getByText('json'));
	const textbox = view.getByRole('textbox', { name: '代码' });
	assert.equal(textbox.textContent, '{"a":1}');
	assert.equal(textbox.getAttribute('aria-readonly'), 'true');
	await act(async () => {
		fireEvent.click(view.getByRole('button', { name: '复制' }));
	});
	assert.deepEqual(copied, ['{"a":1}']);
	view.rerender(<CodeBlock code="x" label="响应" maxHeight={100} />);
	assert.ok(view.getByRole('textbox', { name: '响应' }));
});
