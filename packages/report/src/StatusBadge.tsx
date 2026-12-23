import { Tag, Tooltip } from '@douyinfe/semi-ui';
import type { EvaluatedStatus } from '@axclogo/eval';
import { text } from './core/locales/index.js';
/** Visual states used by condition, plugin and host strategy reports. */
export type ReportStatus =
	| EvaluatedStatus
	| 'skipped'
	| 'failed'
	| 'completed'
	| 'pending'
	| 'needPlugin'
	| 'decided'
	| 'pluginSkipped'
	| 'selectedElse';
type Color = 'green' | 'red' | 'grey' | 'blue';
const colors: Record<ReportStatus, Color> = {
	matched: 'green',
	notMatched: 'red',
	skipped: 'grey',
	failed: 'red',
	completed: 'green',
	pending: 'blue',
	needPlugin: 'blue',
	decided: 'blue',
	pluginSkipped: 'grey',
	selectedElse: 'blue',
};
/** Compact status tag. A host failure is solid so it never reads as an ordinary negative match. */
export function StatusBadge({ status, reason }: { status: ReportStatus; reason?: string }) {
	const tag = (
		<Tag
			size="small"
			type={status === 'failed' ? 'solid' : 'light'}
			color={colors[status]}
			className="axc-report-status"
		>
			{text.status[status]}
		</Tag>
	);
	return reason ? (
		<Tooltip content={reason}>
			<span className="axc-report-status-hint" tabIndex={0}>
				{tag}
			</span>
		</Tooltip>
	) : (
		tag
	);
}
