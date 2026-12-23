import { DatePicker, Input, Select, TagInput } from '@douyinfe/semi-ui';
import { useState, type ComponentProps } from 'react';
import type { ConditionRule, ConditionField, ConditionOperator } from '../core/types.js';
import type { Issue } from '@axclogo/uikit/shared';
import type { IssuePath } from '../core/issues.js';
import { ui } from '../core/locales/index.js';
import { timestamp, validDate } from '../core/date-time.js';
import { Hint, selectLabel, startsWith, status } from './Hint.js';
interface RuleValueProps {
	rule: ConditionRule;
	field: ConditionField;
	operator: ConditionOperator;
	disabled?: boolean;
	/** Location of `rule.value`. */
	path: IssuePath;
	/** Issues of the whole rule. */
	issues: Issue[];
	onChange: (value: unknown) => void;
}
/** Plain decimal or exponent notation. Rejects what `Number()` would silently accept: '', ' ', '0x10', 'Infinity'. */
const NUMBER = /^[+-]?(\d+\.?\d*|\.\d+)(e[+-]?\d+)?$/i;
/**
 * Converts a control's string draft to a protocol value. Text that is not a number stays a string,
 * so validation reports it instead of the editor silently turning it into something else.
 */
function toNumber(text: string | number): number | string {
	return typeof text === 'string' && NUMBER.test(text) ? Number(text) : text;
}
/**
 * Text box for a number. It shows what the user typed while that text still means the stored value
 * (`1.`, `1.50`), and keeps text that is not a number so validation can report it.
 */
function NumberInput({
	value,
	onChange,
	...props
}: { value: unknown; onChange: (value: unknown) => void } & Omit<ComponentProps<typeof Input>, 'value' | 'onChange'>) {
	const [draft, setDraft] = useState<string | null>(null);
	const text = draft !== null && Object.is(toNumber(draft), value) ? draft : String(value ?? '');
	return (
		<Input
			{...props}
			inputMode="decimal"
			value={text}
			onChange={(next) => {
				setDraft(next);
				onChange(toNumber(next));
			}}
		/>
	);
}
/** The control for one scalar value (a whole value, or one end of a range). */
function Scalar({
	value,
	field,
	label,
	disabled,
	issues,
	onChange,
}: {
	value: unknown;
	field: ConditionField;
	label: string;
	disabled?: boolean;
	issues: Issue[];
	onChange: (value: unknown) => void;
}) {
	const type = field.dataType;
	const shared = { size: 'small', disabled, validateStatus: status(issues) } as const;
	const text = String(value ?? '');
	const control = (labelId: string) => {
		if (type === 'boolean')
			return (
				<Select
					{...shared}
					{...selectLabel(labelId)}
					value={text}
					optionList={[
						{ value: 'true', label: ui.yes },
						{ value: 'false', label: ui.no },
					]}
					onChange={(next) => onChange(next === 'true')}
				/>
			);
		if (field.options !== undefined)
			return (
				<Select
					{...shared}
					{...selectLabel(labelId)}
					filter
					placeholder={ui.choose}
					value={text || undefined}
					optionList={field.options}
					onChange={(next) => onChange(String(next))}
				/>
			);
		if (type === 'date')
			return (
				<DatePicker
					{...shared}
					aria-labelledby={labelId}
					type="date"
					format="yyyy-MM-dd"
					value={validDate(text) ? text : undefined}
					onChange={(_, next) => onChange(next ?? '')}
				/>
			);
		if (type === 'datetime')
			return (
				<DatePicker
					{...shared}
					aria-labelledby={labelId}
					type="dateTime"
					format="yyyy-MM-dd HH:mm:ss"
					value={Number.isFinite(timestamp(text)) ? new Date(text) : undefined}
					onChange={(next) => onChange(next instanceof Date ? next.toISOString() : '')}
				/>
			);
		if (type === 'number')
			return <NumberInput {...shared} aria-labelledby={labelId} value={value} onChange={onChange} />;
		return <Input {...shared} aria-labelledby={labelId} value={text} onChange={onChange} />;
	};
	return (
		<Hint label={label} issues={issues}>
			{control}
		</Hint>
	);
}
/** The control(s) for a rule's fixed value, shaped by the operator. Marks controls with their own issues. */
export function RuleValue({ rule, field, operator, disabled, path, issues, onChange }: RuleValueProps) {
	const label = ui.value(field.label);
	const valueIssues = issues.filter((issue) => startsWith(issue.path, path));
	/** Issues of the node at `at`, plus those of the whole value (e.g. range order). */
	const own = (at: IssuePath) =>
		valueIssues.filter((issue) => issue.path.length === path.length || startsWith(issue.path, at));
	switch (operator.valueShape) {
		case 'none':
			return null;
		case 'range': {
			const values = rule.value as unknown[];
			return (
				<span className="axc-range">
					{values.map((item, index) => (
						<Scalar
							key={index}
							value={item}
							field={field}
							disabled={disabled}
							label={`${label} ${index ? ui.rangeTo : ui.rangeFrom}`}
							issues={own([...path, index])}
							onChange={(value) => onChange(values.map((current, i) => (i === index ? value : current)))}
						/>
					))}
				</span>
			);
		}
		case 'list': {
			const values = (rule.value as (string | number)[]).map(String);
			const mine = own(path);
			/** Drops blank and repeated words; every other word stays verbatim. */
			const commit = (words: string[]) => {
				const items = [...new Set(words.filter((word) => word.trim()))];
				onChange(field.dataType === 'number' ? items.map(toNumber) : items);
			};
			const shared = { size: 'small', disabled, validateStatus: status(mine) } as const;
			return (
				<Hint label={label} issues={mine}>
					{(labelId) =>
						field.options !== undefined ? (
							<Select
								{...shared}
								{...selectLabel(labelId)}
								multiple
								filter
								showClear
								maxTagCount={2}
								showRestTagsPopover
								placeholder={ui.choose}
								value={values}
								optionList={field.options}
								onChange={(next) => onChange(next)}
							/>
						) : (
							<span
								className="axc-paste"
								onPaste={(event) => {
									const text = event.clipboardData.getData('text');
									if (!/[\r\n]/.test(text)) return;
									event.preventDefault();
									commit([...values, ...text.split(/\r?\n/)]);
								}}
							>
								<TagInput
									{...shared}
									aria-label={label}
									allowDuplicates={false}
									separator={null}
									placeholder={ui.tagPlaceholder}
									value={values}
									onChange={commit}
								/>
							</span>
						)
					}
				</Hint>
			);
		}
		default:
			return (
				<Scalar
					value={rule.value}
					field={field}
					disabled={disabled}
					label={label}
					issues={own(path)}
					onChange={onChange}
				/>
			);
	}
}
