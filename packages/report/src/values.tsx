import type { Json as ReportJson } from '@axclogo/eval';
import { formatReportValue } from './report-tree.js';

/** One frozen report value as a compact monospace chip. Long values wrap instead of being cut off. */
export function ValueChip({ value }: { value: ReportJson }) {
	return <code className="axc-report-chip">{formatReportValue(value)}</code>;
}

/**
 * A host value shown as written by the host, with no interpretation: a string is display text, any other JSON value is
 * a value chip. `pill` frames the text like a tag; unlike Semi Tag it wraps, so long host text is never cut off.
 */
export function HostValue({ value, pill = false }: { value: ReportJson; pill?: boolean }) {
	if (typeof value !== 'string') return <ValueChip value={value} />;
	return <span className={pill ? 'axc-report-pill' : undefined}>{value}</span>;
}
