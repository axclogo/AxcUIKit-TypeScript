import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import test from 'node:test';
import type { ConditionReport, Json, PluginReport } from '@axclogo/eval';
import { evaluator } from '../../../tests/setup/eval.js';
import { expected, pluginDecided, pluginNeed, pluginSkippedReport, skipExpected } from '../demo/data.js';

const fixture = JSON.parse(readFileSync(new URL('./fixtures/condition.json', import.meta.url), 'utf8')) as {
	expected: ConditionReport;
	skipExpected: ConditionReport;
};
const plugins = JSON.parse(readFileSync(new URL('./fixtures/plugins.json', import.meta.url), 'utf8')) as Record<
	'need' | 'decided' | 'skipped',
	PluginReport
>;

test('demo report data stays identical to the frozen protocol fixtures', () => {
	assert.deepEqual(expected, fixture.expected);
	assert.deepEqual(skipExpected, fixture.skipExpected);
	assert.deepEqual(pluginNeed, plugins.need);
	assert.deepEqual(pluginDecided, plugins.decided);
	assert.deepEqual(pluginSkippedReport, plugins.skipped);
});

test(
	'the committed condition fixture is the adjacent AxcEval frozen fixture when that source checkout exists',
	{ skip: !existsSync(new URL('../../../../AxcEval/fixtures/report.fixtures.json', import.meta.url)) },
	() => {
		const source = JSON.parse(
			readFileSync(new URL('../../../../AxcEval/fixtures/report.fixtures.json', import.meta.url), 'utf8'),
		);
		assert.deepEqual(fixture, source);
	},
);

test('the installed complete Eval package produces the frozen condition and plugin reports', () => {
	const source = JSON.parse(readFileSync(new URL('./fixtures/condition.json', import.meta.url), 'utf8')) as {
		catalog: Json;
		condition: Json;
		record: Record<string, Json>;
		expected: ConditionReport;
		skipExpected: ConditionReport;
	};
	assert.deepEqual(evaluator.reportCondition(source.condition, source.catalog, source.record, false), source.expected);
	assert.deepEqual(
		evaluator.skipCondition(source.condition, source.catalog, 'earlierBranchMatched', false),
		source.skipExpected,
	);
	const catalog = { fields: [{ name: 'minimum', label: '最低值', dataType: 'number' }] };
	const plan = {
		version: 1,
		plugin: 'risk-check',
		config: {},
		inputs: { minimum: 'minimum' },
		outputs: [{ key: 'score', path: '$.score', type: 'number' }],
		precondition: null,
		postcondition: { combinator: 'and', not: false, rules: [{ field: 'plugin.score', operator: '>=', value: 80 }] },
	};
	const record = { minimum: 80 };
	const need = evaluator.reportPlugin(plan, catalog, record);
	assert.deepEqual(need, plugins.need);
	if (need.status !== 'needPlugin') throw new TypeError('Expected needPlugin report');
	assert.deepEqual(
		evaluator.reportPlugin(plan, catalog, record, { status: 'ok', requestId: need.requestId, result: { score: 90 } }),
		plugins.decided,
	);
	const skippedPlan = {
		...plan,
		precondition: { combinator: 'and', not: false, rules: [{ field: 'minimum', operator: '>=', value: 100 }] },
	};
	assert.deepEqual(evaluator.reportPlugin(skippedPlan, catalog, record), plugins.skipped);
});
