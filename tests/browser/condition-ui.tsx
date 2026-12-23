import { useState } from 'react';
import { createRoot } from 'react-dom/client';
import {
	ConditionEditor,
	ConditionSimulationResult,
	type ConditionSimulation,
	type ConditionField,
	type ConditionValue,
} from '@axclogo/uikit/condition';
import {
	PluginDecisionEditor,
	newPluginPlan,
	type DecisionPlugin,
	type PluginEvaluator,
	type PluginPlan,
} from '@axclogo/uikit/decision-plugins';
import '@axclogo/uikit/condition/styles.css';
import '@axclogo/uikit/decision-plugins/styles.css';

declare global {
	interface Window {
		externalResult: ConditionSimulation;
		executions: number;
	}
}

const fields: ConditionField[] = [
	{ name: 'score', label: '分数', dataType: 'number', valueSources: ['value', 'field'] },
	{ name: 'threshold', label: '阈值', dataType: 'number' },
	{ name: 'country', label: '国家' },
	{ name: 'status', label: '状态' },
];
const value: ConditionValue = {
	combinator: 'and',
	not: false,
	rules: [
		{ field: 'score', operator: '>=', value: 'threshold', valueSource: 'field' },
		{ field: 'country', operator: '=', value: 'US' },
		{ field: 'status', operator: 'null', value: null },
	],
};
/** Bracket layout cases: a middle subgroup, a one-rule subgroup and an empty subgroup. */
const bracket: ConditionValue = {
	combinator: 'and',
	not: false,
	rules: [
		{ field: 'country', operator: '=', value: 'US' },
		{
			combinator: 'or',
			not: false,
			rules: [
				{ field: 'score', operator: '>=', value: 80 },
				{ field: 'status', operator: 'null', value: null },
			],
		},
		{ combinator: 'and', not: false, rules: [{ field: 'country', operator: '=', value: 'CN' }] },
		{ combinator: 'or', not: true, rules: [] },
		{ field: 'status', operator: 'null', value: null },
	],
};
const record = { score: 90, threshold: 80, country: 'CN' + 'x'.repeat(200), status: null };
const catalog = { fields: [{ name: 'minimum', label: 'Minimum', dataType: 'number' as const }] };
const plugin: DecisionPlugin = {
	id: 'test',
	label: 'Test',
	initialConfig: () => ({ endpoint: 'a' }),
	renderEditor: (p) => (
		<input
			aria-label="Endpoint"
			value={String(p.config.endpoint)}
			onChange={(e) => p.onChange({ endpoint: e.target.value })}
		/>
	),
	validate() {},
	async execute() {
		window.executions++;
		return { score: 90 };
	},
};
const evaluator: PluginEvaluator = {
	conditionFields: () => [],
	pluginFields: () => [],
	reportPlugin: () => {
		throw new TypeError('Not used in this test');
	},
	pluginInput: () => ({}),
	validatePlugin() {},
	projectPluginOutputs: () => ({ score: 90 }),
	evaluatePlugin: () => {
		throw new Error('evaluation must not run');
	},
};
const initialPlan: PluginPlan = {
	...newPluginPlan(plugin),
	inputs: { minimum: 'minimum' },
	outputs: [{ key: 'score', path: '$.score', type: 'number' }],
	postcondition: { combinator: 'and', not: false, rules: [{ field: 'plugin.score', operator: '>=', value: 80 }] },
};
window.executions = 0;

function Fixture() {
	const [plan, setPlan] = useState(initialPlan);
	return (
		<>
			<section id="result" style={{ width: 320 }}>
				<ConditionSimulationResult fields={fields} value={value} result={window.externalResult} record={record} />
			</section>
			<section id="issues">
				<ConditionEditor
					fields={fields}
					value={value}
					onChange={() => {}}
					additionalIssues={[{ code: 'host.field', path: ['rules', 0, 'field'], message: '该事件不提供此字段' }]}
				/>
			</section>
			<section id="bracket-wide" style={{ width: 760 }}>
				<ConditionEditor fields={fields} value={bracket} onChange={() => {}} />
			</section>
			<section id="bracket-narrow" style={{ width: 360 }}>
				<ConditionEditor fields={fields} value={bracket} onChange={() => {}} />
			</section>
			<section id="plugin" style={{ width: 320 }}>
				<PluginDecisionEditor
					value={plan}
					onChange={setPlan}
					catalog={catalog}
					plugins={[plugin]}
					evaluator={evaluator}
					allowExecution={false}
					additionalIssues={[{ code: 'host.plan', path: ['config', 'missing'], message: '计划配置不可用' }]}
				/>
			</section>
		</>
	);
}

createRoot(document.getElementById('root')!).render(<Fixture />);
