import type { ConditionCatalog } from '@axclogo/uikit/condition';
import type { ConditionReport, PluginReport } from '@axclogo/eval';
import type { HostExecutionReport } from '../src/index.js';
import conditionFixture from '../tests/fixtures/condition.json';
import pluginFixture from '../tests/fixtures/plugins.json';
import extraFixture from '../tests/fixtures/extra.json';

const asCatalog = (value: unknown) => value as ConditionCatalog;
const asConditionReport = (value: unknown) => value as ConditionReport;
const asPluginReport = (value: unknown) => value as PluginReport;
export const catalog: ConditionCatalog = {
	fields: [
		...asCatalog(conditionFixture.catalog).fields,
		{ name: 'minimum', label: '最低值', dataType: 'number' },
		{ name: 'plugin.score', label: '插件评分', dataType: 'number' },
	],
};
export const expected = asConditionReport(conditionFixture.expected);
export const skipExpected = asConditionReport(conditionFixture.skipExpected);
export const pluginNeed = asPluginReport(pluginFixture.need);
export const pluginDecided = asPluginReport(pluginFixture.decided);
const notReport = asConditionReport(extraFixture.not);
const valuesReport = asConditionReport(extraFixture.values);

const decidedBranch = (
	branchId: string,
	label: string,
	report: ConditionReport | PluginReport,
	configuredDecision: HostExecutionReport['strategies'][number]['branches'][number]['configuredDecision'],
) => ({
	branchId,
	label,
	configuredDecision,
	outcome: { status: 'evaluated' as const, report },
});

export const completedReport: HostExecutionReport = {
	schemaVersion: 1,
	executionId: 'execution-completed',
	status: 'completed',
	startedAt: '2026-12-23T10:30:00Z',
	durationMs: 42,
	finalDecision: '通过',
	strategies: [
		{
			strategyId: 'condition-strategy',
			version: '3',
			name: '条件分支策略',
			executionOrder: 1,
			mode: '正式运行',
			selectedBranchId: 'else',
			branches: [
				{ ...decidedBranch('if', 'If', expected, '拒绝'), description: '账号未启用' },
				{
					branchId: 'else-if-1',
					label: 'Else if 1',
					configuredDecision: '拒绝',
					outcome: { status: 'skipped', reason: 'notSelected' },
				},
				{
					branchId: 'else',
					label: 'Else',
					configuredDecision: '通过',
					description: '其余情况',
					outcome: { status: 'selectedElse' },
				},
			],
		},
		{
			strategyId: 'plugin-strategy',
			version: '1',
			name: '插件判断策略',
			executionOrder: 2,
			mode: '试运行',
			selectedBranchId: 'plugin-if',
			durationMs: 18,
			branches: [
				{ ...decidedBranch('plugin-if', 'If', pluginDecided, '通过'), description: '插件评分达标' },
				{
					branchId: 'plugin-else',
					label: 'Else',
					configuredDecision: '拒绝',
					outcome: { status: 'skipped', reason: 'earlierBranchMatched', report: skipExpected },
				},
			],
		},
		{
			strategyId: 'not-strategy',
			version: '2',
			name: '取反与空值策略',
			executionOrder: 3,
			durationMs: 9,
			branches: [
				decidedBranch('not-if', 'If', notReport, '拒绝'),
				decidedBranch('values-else-if', 'Else if 1', valuesReport, '拒绝'),
			],
		},
	],
};

export const pendingReport: HostExecutionReport = {
	schemaVersion: 1,
	executionId: 'execution-pending',
	status: 'pending',
	startedAt: '2026-12-23T10:31:00Z',
	strategies: [
		{
			strategyId: 'waiting-strategy',
			version: '1',
			name: '等待插件策略',
			executionOrder: 1,
			selectedBranchId: 'waiting-if',
			branches: [
				decidedBranch('waiting-if', 'If', pluginNeed, '通过'),
				{
					branchId: 'waiting-else',
					label: 'Else',
					configuredDecision: '拒绝',
					outcome: { status: 'skipped', reason: 'notSelected' },
				},
			],
		},
	],
};

export const failedReport: HostExecutionReport = {
	schemaVersion: 1,
	executionId: 'execution-failed',
	status: 'failed',
	startedAt: '2026-12-23T10:32:00Z',
	durationMs: 7,
	strategies: [
		{
			strategyId: 'failed-strategy',
			version: '1',
			name: '失败策略',
			executionOrder: 1,
			durationMs: 7,
			branches: [
				{
					branchId: 'failed-if',
					label: 'If',
					configuredDecision: '通过',
					outcome: { status: 'failed', error: '记录缺少必需字段' },
				},
				{
					branchId: 'failed-else',
					label: 'Else',
					configuredDecision: '拒绝',
					outcome: { status: 'skipped', reason: 'upstreamFailed' },
				},
			],
		},
	],
};

export const pluginSkippedReport = asPluginReport(pluginFixture.skipped);
