import { forwardRef } from 'react';
import type { ConditionCatalog } from '@axclogo/uikit/condition';
import type { PluginReport } from '@axclogo/eval';
import { ConditionReportView } from './ConditionReportView.js';
import { StatusBadge } from './StatusBadge.js';
import { ValueChip } from './values.js';
import { text } from './core/locales/index.js';
import type { ReportFilter, ReportTreeControls, ReportViewProps } from './types.js';

export { pluginGroupPaths } from './report-tree.js';

/** Props for a read-only AxcEval plugin report. */
export interface PluginReportViewProps extends ReportViewProps, ReportTreeControls {
	/** Report returned by `reportPlugin`. */
	report: PluginReport;
	/** Optional saved catalog for custom operator and referenced-field labels. */
	catalog?: ConditionCatalog;
	/** Optional filter applied independently to both condition gates. */
	filter?: ReportFilter;
}

/** Read-only plugin phase report. UIKit never invokes the plugin or treats a pending reply as a negative match. */
export const PluginReportView = forwardRef<HTMLDivElement, PluginReportViewProps>(function PluginReportView(
	{ report, catalog, filter, pathPrefix = '', collapsedPaths, onCollapsedPathsChange, className, style, ...htmlProps },
	ref,
) {
	const phase = { catalog, filter, showSummary: false, collapsedPaths, onCollapsedPathsChange } as const;
	return (
		<div
			role="group"
			aria-label={text.pluginReport}
			{...htmlProps}
			ref={ref}
			className={['axc-report-plugin', className].filter(Boolean).join(' ')}
			style={style}
		>
			<div className="axc-report-line">
				<StatusBadge status={report.status === 'skipped' ? 'pluginSkipped' : report.status} />
				<span>
					{report.status === 'needPlugin'
						? text.pluginWaiting
						: report.status === 'decided'
							? text.pluginCalled
							: text.pluginNotCalled}
				</span>
				{report.post.trace.status === 'skipped' && (
					<span className="axc-report-reason">{text.reasons[report.post.trace.reason]}</span>
				)}
			</div>
			{report.status !== 'skipped' && (
				<div className="axc-report-line">
					{report.status === 'needPlugin' ? (
						<>
							<span className="axc-report-label">{text.labeled(text.pluginInput)}</span>
							<ValueChip value={report.input} />
						</>
					) : (
						<>
							<span className="axc-report-label">{text.labeled(text.pluginOutputs)}</span>
							<ValueChip value={report.outputs} />
							<span className="axc-report-label">{text.labeled(text.pluginResult)}</span>
							<StatusBadge status={report.matched ? 'matched' : 'notMatched'} />
						</>
					)}
				</div>
			)}
			<section className="axc-report-phase">
				<h4>{text.precondition}</h4>
				{report.pre ? (
					<ConditionReportView report={report.pre} pathPrefix={pathPrefix + ':pre'} {...phase} />
				) : (
					<p className="axc-report-empty">{text.preconditionNotConfigured}</p>
				)}
			</section>
			<section className="axc-report-phase">
				<h4>{text.postcondition}</h4>
				<ConditionReportView report={report.post} pathPrefix={pathPrefix + ':post'} {...phase} />
			</section>
		</div>
	);
});
