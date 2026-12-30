import type {
	ConditionReportViewProps,
	HostExecutionReport,
	PluginReportViewProps,
	ReportNode,
	EvaluatedGroup,
	SkippedConditionReport,
	SkippedRule,
	StrategyExecutionReportProps,
} from '@axclogo/uikit/report';
import { reportPlugin } from '@axclogo/eval';

const node: ReportNode = {
	kind: 'rule',
	path: ['rules', 0],
	field: 'score',
	label: 'Score',
	dataType: 'number',
	operator: '>=',
	valueSource: 'value',
	value: 80,
	status: 'matched',
	operands: { actual: 90, expected: 80 },
};
const report: HostExecutionReport = {
	schemaVersion: 1,
	executionId: 'execution',
	status: 'completed',
	durationMs: 0,
	finalDecision: { label: '通过', tone: 'success' },
	strategies: [
		{
			strategyId: 'strategy',
			version: '1',
			name: 'Strategy',
			executionOrder: 1,
			branches: [
				{ branchId: 'if', label: 'If', configuredDecision: { label: '拒绝' }, outcome: { status: 'selectedElse' } },
			],
		},
	],
};
export const strategyProps: StrategyExecutionReportProps = { report };
export const conditionProps: ConditionReportViewProps = {
	report: {
		schemaVersion: 1,
		matched: true,
		trace: {
			kind: 'group',
			path: [],
			combinator: 'and',
			negated: false,
			status: 'matched',
			rawMatched: true,
			children: [node],
		},
		decisiveRules: [{ path: node.path, matched: true }],
	},
};
export const pluginProps: PluginReportViewProps = {
	report: {
		schemaVersion: 1,
		status: 'needPlugin',
		requestId: 'request',
		input: {},
		pre: null,
		post: {
			schemaVersion: 1,
			trace: {
				kind: 'group',
				path: [],
				combinator: 'and',
				negated: false,
				status: 'skipped',
				reason: 'awaitingPlugin',
				children: [],
			},
			decisiveRules: [],
		},
	},
};

export const firstPluginPhase = reportPlugin({}, {}, {});
// @ts-expect-error Evaluated groups must carry their pre-negation result.
export const missingRaw: EvaluatedGroup = {
	kind: 'group',
	path: [],
	combinator: 'and',
	negated: false,
	status: 'matched',
	children: [],
};
export const inventedResult: SkippedConditionReport = {
	schemaVersion: 1,
	// @ts-expect-error Skipped reports cannot claim a boolean result.
	matched: true,
	trace: {
		kind: 'group',
		path: [],
		combinator: 'and',
		negated: false,
		status: 'skipped',
		reason: 'notSelected',
		children: [],
	},
	decisiveRules: [],
};
export const inventedOperands: SkippedRule = {
	kind: 'rule',
	path: [],
	field: 'f',
	label: 'F',
	dataType: 'string',
	operator: '=',
	valueSource: 'value',
	value: 'x',
	status: 'skipped',
	reason: 'notSelected',
	// @ts-expect-error Skipped rules cannot carry operands.
	operands: { actual: 'x' },
};
