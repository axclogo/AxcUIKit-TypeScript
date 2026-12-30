import { forwardRef, useId, useMemo, useState } from 'react';
import { Button } from '@douyinfe/semi-ui';
import { IconChevronDown, IconChevronRight } from '@douyinfe/semi-icons';
import { operators, operatorsFor, type ConditionCatalog } from '@axclogo/uikit/condition';
import type { ConditionReport, ReportNode } from '@axclogo/eval';
import { StatusBadge } from './StatusBadge.js';
import { ValueChip } from './values.js';
import { filterConditionReport, reportGroupKey, reportPathKey } from './report-tree.js';
import { text } from './core/locales/index.js';
import type { ReportFilter, ReportTreeControls, ReportViewProps } from './types.js';

export { conditionGroupPaths } from './report-tree.js';

/** Props for a read-only AxcEval condition report tree. */
export interface ConditionReportViewProps extends ReportViewProps, ReportTreeControls {
	/** Report returned by `reportCondition` or `skipCondition`. */
	report: ConditionReport;
	/** Optional saved catalog for custom operator and referenced-field labels. */
	catalog?: ConditionCatalog;
	/** Optional client-side filtering; ancestors of matching nodes remain visible. */
	filter?: ReportFilter;
	/** Show the root result summary. Default true. */
	showSummary?: boolean;
}

type GroupReport = Extract<ReportNode, { kind: 'group' }>;
type RuleReport = Extract<ReportNode, { kind: 'rule' }>;

/**
 * Built-in operators without a comparison value, read from the Condition operator table. The number table lists every
 * built-in unary operator (null, notNull, isZero, isNotZero).
 */
const builtInUnary = new Set(
	operatorsFor({ name: 'value', label: 'value', dataType: 'number' })
		.filter((item) => item.valueShape === 'none')
		.map((item) => item.name),
);

const groupLabel = (node: GroupReport) =>
	node.negated
		? node.combinator === 'and'
			? text.groupLogic.notAnd
			: text.groupLogic.notOr
		: text.groupLogic[node.combinator];

/** One-based rule numbers in reading order of the full tree, so filtering never renumbers a rule. */
function ruleNumbers(report: ConditionReport) {
	const numbers = new Map<string, number>();
	const visit = (node: ReportNode) => {
		if (node.kind === 'rule') numbers.set(reportPathKey(node.path), numbers.size + 1);
		else node.children.forEach(visit);
	};
	visit(report.trace);
	return numbers;
}

interface TreeContext {
	catalog?: ConditionCatalog;
	numbers: ReadonlyMap<string, number>;
	decisive: ReadonlySet<string>;
	collapsed: ReadonlySet<string>;
	toggle: (key: string) => void;
	pathPrefix: string;
}

/**
 * A rule as one sentence: number, label, field, "value of", actual value, operator, comparison value and status.
 * A skipped rule has no actual value, so it reads as its configured condition.
 */
function RuleSentence({ node, context }: { node: RuleReport; context: TreeContext }) {
	const key = reportPathKey(node.path);
	const field = context.catalog?.fields.find((item) => item.name === node.field);
	const configured = field && operatorsFor(field).find((item) => item.name === node.operator);
	const operator =
		configured?.label ??
		(node.dataType === 'array' ? operators[`array.${node.operator}`] : undefined) ??
		operators[node.operator] ??
		node.operator;
	const unary =
		node.status === 'skipped'
			? configured
				? configured.valueShape === 'none'
				: builtInUnary.has(node.operator)
			: !Object.hasOwn(node.operands, 'expected');
	// A field reference names its target field; a fixed value is the comparison itself. A skipped field reference has
	// no recorded target value, so it shows only the field.
	const target =
		node.valueSource === 'field'
			? (context.catalog?.fields.find((item) => item.name === node.value)?.label ?? String(node.value))
			: undefined;
	const expected =
		node.status !== 'skipped' ? node.operands.expected : node.valueSource === 'value' ? node.value : undefined;
	return (
		<div
			className={['axc-report-rule', context.decisive.has(key) && 'axc-report-decisive'].filter(Boolean).join(' ')}
			data-report-path={key}
			data-report-status={node.status}
		>
			<span className="axc-report-index">{text.ruleNumber(context.numbers.get(key)!)}</span>
			{context.decisive.has(key) && <span className="axc-report-hidden-label">{text.decisiveRule}</span>}
			<span className="axc-report-label">{node.label}</span>
			<span className="axc-report-field">{node.field}</span>
			<span className="axc-report-of">{text.valueOf}</span>
			{node.status !== 'skipped' && <ValueChip value={node.operands.actual} />}
			<span>{operator}</span>
			{!unary && target !== undefined && (
				<>
					<span className="axc-report-label">{target}</span>
					<span className="axc-report-of">{text.valueOf}</span>
				</>
			)}
			{!unary && expected !== undefined && <ValueChip value={expected} />}
			<StatusBadge status={node.status} reason={node.status === 'skipped' ? text.reasons[node.reason] : undefined} />
		</div>
	);
}

function GroupBlock({ node, context, root = false }: { node: GroupReport; context: TreeContext; root?: boolean }) {
	const key = reportGroupKey(context.pathPrefix, node.path);
	const closed = context.collapsed.has(key);
	const bodyId = useId();
	const label = groupLabel(node);
	return (
		<div
			className={['axc-report-group', root && 'axc-report-group-root'].filter(Boolean).join(' ')}
			data-report-path={reportPathKey(node.path)}
			data-report-status={node.status}
		>
			<div className="axc-report-group-header">
				<Button
					size="small"
					theme="borderless"
					type="tertiary"
					className="axc-report-disclosure"
					icon={closed ? <IconChevronRight aria-hidden /> : <IconChevronDown aria-hidden />}
					aria-expanded={!closed}
					aria-controls={bodyId}
					onClick={() => context.toggle(key)}
				>
					{label}
				</Button>
				<StatusBadge status={node.status} reason={node.status === 'skipped' ? text.reasons[node.reason] : undefined} />
			</div>
			{!closed && (
				<div id={bodyId} className="axc-report-group-children">
					{node.children.map((child) =>
						child.kind === 'group' ? (
							<GroupBlock key={reportPathKey(child.path)} node={child} context={context} />
						) : (
							<RuleSentence key={reportPathKey(child.path)} node={child} context={context} />
						),
					)}
				</div>
			)}
		</div>
	);
}

/** Read-only condition report renderer. It displays evaluator state and operands without evaluating the condition. */
export const ConditionReportView = forwardRef<HTMLDivElement, ConditionReportViewProps>(function ConditionReportView(
	{
		report,
		catalog,
		filter,
		showSummary = true,
		pathPrefix = '',
		collapsedPaths,
		onCollapsedPathsChange,
		className,
		style,
		...htmlProps
	},
	ref,
) {
	const [localCollapsed, setLocalCollapsed] = useState<readonly string[]>([]);
	const collapsed = new Set(collapsedPaths ?? localCollapsed);
	const visible = useMemo(() => filterConditionReport(report, filter), [report, filter]);
	const numbers = useMemo(() => ruleNumbers(report), [report]);
	const decisive = useMemo(() => new Set(report.decisiveRules.map((rule) => reportPathKey(rule.path))), [report]);
	const toggle = (key: string) => {
		const next = new Set(collapsed);
		if (next.has(key)) next.delete(key);
		else next.add(key);
		setLocalCollapsed([...next]);
		onCollapsedPathsChange?.([...next]);
	};
	return (
		<div
			role="group"
			aria-label={text.conditionReport}
			{...htmlProps}
			ref={ref}
			className={['axc-report-condition', className].filter(Boolean).join(' ')}
			style={style}
		>
			{showSummary && (
				<div className="axc-report-summary">
					<strong>{text.conditionReport}</strong>
					<StatusBadge status={report.trace.status} />
				</div>
			)}
			{visible ? (
				<GroupBlock node={visible} context={{ catalog, numbers, decisive, collapsed, toggle, pathPrefix }} root />
			) : (
				<p className="axc-report-empty">{text.noMatches}</p>
			)}
		</div>
	);
});
