import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { missingStylesheets, requiredStylesheets, staleNames } from './check-docs.mjs';

test('stylesheets follow the components a package renders, across packages', () => {
	// ChatMarkdown renders CodeBlock, whose frame lives in the Code Editor stylesheet.
	assert.deepEqual(requiredStylesheets('chat'), ['chat', 'code-editor', 'drawer', 'feedback', 'list']);
	// Tables render Dialog (Feedback), SortableList (List) and the condition editor.
	assert.deepEqual(requiredStylesheets('table'), ['condition', 'feedback', 'list', 'table']);
	// The plugin editor renders the JSON editor lazily.
	assert.deepEqual(requiredStylesheets('decision-plugins'), ['condition', 'decision-plugins', 'json-editor']);
	// Report views render Semi controls and CopyButton, which has no package-owned stylesheet.
	assert.deepEqual(requiredStylesheets('report'), ['report']);
});
test('calling a function of another package does not require its stylesheet', () => {
	// The copy button only calls notify; no Feedback-styled markup is rendered.
	assert.deepEqual(requiredStylesheets('diff'), ['diff']);
	assert.deepEqual(requiredStylesheets('code-editor'), ['code-editor']);
	assert.deepEqual(requiredStylesheets('log-viewer'), ['list', 'log-viewer']);
});
test('a host setup that omits a rendered stylesheet is reported', () => {
	const setup = ['chat', 'list', 'feedback', 'drawer']
		.map((pkg) => `import '@axclogo/uikit/${pkg}/styles.css';`)
		.join('\n');
	assert.deepEqual(missingStylesheets(setup, requiredStylesheets('chat')), ['code-editor']);
	assert.deepEqual(
		missingStylesheets(readFileSync('packages/chat/README.md', 'utf8'), requiredStylesheets('chat')),
		[],
	);
});
test('documented names must be current exports', () => {
	const exported = new Set(['BaseTable', 'DataCrudTable', 'ConditionEditor']);
	assert.deepEqual(staleNames('`@axclogo/uikit/table` provides BaseTable, DataTable and DataCrudTable.', exported), [
		'DataTable',
	]);
	// Identifiers an example declares and third-party names that share a stem are not exports.
	const example = 'export function FilterEditor() { return <ConditionEditor /> } // CodeMirror, AxcEval';
	assert.deepEqual(staleNames(example, exported), []);
	// Link targets are not prose.
	assert.deepEqual(staleNames('[guide](./DataTableGuide.md) for BaseTable', exported), []);
});
