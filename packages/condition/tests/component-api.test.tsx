import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';
import { createRef } from 'react';
import { cleanup, render, screen } from '@testing-library/react';
import * as condition from '../src/index.js';
import {
	AssistAction,
	ConditionAssist,
	ConditionEditor,
	ConditionSimulator,
	type AssistTransport,
	type ConditionValue,
} from '../src/index.js';

afterEach(cleanup);

test('public names have no legacy Axc aliases', () => {
	for (const name of [
		'AxcCondition',
		'AxcConditionAssist',
		'AxcConditionSimulator',
		'AxcConditionValue',
		'AxcIssue',
		'AxcValidationError',
		'AssistPanel',
		'ParseResult',
		'ConditionAssistParseResult',
	])
		assert.equal(Object.hasOwn(condition, name), false, name);
	assert.equal(condition.ConditionEditor, ConditionEditor);
	assert.equal(condition.ConditionAssist, ConditionAssist);
	assert.equal(condition.ConditionSimulator, ConditionSimulator);
});

const value: ConditionValue = { combinator: 'and', not: false, rules: [] };
const fields = [{ name: 'title', label: 'Title' }];
const transport: AssistTransport = { models: [], generate: async () => ({}) };

test('all editor roots forward refs, merge className/style and pass HTML attributes without leaking catalog props', () => {
	const editor = createRef<HTMLDivElement>();
	const assist = createRef<HTMLDivElement>();
	const simulator = createRef<HTMLDivElement>();
	const action = createRef<HTMLDivElement>();
	const style = { padding: 3 };
	render(
		<>
			<ConditionEditor
				ref={editor}
				fields={fields}
				value={value}
				allowEmpty
				onChange={() => {}}
				className="host"
				style={style}
				data-owner="editor"
			/>
			<ConditionAssist
				ref={assist}
				fields={fields}
				value={value}
				allowEmpty
				onChange={() => {}}
				assist={transport}
				data-owner="assist"
			/>
			<ConditionSimulator
				ref={simulator}
				fields={fields}
				value={value}
				samples={[]}
				selectedSampleId={null}
				simulate={() => assert.fail('not executed')}
				data-owner="simulator"
			/>
			<AssistAction
				ref={action}
				transport={transport}
				current={value}
				label="Assist"
				build={() => ({ model: 'm', prompt: 'p', response_schema: {} })}
				parse={(input) => ({ explanation: 'e', value: input as string })}
				validate={() => []}
				preview={(text) => text}
				onApply={() => {}}
				data-owner="action"
			/>
		</>,
	);
	for (const [ref, owner] of [
		[editor, 'editor'],
		[assist, 'assist'],
		[simulator, 'simulator'],
		[action, 'action'],
	] as const) {
		assert.equal(ref.current?.getAttribute('data-owner'), owner);
		assert.equal(ref.current?.hasAttribute('fields'), false);
		assert.equal(ref.current?.hasAttribute('value'), false);
		assert.equal(ref.current?.hasAttribute('allowEmpty'), false);
	}
	assert.equal(editor.current?.className, 'axc-condition host');
	assert.equal(editor.current?.style.padding, '3px');
	assert.ok(screen.getByRole('button', { name: '模拟执行' }).hasAttribute('disabled'));
});
