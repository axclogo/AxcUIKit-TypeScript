import assert from 'node:assert/strict';
import { after, afterEach, before, test } from 'node:test';
import { createRef, useState } from 'react';
import { cleanup, fireEvent, render, waitFor } from '@testing-library/react';
import { EditorView } from '@codemirror/view';
import { DiffViewer, diffLines, diffStats, parseUnifiedDiff, type DiffView } from '../src/index.js';
import { documentsFromHunks, hunksToText } from '../src/documents.js';

// Semi 2.79's Toast and Tooltip still call ReactDOM.render and findDOMNode. Keep every other error visible.
const reportError = console.error;
before(() => {
	console.error = (message?: unknown, ...args: unknown[]) => {
		if (
			typeof message === 'string' &&
			(/ReactDOM\.render is no longer supported/.test(message) || /findDOMNode is deprecated/.test(message))
		)
			return;
		reportError(message, ...args);
	};
});
after(() => {
	console.error = reportError;
});
afterEach(cleanup);

/** Text of the unified view: every `.cm-line`, including the deleted-chunk lines. */
const lineTexts = (root: HTMLElement) =>
	[...root.querySelectorAll('.cm-line, .cm-deletedLine')].map((line) => line.textContent);
const classes = (root: HTMLElement, selector: string) => root.querySelectorAll(selector).length;

test('a pure addition marks the new lines and shows no deleted chunk', () => {
	const view = render(<DiffViewer before={'a\nb\n'} after={'a\nb\nc\nd\n'} />);
	assert.deepEqual(lineTexts(view.container), ['a', 'b', 'c', 'd', '']);
	assert.equal(classes(view.container, '.cm-changedLine'), 2);
	assert.equal(classes(view.container, '.cm-deletedLine'), 0);
});

test('a pure removal shows the deleted lines in a deleted chunk', () => {
	const view = render(<DiffViewer before={'a\nb\nc\n'} after={'a\n'} />);
	assert.equal(classes(view.container, '.cm-deletedLine'), 2);
	assert.deepEqual(lineTexts(view.container).filter(Boolean), ['a', 'b', 'c']);
	assert.equal(classes(view.container, '.cm-changedLine'), 0);
});

test('a modification shows the old and the new line', () => {
	const view = render(<DiffViewer before={'a\nold\nz'} after={'a\nnew\nz'} />);
	assert.equal(classes(view.container, '.cm-deletedLine'), 1);
	assert.equal(classes(view.container, '.cm-changedLine'), 1);
	assert.ok(lineTexts(view.container).includes('old'));
	assert.ok(lineTexts(view.container).includes('new'));
});

test('the view is read-only, labelled, selectable and has line numbers for texts', () => {
	const view = render(<DiffViewer before="a" after="b" label="Changes" />);
	const content = view.getByRole('textbox', { name: 'Changes' });
	assert.equal(content.getAttribute('contenteditable'), 'false');
	assert.equal(content.getAttribute('aria-readonly'), 'true');
	assert.equal(content.getAttribute('tabindex'), '0');
	assert.ok(view.container.querySelector('.cm-lineNumbers'));
	const editor = EditorView.findFromDOM(view.container.querySelector('.cm-editor') as HTMLElement)!;
	assert.equal(editor.state.readOnly, true);
});

test('the default label is the Chinese word for diff', () => {
	const view = render(<DiffViewer before="a" after="b" />);
	assert.ok(view.getByRole('textbox', { name: '差异' }));
});

test('stats show +N and −N, and are hidden when omitted', () => {
	const view = render(<DiffViewer before="a" after="b" stats={{ added: 3, removed: 12 }} />);
	assert.ok(view.getByText('+3'));
	assert.ok(view.getByText('−12'));
	view.rerender(<DiffViewer before="a" after="b" />);
	assert.equal(view.queryByText('+3'), null);
});

test('truncated shows the notice and keeps the content', () => {
	const view = render(<DiffViewer before="a" after="b" truncated />);
	assert.ok(view.getByText('差异已截断'));
	assert.ok(view.container.querySelector('.cm-editor'));
});

test('binary shows only the notice, with no editor and no copy button', () => {
	const view = render(<DiffViewer binary stats={{ added: 0, removed: 0 }} />);
	assert.ok(view.getByText('二进制文件，无法显示差异'));
	assert.equal(view.container.querySelector('.cm-editor'), null);
	assert.equal(view.queryByRole('button', { name: '复制' }), null);
});

test('the layout switch appears only with onViewChange and reports the choice', () => {
	const none = render(<DiffViewer before="a" after="b" />);
	assert.equal(none.queryByText('并排'), null);
	none.unmount();
	const seen: DiffView[] = [];
	const view = render(<DiffViewer before="a" after="b" onViewChange={(next) => seen.push(next)} />);
	assert.equal((view.getByLabelText('统一') as HTMLInputElement).checked, true);
	fireEvent.click(view.getByLabelText('并排'));
	assert.deepEqual(seen, ['split']);
});

test('switching to split shows both sides, aligned, and back again', () => {
	function Host() {
		const [view, setView] = useState<DiffView>('unified');
		return <DiffViewer before={'a\nold'} after={'a\nnew'} view={view} onViewChange={setView} />;
	}
	const view = render(<Host />);
	assert.equal(classes(view.container, '.cm-mergeView'), 0);
	fireEvent.click(view.getByLabelText('并排'));
	assert.equal(classes(view.container, '.cm-mergeView'), 1);
	assert.equal(classes(view.container, '.cm-editor'), 2);
	const [left, right] = [...view.container.querySelectorAll('.cm-content')].map((node) => node.textContent);
	assert.ok(left?.includes('old') && !left.includes('new'));
	assert.ok(right?.includes('new') && !right.includes('old'));
	fireEvent.click(view.getByLabelText('统一'));
	assert.equal(classes(view.container, '.cm-mergeView'), 0);
	assert.equal(classes(view.container, '.cm-editor'), 1);
});

test('hunks input builds both sides with a header line per hunk', () => {
	const hunks = diffLines('1\n2\n3\n4\n5\n6\n7\n8\n9\n10\n11\n12', '1\n2\nX\n4\n5\n6\n7\n8\n9\n10\n11\n12\n13', 1);
	assert.equal(hunks.length, 2);
	const { before, after } = documentsFromHunks(hunks);
	assert.equal(before, '@@ -2,3 +2,3 @@\n2\n3\n4\n@@ -11,2 +11,3 @@\n11\n12');
	assert.equal(after, '@@ -2,3 +2,3 @@\n2\nX\n4\n@@ -11,2 +11,3 @@\n11\n12\n13');
	const view = render(<DiffViewer hunks={hunks} stats={diffStats(hunks)} />);
	assert.equal(classes(view.container, '.cm-lineNumbers'), 0);
	assert.equal(classes(view.container, '.cm-deletedLine'), 2);
	assert.ok(lineTexts(view.container).includes('@@ -11,2 +11,3 @@'));
	view.rerender(<DiffViewer hunks={hunks} view="split" />);
	assert.equal(classes(view.container, '.cm-editor'), 2);
});

test('copy writes the after text, or the unified diff text for hunks', async () => {
	const copied: string[] = [];
	const onCopy = (text: string) => {
		copied.push(text);
	};
	const view = render(<DiffViewer before="a" after={'b\nc'} onCopy={onCopy} />);
	fireEvent.click(view.getByRole('button', { name: '复制' }));
	await waitFor(() => assert.deepEqual(copied, ['b\nc']));
	view.unmount();
	const diff = '--- a\n+++ b\n@@ -1,2 +1,2 @@\n a\n-b\n+c\n\\ No newline at end of file\n';
	const hunks = parseUnifiedDiff(diff);
	assert.equal(hunksToText(hunks), '@@ -1,2 +1,2 @@\n a\n-b\n+c\n\\ No newline at end of file');
	const second = render(<DiffViewer hunks={hunks} onCopy={onCopy} />);
	fireEvent.click(second.getByRole('button', { name: '复制' }));
	await waitFor(() => assert.equal(copied[1], hunksToText(hunks)));
});

test('content kinds are mutually exclusive at the type level', () => {
	const hunks = diffLines('a', 'b');
	// @ts-expect-error -- content is required
	void (<DiffViewer />);
	// @ts-expect-error -- before needs after
	void (<DiffViewer before="a" />);
	// @ts-expect-error -- texts and hunks are exclusive
	void (<DiffViewer before="a" after="b" hunks={hunks} />);
	// @ts-expect-error -- binary takes no content
	void (<DiffViewer binary before="a" after="b" />);
	assert.ok(<DiffViewer binary />);
});

test('the language extension is applied to the content, and changed texts update the view', () => {
	const language = EditorView.contentAttributes.of({ 'data-language': 'demo' });
	const view = render(<DiffViewer before="a" after="b" language={language} />);
	assert.equal(view.getByRole('textbox').getAttribute('data-language'), 'demo');
	view.rerender(<DiffViewer before="a" after="c" language={language} />);
	assert.deepEqual(lineTexts(view.container).filter(Boolean), ['a', 'c']);
	assert.equal(classes(view.container, '.cm-editor'), 1);
	view.rerender(<DiffViewer before="a" after="c" view="split" language={language} />);
	assert.equal(
		[...view.container.querySelectorAll('.cm-content')].every((node) => node.getAttribute('data-language') === 'demo'),
		true,
	);
});

test('the theme reads Semi tokens only and keeps working when the host switches theme mode', () => {
	const view = render(<DiffViewer before={'a\nold'} after={'a\nnew'} />);
	const css = [...document.querySelectorAll('style')].map((style) => style.textContent).join('\n');
	for (const token of ['--semi-color-success-light-default', '--semi-color-danger-light-default'])
		assert.ok(css.includes(token), token);
	const diffRules = css.split('\n').filter((rule) => rule.includes('semi-color-success-light'));
	assert.ok(diffRules.every((rule) => !/#[\da-f]{3,8}\b|rgba?\(/i.test(rule)));
	document.body.setAttribute('theme-mode', 'dark');
	assert.ok(view.container.querySelector('.cm-changedLine'));
	document.body.removeAttribute('theme-mode');
	assert.ok(view.container.querySelector('.cm-deletedLine'));
});

test('maxHeight accepts numbers and CSS lengths, and root props and ref pass through', () => {
	const ref = createRef<HTMLDivElement>();
	const view = render(
		<DiffViewer
			ref={ref}
			before="a"
			after="b"
			maxHeight={120}
			className="extra"
			id="diff-viewer"
			data-host="diff"
			style={{ width: 320 }}
		/>,
	);
	const root = view.container.querySelector<HTMLElement>('.axc-diff')!;
	const body = view.container.querySelector<HTMLElement>('.axc-diff-body')!;
	assert.equal(body.style.maxHeight, '120px');
	assert.equal(ref.current, root);
	assert.equal(root.id, 'diff-viewer');
	assert.equal(root.dataset.host, 'diff');
	assert.equal(root.style.width, '320px');
	assert.ok(root.classList.contains('extra'));
	view.rerender(<DiffViewer before="a" after="b" maxHeight="50vh" />);
	assert.equal(body.style.maxHeight, '50vh');
});

for (const layout of ['unified', 'split'] as const) {
	for (const [before, after] of [
		['正文', '正文\n'],
		['正文\n', '正文'],
		['正文\n', '正文\n\n'],
		['', '\n'],
		['正文', '正文\n追加'],
		['旧', '新'],
	]) {
		test(`${layout} preserves text boundaries ${JSON.stringify([before, after])}`, () => {
			const view = render(<DiffViewer before={before} after={after} view={layout} wrap />);
			const editors = [...view.container.querySelectorAll<HTMLElement>('.cm-editor')].map((node) =>
				EditorView.findFromDOM(node)!,
			);
			assert.equal(editors.at(-1)!.state.doc.toString(), after);
			if (layout === 'split') assert.equal(editors[0].state.doc.toString(), before);
			assert.ok(classes(view.container, '.cm-changedLine, .cm-deletedLine') > 0);
			assert.ok(editors.every((editor) => editor.lineWrapping));
			view.rerender(<DiffViewer before={before} after={after} view={layout} wrap={false} />);
			assert.equal(
				EditorView.findFromDOM(view.container.querySelector<HTMLElement>('.cm-editor')!)!.lineWrapping,
				false,
			);
		});
	}
}
test('hunk documents preserve the no-newline flag independently on each side', () => {
	for (const marked of ['remove', 'add'] as const) {
		const documents = documentsFromHunks([
			{
				oldStart: 1,
				oldLines: 1,
				newStart: 1,
				newLines: 1,
				lines: [
					{ type: 'remove', text: '正文', noNewline: marked === 'remove' ? true : undefined },
					{ type: 'add', text: '正文', noNewline: marked === 'add' ? true : undefined },
				],
			},
		]);
		assert.equal(documents.before.endsWith('\n'), marked !== 'remove');
		assert.equal(documents.after.endsWith('\n'), marked !== 'add');
	}
	assert.deepEqual(documentsFromHunks([]), { before: '', after: '' });
});
test('CodeMirror normalizes CRLF for display while copying the original after text', async () => {
	let copied = '';
	const view = render(
		<DiffViewer
			before={'a\nb\n'}
			after={'a\r\nb\r\n'}
			onCopy={(value) => {
				copied = value;
			}}
		/>,
	);
	assert.equal(
		EditorView.findFromDOM(view.container.querySelector<HTMLElement>('.cm-editor')!)!.state.doc.toString(),
		'a\nb\n',
	);
	assert.equal(classes(view.container, '.cm-changedLine, .cm-deletedLine'), 0);
	fireEvent.click(view.getByRole('button', { name: '复制' }));
	await waitFor(() => assert.equal(copied, 'a\r\nb\r\n'));
});
