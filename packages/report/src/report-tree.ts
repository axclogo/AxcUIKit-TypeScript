import type { ConditionReport, Json as ReportJson, Path as ReportPath, PluginReport, ReportNode } from '@axclogo/eval';
import type { ReportFilter } from './types.js';

/** Stable key for a report path. */
export const reportPathKey = (path: ReportPath) => JSON.stringify(path);

/** Namespaced group key used by controlled collapse state. */
export const reportGroupKey = (prefix: string, path: ReportPath) => (prefix ? prefix + ':' : '') + reportPathKey(path);

/** Returns every collapsible group key in a condition report. */
export function conditionGroupPaths(report: ConditionReport, prefix = '') {
	const paths: string[] = [];
	const visit = (node: ReportNode) => {
		if (node.kind !== 'group') return;
		paths.push(reportGroupKey(prefix, node.path));
		node.children.forEach(visit);
	};
	visit(report.trace);
	return paths;
}

/** Returns every collapsible condition group key in a plugin report. */
export function pluginGroupPaths(report: PluginReport, prefix: string) {
	return [
		...(report.pre ? conditionGroupPaths(report.pre, prefix + ':pre') : []),
		...conditionGroupPaths(report.post, prefix + ':post'),
	];
}

/** True when a string's raw text would read as another JSON value, such as `"0"`, `"null"`, `"[1]"` or `""`. */
function readsAsOtherValue(value: string) {
	try {
		JSON.parse(value);
		return true;
	} catch {
		return value.trim() === '';
	}
}
/**
 * Formats a report operand so that every JSON value reads differently: strings are unquoted unless the raw text would
 * look like another value (a number, boolean, null, array, object or blank text); arrays and objects are compact JSON.
 */
export function formatReportValue(value: ReportJson): string {
	return typeof value === 'string' && !readsAsOtherValue(value) ? value : JSON.stringify(value);
}

function visibleTree(node: ReportNode, filter: ReportFilter, decisive: ReadonlySet<string>): ReportNode | null {
	if (node.status === 'skipped' && filter.showSkipped === false) return null;
	const matches =
		(filter.status === undefined || node.status === filter.status) &&
		(!filter.decisiveOnly || (node.kind === 'rule' && decisive.has(reportPathKey(node.path))));
	if (node.kind === 'rule') return matches ? node : null;
	const children = node.children.flatMap((child) => {
		const visible = visibleTree(child, filter, decisive);
		return visible ? [visible] : [];
	});
	if (node.status === 'skipped')
		return matches || children.length ? { ...node, children: children as typeof node.children } : null;
	return matches || children.length ? { ...node, children } : null;
}

/**
 * Filters a condition tree by status and evaluator-declared decisive rules. Ancestors of visible nodes remain,
 * while skipped subtrees stay intact when shown. The input report is never mutated.
 */
export function filterConditionReport(report: ConditionReport, filter: ReportFilter = {}) {
	const decisive = new Set(report.decisiveRules.map((rule) => reportPathKey(rule.path)));
	const trace = visibleTree(report.trace, filter, decisive);
	return trace?.kind === 'group' ? trace : null;
}
