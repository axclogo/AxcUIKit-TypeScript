import { Tag, Tooltip } from '@douyinfe/semi-ui';
import type { EvaluatedStatus } from '@axclogo/eval';
import { text } from './core/locales/index.js';
/** States shown by condition, plugin and branch reports. */
export type ReportStatus =
	EvaluatedStatus | 'skipped' | 'failed' | 'needPlugin' | 'decided' | 'pluginSkipped' | 'selectedElse';
/**
 * Compact status chip. Condition results and execution states report what an operator or phase produced, not whether it
 * was good, so they are never green or red. Only a host failure is a solid red tag, because it is a real error rather
 * than a result. `reason` puts an explanation in a keyboard- and touch-reachable tooltip.
 */
export function StatusBadge({ status, reason }: { status: ReportStatus; reason?: string }) {
	const badge =
		status === 'failed' ? (
			<Tag size="small" type="solid" color="red">
				{text.status.failed}
			</Tag>
		) : (
			<span className="axc-report-status" data-status={status}>
				{text.status[status]}
			</span>
		);
	return reason ? (
		<Tooltip content={reason}>
			<span className="axc-report-status-hint" tabIndex={0}>
				{badge}
			</span>
		</Tooltip>
	) : (
		badge
	);
}
