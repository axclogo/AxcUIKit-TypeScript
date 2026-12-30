import { forwardRef, useId, useState } from 'react';
import { Button, Checkbox } from '@douyinfe/semi-ui';
import { IconChevronDown, IconChevronRight, IconDownload } from '@douyinfe/semi-icons';
import type { ConditionCatalog } from '@axclogo/uikit/condition';
import { ConditionReportView, conditionGroupPaths } from './ConditionReportView.js';
import { PluginReportView, pluginGroupPaths } from './PluginReportView.js';
import { StatusBadge, type ReportStatus } from './StatusBadge.js';
import { DecisionPill, ValueChip } from './values.js';
import { assertHostReport } from './host-report.js';
import { text } from './core/locales/index.js';
import type { HostBranchOutcome, HostExecutionReport, ReportFilter, ReportViewProps } from './types.js';

/** Props for the host strategy execution report shell. */
export interface StrategyExecutionReportProps extends ReportViewProps {
	/** Host-owned execution envelope; UIKit does not schedule or infer outcomes. */
	report: HostExecutionReport;
	/** Optional saved catalog for custom operator and referenced-field labels. */
	catalog?: ConditionCatalog;
}

type Strategy = HostExecutionReport['strategies'][number];

const branchPrefix = (executionId: string, strategyId: string, branchId: string) =>
	[executionId, strategyId, branchId].join(':');
const strategyKey = (report: HostExecutionReport, strategy: Strategy) =>
	`strategy:${report.executionId}:${strategy.strategyId}`;

function branchStatus(outcome: HostBranchOutcome): ReportStatus {
	if (outcome.status !== 'evaluated') return outcome.status;
	if ('trace' in outcome.report) return outcome.report.trace.status;
	return outcome.report.status === 'skipped' ? 'pluginSkipped' : outcome.report.status;
}

/** Every collapsible key: strategies, branches and all condition groups. */
function allKeys(report: HostExecutionReport) {
	return report.strategies.flatMap((strategy) => [
		strategyKey(report, strategy),
		...strategy.branches.flatMap((branch) => {
			const prefix = branchPrefix(report.executionId, strategy.strategyId, branch.branchId);
			const outcome = branch.outcome;
			const groups =
				outcome.status === 'evaluated'
					? 'trace' in outcome.report
						? conditionGroupPaths(outcome.report, prefix)
						: pluginGroupPaths(outcome.report, prefix)
					: outcome.status === 'skipped' && outcome.report
						? conditionGroupPaths(outcome.report, prefix)
						: [];
			return [`branch:${prefix}`, ...groups];
		}),
	]);
}

function exportReport(report: HostExecutionReport) {
	const url = URL.createObjectURL(new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' }));
	const anchor = document.createElement('a');
	anchor.href = url;
	anchor.download = `execution-${encodeURIComponent(report.executionId)}.json`;
	anchor.click();
	URL.revokeObjectURL(url);
}

/**
 * Read-only host shell for ordered strategy cards, If/Else if/Else branches, condition trees and plugin phases.
 * Throws `TypeError` during render for duplicate strategy or branch IDs and for a `selectedBranchId` that names no branch.
 */
export const StrategyExecutionReport = forwardRef<HTMLDivElement, StrategyExecutionReportProps>(
	function StrategyExecutionReport({ report, catalog, className, style, ...htmlProps }, ref) {
		assertHostReport(report);
		const baseId = useId();
		const [collapsed, setCollapsed] = useState<ReadonlySet<string>>(new Set());
		const [onlyNotMatched, setOnlyNotMatched] = useState(false);
		const [decisiveOnly, setDecisiveOnly] = useState(false);
		const [showSkipped, setShowSkipped] = useState(true);
		const filter: ReportFilter = { status: onlyNotMatched ? 'notMatched' : undefined, decisiveOnly, showSkipped };
		const tree = {
			catalog,
			filter,
			collapsedPaths: [...collapsed],
			onCollapsedPathsChange: (paths: string[]) => setCollapsed(new Set(paths)),
		};
		const toggle = (key: string) => {
			const next = new Set(collapsed);
			if (next.has(key)) next.delete(key);
			else next.add(key);
			setCollapsed(next);
		};
		const renderOutcome = (outcome: HostBranchOutcome, prefix: string) => {
			if (outcome.status === 'failed')
				return (
					<div className="axc-report-line">
						{typeof outcome.error === 'string' ? <span>{outcome.error}</span> : <ValueChip value={outcome.error} />}
					</div>
				);
			if (outcome.status === 'selectedElse') return <p className="axc-report-reason">{text.elseSelected}</p>;
			if (outcome.status === 'skipped')
				return (
					<>
						<p className="axc-report-reason">{text.reasons[outcome.reason]}</p>
						{outcome.report && (
							<ConditionReportView report={outcome.report} showSummary={false} pathPrefix={prefix} {...tree} />
						)}
					</>
				);
			return 'trace' in outcome.report ? (
				<ConditionReportView report={outcome.report} showSummary={false} pathPrefix={prefix} {...tree} />
			) : (
				<PluginReportView report={outcome.report} pathPrefix={prefix} {...tree} />
			);
		};
		const disclosure = (key: string, label: string, contentId: string) => (
			<Button
				size="small"
				theme="borderless"
				type="tertiary"
				className="axc-report-disclosure"
				icon={collapsed.has(key) ? <IconChevronRight aria-hidden /> : <IconChevronDown aria-hidden />}
				aria-expanded={!collapsed.has(key)}
				aria-controls={contentId}
				onClick={() => toggle(key)}
			>
				{label}
			</Button>
		);
		return (
			<div
				role="region"
				aria-label={text.title}
				{...htmlProps}
				ref={ref}
				className={['axc-report', className].filter(Boolean).join(' ')}
				style={style}
			>
				<header className="axc-report-header">
					<div className="axc-report-conclusion">
						<span>
							{report.status === 'completed'
								? `${text.completedSummary} · ${text.strategyCount(report.strategies.length)}`
								: report.status === 'pending'
									? text.pendingSummary
									: text.failedSummary}
						</span>
						{report.finalDecision !== undefined && (
							<span className="axc-report-final">
								{text.finalDecision}
								<DecisionPill decision={report.finalDecision} />
							</span>
						)}
					</div>
					<details className="axc-report-technical">
						<summary>{text.technicalDetails}</summary>
						<div className="axc-report-line">
							<span>
								{text.labeled(text.executionId)}
								{report.executionId}
							</span>
							{report.startedAt !== undefined && (
								<span>
									{text.labeled(text.startedAt)}
									{report.startedAt}
								</span>
							)}
							<span>
								{text.labeled(text.duration)}
								{report.durationMs === undefined ? text.unknown : `${report.durationMs}ms`}
							</span>
						</div>
						<pre>{JSON.stringify(report, null, 2)}</pre>
					</details>
					<div className="axc-report-toolbar">
						<Button size="small" theme="borderless" onClick={() => setCollapsed(new Set())}>
							{text.expandAll}
						</Button>
						<Button size="small" theme="borderless" onClick={() => setCollapsed(new Set(allKeys(report)))}>
							{text.collapseAll}
						</Button>
						<Checkbox checked={onlyNotMatched} onChange={(event) => setOnlyNotMatched(event.target.checked === true)}>
							{text.onlyNotMatched}
						</Checkbox>
						<Checkbox checked={decisiveOnly} onChange={(event) => setDecisiveOnly(event.target.checked === true)}>
							{text.decisiveOnly}
						</Checkbox>
						<Checkbox checked={showSkipped} onChange={(event) => setShowSkipped(event.target.checked === true)}>
							{text.showSkipped}
						</Checkbox>
						<Button
							size="small"
							theme="borderless"
							icon={<IconDownload aria-hidden />}
							onClick={() => exportReport(report)}
						>
							{text.exportJson}
						</Button>
					</div>
				</header>
				{report.strategies.map((strategy, strategyIndex) => {
					const key = strategyKey(report, strategy);
					const strategyContentId = `${baseId}-${strategyIndex}`;
					const selected = strategy.branches.find((branch) => branch.branchId === strategy.selectedBranchId);
					return (
						<section className="axc-report-strategy" key={key}>
							<div className="axc-report-strategy-header">
								{disclosure(key, `#${strategy.executionOrder} ${strategy.name}`, strategyContentId)}
								{strategy.mode && <span className="axc-report-mode">{strategy.mode}</span>}
								{selected && (
									<span className="axc-report-selected">
										{text.labeled(text.selectedBranch)}
										{selected.label}
									</span>
								)}
							</div>
							{!collapsed.has(key) && (
								<div id={strategyContentId} className="axc-report-branches">
									{strategy.branches
										.filter((branch) => showSkipped || branch.outcome.status !== 'skipped')
										.map((branch, branchIndex) => {
											const prefix = branchPrefix(report.executionId, strategy.strategyId, branch.branchId);
											const branchKey = `branch:${prefix}`;
											const branchContentId = `${strategyContentId}-${branchIndex}`;
											return (
												<section
													className={[
														'axc-report-branch',
														branch.branchId === strategy.selectedBranchId && 'axc-report-branch-selected',
													]
														.filter(Boolean)
														.join(' ')}
													key={branchKey}
													data-branch-status={branch.outcome.status}
												>
													<div className="axc-report-branch-header">
														{disclosure(branchKey, branch.label, branchContentId)}
														{branch.branchId === strategy.selectedBranchId && (
															<span className="axc-report-hit">{text.hit}</span>
														)}
														<StatusBadge status={branchStatus(branch.outcome)} />
														<span className="axc-report-decision-label">{text.decision}</span>
														<DecisionPill decision={branch.configuredDecision} />
														{branch.description !== undefined && (
															<span className="axc-report-description">{branch.description}</span>
														)}
													</div>
													{!collapsed.has(branchKey) && (
														<div id={branchContentId} className="axc-report-branch-body">
															{renderOutcome(branch.outcome, prefix)}
														</div>
													)}
												</section>
											);
										})}
								</div>
							)}
						</section>
					);
				})}
			</div>
		);
	},
);
