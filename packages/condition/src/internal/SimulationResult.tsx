import { Typography } from '@douyinfe/semi-ui';
import type { IssuePath } from '../core/issues.js';
import { formatPath } from '../core/issues.js';
import type { ConditionRule, ConditionField, ConditionValue } from '../core/types.js';
import type { ConditionSimulation, ConditionTrace } from '../core/simulation.js';
import { operatorsFor } from '../core/operators.js';
import { operatorLabel } from './condition-editor.js';
import { groupLogicLabel, ui } from '../core/locales/index.js';

const pathKey = (path: IssuePath) => JSON.stringify(path);
const outcome = (matched: boolean) => (matched ? 'success' : 'danger');
const displayValue = (value: unknown) =>
	value === undefined ? ui.simulationEmptyValue : (JSON.stringify(value) ?? String(value));

/** A rule label, optionally annotated with the record's left value and fixed or referenced right value. */
function RuleDescription({
	rule,
	fields,
	record,
}: {
	rule: ConditionRule;
	fields: ConditionField[];
	record?: Record<string, unknown>;
}) {
	const field = fields.find((item) => item.name === rule.field)!;
	const operator = operatorsFor(field).find((item) => item.name === rule.operator)!;
	const right = rule.valueSource === 'field' ? record?.[String(rule.value)] : rule.value;
	return (
		<>
			{field.label} · {operatorLabel(field, operator)}
			{record && (
				<>
					{' · '}
					{ui.simulationValue(ui.simulationLeftValue, displayValue(record[rule.field]))} ·{' '}
					{ui.simulationValue(ui.simulationRightValue, displayValue(right))}
				</>
			)}
		</>
	);
}

function TraceNode({
	trace,
	nodes,
	fields,
	record,
	details,
}: {
	trace: ConditionTrace;
	nodes: Map<string, ConditionValue | ConditionRule>;
	fields: ConditionField[];
	record?: Record<string, unknown>;
	details?: boolean;
}) {
	const node = nodes.get(pathKey(trace.path))!;
	if (trace.kind === 'skipped')
		return (
			<li>
				<Typography.Text type="tertiary">
					<code>{formatPath(trace.path)}</code> ·{' '}
					{'rules' in node ? ui.simulationGroup : <RuleDescription rule={node} fields={fields} record={record} />} ·{' '}
					{trace.reason === 'andShortCircuit' ? ui.simulationSkippedAnd : ui.simulationSkippedOr}
				</Typography.Text>
			</li>
		);
	if (trace.kind === 'rule')
		return (
			<li>
				<Typography.Text type={outcome(trace.matched)}>
					<code>{formatPath(trace.path)}</code> ·{' '}
					<RuleDescription rule={node as ConditionRule} fields={fields} record={record} /> ·{' '}
					{trace.matched ? ui.simulationPassed : ui.simulationBlocked}
				</Typography.Text>
			</li>
		);
	return (
		<li>
			<Typography.Text type={outcome(trace.matched)}>
				<code>{formatPath(trace.path)}</code> · {groupLogicLabel(trace.combinator, trace.negated)} ·{' '}
				{trace.matched ? ui.simulationPassed : ui.simulationBlocked}
				{trace.negated && details && (
					<>
						{' · '}
						{ui.simulationNegationResult(
							trace.rawMatched ? ui.simulationPassed : ui.simulationBlocked,
							trace.matched ? ui.simulationPassed : ui.simulationBlocked,
						)}
					</>
				)}
				{trace.shortCircuitAt === undefined ? null : ` · ${ui.simulationShortCircuit(trace.shortCircuitAt + 1)}`}
			</Typography.Text>
			<ul>
				{trace.children.map((child) => (
					<TraceNode
						key={pathKey(child.path)}
						trace={child}
						nodes={nodes}
						fields={fields}
						record={record}
						details={details}
					/>
				))}
			</ul>
		</li>
	);
}

/** Shared result body for live simulations and read-only external results. */
export function SimulationResult({
	result,
	nodes,
	fields,
	record,
	details,
}: {
	result: ConditionSimulation;
	nodes: Map<string, ConditionValue | ConditionRule>;
	fields: ConditionField[];
	record?: Record<string, unknown>;
	details?: boolean;
}) {
	return (
		<div className="axc-result">
			<Typography.Text strong type={outcome(result.matched)}>
				{result.matched ? ui.simulationMatched : ui.simulationNotMatched}
			</Typography.Text>
			<Typography.Text strong>{ui.simulationDecisiveRules}</Typography.Text>
			{result.decisiveRules.length ? (
				<ul>
					{result.decisiveRules.map((decisive) => (
						<li key={pathKey(decisive.path)}>
							<Typography.Text type={outcome(decisive.matched)}>
								<code>{formatPath(decisive.path)}</code> ·{' '}
								<RuleDescription
									rule={nodes.get(pathKey(decisive.path)) as ConditionRule}
									fields={fields}
									record={record}
								/>{' '}
								· {decisive.matched ? ui.simulationPassed : ui.simulationBlocked}
							</Typography.Text>
						</li>
					))}
				</ul>
			) : (
				<Typography.Text type="tertiary">{ui.simulationNoDecisiveRules}</Typography.Text>
			)}
			<Typography.Text strong>{ui.simulationTrace}</Typography.Text>
			<ul>
				<TraceNode trace={result.trace} nodes={nodes} fields={fields} record={record} details={details} />
			</ul>
		</div>
	);
}
