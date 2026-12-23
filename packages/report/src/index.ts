/** Read-only strategy, condition and plugin execution reports. UIKit never evaluates report data. */
export { ConditionReportView, conditionGroupPaths, type ConditionReportViewProps } from './ConditionReportView.js';
export { PluginReportView, pluginGroupPaths, type PluginReportViewProps } from './PluginReportView.js';
export { StrategyExecutionReport, type StrategyExecutionReportProps } from './StrategyExecutionReport.js';
export type {
	HostBranchOutcome,
	HostReportBranch,
	HostReportStrategy,
	HostExecutionReport,
	ReportFilter,
	ReportViewProps,
	ReportTreeControls,
} from './types.js';
export type { ReportStatus } from './StatusBadge.js';
export type {
	Json,
	Path,
	HostSkipReason,
	SkipReason,
	EvaluatedStatus,
	EvaluatedGroup,
	SkippedGroup,
	EvaluatedRule,
	SkippedRule,
	SkippedNode,
	ReportNode,
	EvaluatedConditionReport,
	SkippedConditionReport,
	ConditionReport,
	PluginReport,
	ReportEvidence,
	ReportEvidenceCallback,
} from '@axclogo/eval';
export type {
	ConditionCatalog,
	ConditionField,
	ConditionFieldBase,
	ConditionOption,
	ConditionOperator,
	ConditionDataType,
	ConditionValueShape,
} from '@axclogo/uikit/condition';
