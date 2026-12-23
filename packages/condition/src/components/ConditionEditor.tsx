import { forwardRef, type ComponentPropsWithoutRef } from 'react';
import { Button, Select, Tooltip } from '@douyinfe/semi-ui';
import { IconDelete, IconPlus } from '@douyinfe/semi-icons';
import type { Issue } from '@axclogo/uikit/shared';
import type { ConditionCatalog, ConditionValue, ConditionRule, ConditionField } from '../core/types.js';
import { emptyCondition, fieldRefOnly, validateCondition } from '../core/condition.js';
import { operatorsFor } from '../core/operators.js';
import { DEFAULT_MAX_LEVELS, sameType } from '../core/catalog.js';
import { GROUP_LOGIC, ui } from '../core/locales/index.js';
import type { IssuePath } from '../core/issues.js';
import { initialValue, operatorLabel, ruleFor } from '../internal/condition-editor.js';
import { RuleValue } from '../internal/RuleValue.js';
import { Hint, messages, ownIssues, selectLabel, startsWith, status } from '../internal/Hint.js';
import { useKeys } from '../internal/useKeys.js';
/**
 * Controlled condition editor. `onChange` receives drafts that may be incomplete; problems mark the
 * control they belong to and explain themselves in a tooltip. Call `parseCondition` before saving.
 */
export interface ConditionEditorProps
	extends ConditionCatalog, Omit<ComponentPropsWithoutRef<'div'>, 'onChange' | 'children'> {
	/** Controlled condition draft. Incomplete rules are allowed while editing. */
	value: ConditionValue;
	/** Receives an immutable draft after every edit. Use `readOnly` for a non-editable view. */
	onChange: (value: ConditionValue) => void;
	/** Keeps the layout but disables every control. */
	disabled?: boolean;
	/** Disables every control and hides add/remove buttons. */
	readOnly?: boolean;
	/** Accept an empty root group. Default false. What an empty condition means is up to the host. */
	allowEmpty?: boolean;
	/** Host validation problems, relative to the condition root. They annotate controls without changing `value`. */
	additionalIssues?: readonly Issue[];
}
interface GroupProps {
	onRemove?: () => void;
	catalog: ConditionCatalog;
	value: ConditionValue;
	onChange: (value: ConditionValue) => void;
	locked: boolean;
	readOnly?: boolean;
	depth: number;
	path: IssuePath;
	issues: Issue[];
}
function RuleRow({
	rule,
	path,
	fields,
	locked,
	issues,
	onChange,
	remove,
}: {
	rule: ConditionRule;
	path: IssuePath;
	fields: ConditionField[];
	locked: boolean;
	issues: Issue[];
	onChange: (value: ConditionRule) => void;
	remove?: () => void;
}) {
	const at = (key: string) => issues.filter((issue) => startsWith(issue.path, [...path, key]));
	const field = fields.find((item) => item.name === rule.field);
	const operators = field ? operatorsFor(field) : [];
	const operator = operators.find((item) => item.name === rule.operator);
	const showSource = Boolean(
		field &&
		operator &&
		operator.valueShape !== 'none' &&
		field.valueSources?.includes('field') &&
		!fieldRefOnly(field, operator),
	);
	const operatorIssues = field ? at('operator') : [];
	const sourceIssues = showSource ? at('valueSource') : [];
	const valueIssues = field && operator && operator.valueShape !== 'none' ? at('value') : [];
	const fieldIssues = issues.filter(
		(issue) => ![operatorIssues, sourceIssues, valueIssues].some((list) => list.includes(issue)),
	);
	const shared = { size: 'small', disabled: locked } as const;
	return (
		<div className="axc-rule">
			{issues.length > 0 && (
				<span className="axc-required" aria-hidden="true">
					*
				</span>
			)}
			<span className="axc-field">
				<Hint label={ui.field} issues={fieldIssues}>
					{(labelId) => (
						<Select
							{...selectLabel(labelId)}
							{...shared}
							filter
							validateStatus={status(fieldIssues)}
							value={rule.field}
							optionList={[
								...(field ? [] : [{ value: rule.field, label: ui.unknownField(rule.field) }]),
								...fields.map((item) => ({
									value: item.name,
									label: item.label,
									disabled: item.disabled || !operatorsFor(item).length,
								})),
							]}
							onChange={(name) => onChange(ruleFor(fields.find((item) => item.name === name)!))}
						/>
					)}
				</Hint>
			</span>
			{field && (
				<span className="axc-operator">
					<Hint label={ui.operator} issues={operatorIssues}>
						{(labelId) => (
							<Select
								{...selectLabel(labelId)}
								{...shared}
								filter
								validateStatus={status(operatorIssues)}
								value={rule.operator}
								optionList={[
									...(operator ? [] : [{ value: rule.operator, label: ui.unknownOperator(rule.operator) }]),
									...operators.map((item) => ({ value: item.name, label: operatorLabel(field, item) })),
								]}
								onChange={(name) => {
									const next = operators.find((item) => item.name === name)!;
									// Keep a field reference when the new operator still takes a value.
									onChange(
										rule.valueSource === 'field' && next.valueShape !== 'none'
											? { ...rule, operator: next.name }
											: ruleFor(field, next),
									);
								}}
							/>
						)}
					</Hint>
				</span>
			)}
			{field &&
				operator &&
				operator.valueShape !== 'none' &&
				field.valueSources?.includes('field') &&
				!fieldRefOnly(field, operator) && (
					<span className="axc-source">
						<Hint label={ui.valueSource} issues={sourceIssues}>
							{(labelId) => (
								<Select
									{...selectLabel(labelId)}
									{...shared}
									validateStatus={status(sourceIssues)}
									value={rule.valueSource ?? 'value'}
									optionList={[
										{ value: 'value', label: ui.fixedValue },
										{ value: 'field', label: ui.fieldReference },
									]}
									onChange={(source) =>
										onChange(
											source === 'field'
												? { field: rule.field, operator: rule.operator, value: '', valueSource: 'field' }
												: { field: rule.field, operator: rule.operator, value: initialValue(field, operator) },
										)
									}
								/>
							)}
						</Hint>
					</span>
				)}
			<span className="axc-value">
				{field &&
					operator &&
					(rule.valueSource === 'field' ? (
						<Hint label={ui.referencedField} issues={valueIssues}>
							{(labelId) => (
								<Select
									{...selectLabel(labelId)}
									{...shared}
									filter
									validateStatus={status(valueIssues)}
									placeholder={ui.choose}
									value={String(rule.value) || undefined}
									onChange={(value) => onChange({ ...rule, value: String(value) })}
									optionList={fields
										.filter((item) => !item.disabled && sameType(item, field))
										.map((item) => ({ value: item.name, label: item.label }))}
								/>
							)}
						</Hint>
					) : (
						<RuleValue
							rule={rule}
							field={field}
							operator={operator}
							disabled={locked}
							path={[...path, 'value']}
							issues={valueIssues}
							onChange={(value) => onChange({ ...rule, value })}
						/>
					))}
			</span>
			{remove && (
				<Button
					{...shared}
					type="danger"
					theme="borderless"
					className="axc-rule-remove"
					aria-label={ui.removeRule}
					icon={<IconDelete aria-hidden />}
					onClick={remove}
				/>
			)}
		</div>
	);
}
function ConditionGroup({ catalog, value, onChange, onRemove, locked, readOnly, depth, path, issues }: GroupProps) {
	const own = ownIssues(issues, path);
	const logicIssues = own.filter(
		(issue) => startsWith(issue.path, [...path, 'combinator']) || startsWith(issue.path, [...path, 'not']),
	);
	const childPaths = value.rules.map((_, index) => [...path, 'rules', index]);
	const unclaimed = issues.filter(
		(issue) =>
			startsWith(issue.path, path) &&
			!own.includes(issue) &&
			!childPaths.some((childPath) => startsWith(issue.path, childPath)),
	);
	const groupIssues = [...own.filter((issue) => !logicIssues.includes(issue)), ...unclaimed];
	const { keys, track, fresh } = useKeys(value.rules);
	const available = catalog.fields.filter((field) => !field.disabled && operatorsFor(field).length);
	const emit = (rules: ConditionValue['rules'], nextKeys: number[]) => {
		track(rules, nextKeys);
		onChange({ ...value, rules });
	};
	const patch = (index: number, node: ConditionRule | ConditionValue) =>
		emit(
			value.rules.map((rule, i) => (i === index ? node : rule)),
			keys,
		);
	const remove = (index: number) =>
		emit(
			value.rules.filter((_, i) => i !== index),
			keys.filter((_, i) => i !== index),
		);
	const append = (node: ConditionRule | ConditionValue) => emit([...value.rules, node], [...keys, fresh()]);
	const shared = { size: 'small', disabled: locked } as const;
	const logic = GROUP_LOGIC.find((item) => item.combinator === value.combinator && item.not === value.not);
	const empty = value.rules.length === 0;
	const logicControl = (
		<span className="axc-logic">
			<Hint label={ui.combinator} issues={logicIssues}>
				{(labelId) => (
					<Select
						{...selectLabel(labelId)}
						{...shared}
						value={logic?.label}
						optionList={GROUP_LOGIC.filter((item) => !item.not || catalog.allowNot !== false || value.not).map(
							(item) => ({ value: item.label, label: item.label }),
						)}
						triggerRender={() => (
							<span
								className={[
									'axc-logic-trigger',
									logicIssues.length > 0 && 'axc-logic-error',
									locked && 'axc-logic-locked',
								]
									.filter(Boolean)
									.join(' ')}
								title={logic?.label ?? ui.unknownLogic(value.combinator, value.not)}
							>
								{logic?.short ?? ui.invalidLogic}
							</span>
						)}
						onChange={(label) => {
							const { combinator, not } = GROUP_LOGIC.find((item) => item.label === label)!;
							onChange({ ...value, combinator, not });
						}}
					/>
				)}
			</Hint>
		</span>
	);
	const actions = (
		<>
			{groupIssues.length > 0 && (
				<Tooltip content={messages(groupIssues)}>
					<span className="axc-required" role="img" aria-label={messages(groupIssues)}>
						*
					</span>
				</Tooltip>
			)}
			{!readOnly && (
				<>
					<Button
						{...shared}
						theme="borderless"
						icon={<IconPlus aria-hidden />}
						disabled={locked || !available.length}
						onClick={() => append(ruleFor(available[0]))}
					>
						{ui.addRule}
					</Button>
					{depth < (catalog.maxLevels ?? DEFAULT_MAX_LEVELS) && (
						<Button
							{...shared}
							theme="borderless"
							icon={<IconPlus aria-hidden />}
							onClick={() => append(emptyCondition())}
						>
							{ui.addGroup}
						</Button>
					)}
				</>
			)}
			{onRemove && (
				<span className="axc-end">
					<Button
						{...shared}
						type="danger"
						theme="borderless"
						aria-label={ui.removeGroup}
						icon={<IconDelete aria-hidden />}
						onClick={onRemove}
					/>
				</span>
			)}
		</>
	);
	// An empty group is one row: its logic followed by the actions. The bracket appears with the first child.
	if (empty)
		return (
			<div className="axc-group">
				<div className="axc-group-actions axc-group-empty">
					{logicControl}
					{actions}
				</div>
			</div>
		);
	return (
		<div className="axc-group">
			<div className="axc-group-tree">
				{logicControl}
				<div className="axc-group-items">
					{value.rules.map((node, index) => {
						const childPath = [...path, 'rules', index];
						const nested = issues.filter((issue) => startsWith(issue.path, childPath));
						if ('rules' in node)
							return (
								<div className="axc-branch axc-subgroup" key={keys[index]}>
									<ConditionGroup
										catalog={catalog}
										value={node}
										onChange={(next) => patch(index, next)}
										locked={locked}
										readOnly={readOnly}
										depth={depth + 1}
										path={childPath}
										issues={nested}
										onRemove={readOnly ? undefined : () => remove(index)}
									/>
								</div>
							);
						return (
							<div className="axc-branch" key={keys[index]}>
								<RuleRow
									rule={node}
									path={childPath}
									fields={catalog.fields}
									locked={locked}
									issues={nested}
									onChange={(next) => patch(index, next)}
									remove={readOnly ? undefined : () => remove(index)}
								/>
							</div>
						);
					})}
				</div>
			</div>
			{(!readOnly || groupIssues.length > 0) && <div className="axc-group-actions">{actions}</div>}
		</div>
	);
}
/**
 * Plain condition editor. No model, network or storage access.
 * Throws `TypeError` during render when the catalog is invalid (see `ConditionField`).
 */
export const ConditionEditor = forwardRef<HTMLDivElement, ConditionEditorProps>(function ConditionEditor(
	{
		value,
		onChange,
		disabled,
		readOnly,
		allowEmpty,
		additionalIssues = [],
		fields,
		maxLevels,
		allowNot,
		className,
		style,
		...htmlProps
	},
	ref,
) {
	const catalog = { fields, maxLevels, allowNot };
	const issues = [...validateCondition(value, catalog, { allowEmpty }), ...additionalIssues];
	return (
		<div {...htmlProps} ref={ref} className={['axc-condition', className].filter(Boolean).join(' ')} style={style}>
			<ConditionGroup
				catalog={catalog}
				value={value}
				onChange={(next) => onChange?.(next)}
				locked={Boolean(disabled || readOnly)}
				readOnly={readOnly}
				depth={1}
				path={[]}
				issues={issues}
			/>
		</div>
	);
});
