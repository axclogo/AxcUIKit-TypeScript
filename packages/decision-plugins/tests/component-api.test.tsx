import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';
import { createRef } from 'react';
import { cleanup, render } from '@testing-library/react';
import * as plugins from '../src/index.js';
import {
	PluginDecisionEditor,
	PluginTextAssist,
	indexDecisionPlugins,
	javascript,
	validateHttp,
	type ConditionField,
	type DecisionPlugin,
	type PluginEvaluator,
	type PluginPlan,
	type PluginReply,
} from '../src/index.js';

afterEach(cleanup);

test('public contracts expose options and the Eval ok reply status', () => {
	const field: ConditionField = {
		name: 'kind',
		label: 'Kind',
		dataType: 'enum',
		options: [{ value: 'a', label: 'A' }],
		// @ts-expect-error Eval's legacy key is not part of the public ConditionField contract.
		values: [],
	};
	const reply: PluginReply = {
		status: 'ok',
		requestId: 'r',
		result: null,
	};
	assert.equal(Object.hasOwn(field, 'options'), true);
	assert.equal(reply.requestId, 'r');
});

const plugin: DecisionPlugin = {
	id: 'custom',
	label: 'Custom',
	initialConfig: () => ({}),
	renderEditor: () => null,
	validate() {},
	execute: javascript,
};
const plan: PluginPlan = {
	version: 1,
	plugin: plugin.id,
	config: {},
	inputs: {},
	outputs: [],
	precondition: null,
	postcondition: { combinator: 'and', not: false, rules: [] },
};
const evaluator: PluginEvaluator = {
	conditionFields: () => [],
	pluginFields: () => [],
	reportPlugin: () => {
		throw new TypeError('Not used in this test');
	},
	pluginInput: () => ({}),
	validatePlugin() {},
	projectPluginOutputs: () => ({}),
	evaluatePlugin: () => ({
		status: 'skipped',
		pre: { matched: false, decisiveRules: [], trace: { kind: 'skipped', path: [], reason: 'andShortCircuit' } },
	}),
};

test('public runtime helpers are exported and the renamed index rejects duplicate ids', () => {
	assert.equal(indexDecisionPlugins([plugin]).get('custom'), plugin);
	assert.throws(() => indexDecisionPlugins([plugin, plugin]), /duplicate plugin id/);
	assert.equal(typeof javascript, 'function');
	assert.equal(typeof validateHttp, 'function');
	assert.equal(Object.hasOwn(plugins, 'registerDecisionPlugins'), false);
});

test('editor and text-assist roots forward refs and native props without leaking component props', () => {
	const editor = createRef<HTMLElement>();
	const assist = createRef<HTMLDivElement>();
	const style = { marginTop: 2 };
	render(
		<>
			<PluginDecisionEditor
				ref={editor}
				value={plan}
				onChange={() => {}}
				catalog={{ fields: [] }}
				plugins={[plugin]}
				evaluator={evaluator}
				samples={[]}
				className="host-editor"
				style={style}
				data-owner="editor"
			/>
			<PluginTextAssist
				ref={assist}
				assist={{ models: [], generate: async () => ({}) }}
				context={{}}
				value="draft"
				onApply={() => {}}
				target="Prompt"
				className="host-assist"
				data-owner="assist"
			/>
		</>,
	);
	assert.equal(editor.current?.getAttribute('data-owner'), 'editor');
	assert.equal(editor.current?.className, 'axc-plugin-editor host-editor');
	assert.equal(editor.current?.style.marginTop, '2px');
	assert.equal(editor.current?.hasAttribute('catalog'), false);
	assert.equal(editor.current?.hasAttribute('plugins'), false);
	assert.equal(assist.current?.getAttribute('data-owner'), 'assist');
	assert.equal(assist.current?.className, 'axc-assist host-assist');
	assert.equal(assist.current?.hasAttribute('target'), false);
});
