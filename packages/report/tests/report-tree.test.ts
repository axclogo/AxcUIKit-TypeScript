import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import type { ConditionReport, Json as ReportJson, PluginReport } from '@axclogo/eval';
import {
	conditionGroupPaths,
	filterConditionReport,
	formatReportValue,
	pluginGroupPaths,
	reportGroupKey,
} from '../src/report-tree.js';

const fixture = JSON.parse(readFileSync(new URL('./fixtures/condition.json', import.meta.url), 'utf8')) as {
	expected: ConditionReport;
	skipExpected: ConditionReport;
};
const plugins = JSON.parse(readFileSync(new URL('./fixtures/plugins.json', import.meta.url), 'utf8')) as Record<
	'need' | 'decided' | 'skipped',
	PluginReport
>;

test('filters keep ancestors, honor skipped visibility and never mutate the report', () => {
	const before = JSON.stringify(fixture.expected);
	const negative = filterConditionReport(fixture.expected, { status: 'notMatched' })!;
	assert.equal(negative.kind, 'group');
	assert.deepEqual(
		negative.children.map((node) => node.path),
		[['rules', 1]],
	);
	const decisive = filterConditionReport(fixture.expected, { decisiveOnly: true })!;
	assert.deepEqual(
		decisive.children.map((node) => node.path),
		[['rules', 1]],
	);
	const noSkipped = filterConditionReport(fixture.expected, { showSkipped: false })!;
	assert.deepEqual(
		noSkipped.children.map((node) => node.path),
		[
			['rules', 0],
			['rules', 1],
		],
	);
	const skipped = filterConditionReport(fixture.skipExpected, { status: 'skipped' })!;
	assert.equal(skipped.status, 'skipped');
	assert.equal(skipped.children.length, 3);
	assert.equal(filterConditionReport(fixture.expected, { showSkipped: false, status: 'skipped' }), null);
	assert.equal(JSON.stringify(fixture.expected), before);
});

test('group keys include execution, strategy, branch, phase and condition path', () => {
	assert.deepEqual(conditionGroupPaths(fixture.expected, 'execution:strategy:branch'), [
		'execution:strategy:branch:[]',
		'execution:strategy:branch:["rules",2]',
	]);
	assert.deepEqual(pluginGroupPaths(plugins.skipped, 'execution:strategy:branch'), [
		'execution:strategy:branch:pre:[]',
		'execution:strategy:branch:post:[]',
	]);
	assert.equal(reportGroupKey('root', ['rules', 0]), 'root:["rules",0]');
});

test('operand formatting keeps every JSON value distinct while leaving plain text unquoted', () => {
	const cases: Array<[ReportJson, string]> = [
		[false, 'false'],
		['false', '"false"'],
		[0, '0'],
		['0', '"0"'],
		[null, 'null'],
		['null', '"null"'],
		['', '""'],
		[' ', '" "'],
		['x', 'x'],
		[['x'], '["x"]'],
		['[1]', '"[1]"'],
		[['a,b'], '["a,b"]'],
		[['a', 'b'], '["a","b"]'],
		[[], '[]'],
		[{}, '{}'],
		['文本', '文本'],
	];
	for (const [value, shown] of cases) assert.equal(formatReportValue(value), shown, JSON.stringify(value));
	assert.equal(new Set(cases.map(([value]) => formatReportValue(value))).size, cases.length);
});
