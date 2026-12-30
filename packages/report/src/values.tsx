import type { Json as ReportJson } from '@axclogo/eval';
import { formatReportValue } from './report-tree.js';
import type { HostDecision } from './types.js';

/** One frozen report value as a compact monospace chip. Long values wrap instead of being cut off. */
export function ValueChip({ value }: { value: ReportJson }) {
	return <code className="axc-report-chip">{formatReportValue(value)}</code>;
}

/**
 * A host decision as a tag-like pill: the label as written, light green for `tone: 'success'` and neutral grey otherwise.
 * Unlike Semi Tag it wraps, so a long label is never cut off.
 */
export function DecisionPill({ decision }: { decision: HostDecision }) {
	return (
		<span
			className={['axc-report-pill', decision.tone === 'success' && 'axc-report-pill-success']
				.filter(Boolean)
				.join(' ')}
		>
			{decision.label}
		</span>
	);
}
