import { DatePicker, Input, Select, TagInput, TextArea } from '@douyinfe/semi-ui';
import { useState, type ComponentProps } from 'react';
import type { AxcRule, ConditionField, ConditionOperator } from '../core/types.js';
import type { AxcIssue, AxcPath } from '../core/issues.js';
import { ui } from '../core/locales/index.js';
import { timestamp, validDate } from '../core/date-time.js';
import { Hint, startsWith, status } from './Hint.js';
interface RuleValueProps {
	rule: AxcRule;
	field: ConditionField;
	operator: ConditionOperator;
	disabled?: boolean;
	/** Location of `rule.value`. */
	path: AxcPath;
	/** Issues of the whole rule. */
	issues: AxcIssue[];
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
const options = (field: ConditionField) => field.values!.map((option) => ({ ...option }));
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
	issues: AxcIssue[];
	onChange: (value: unknown) => void;
}) {
	const type = field.dataType;
	const shared = { size: 'small', disabled, validateStatus: status(issues) } as const;
	const text = String(value ?? '');
	let control;
	if (type === 'boolean')
		control = (
			<Select
				{...shared}
				value={text}
				optionList={[
					{ value: 'true', label: ui.yes },
					{ value: 'false', label: ui.no },
				]}
				onChange={(next) => onChange(next === 'true')}
			/>
		);
	else if (field.values !== undefined)
		control = (
			<Select
				{...shared}
				filter
				placeholder={ui.choose}
				value={text || undefined}
				optionList={options(field)}
				onChange={(next) => onChange(String(next))}
			/>
		);
	else if (type === 'object') control = <TextArea {...shared} autosize rows={1} value={text} onChange={onChange} />;
	else if (type === 'date')
		control = (
			<DatePicker
				{...shared}
				type="date"
				format="yyyy-MM-dd"
				value={validDate(text) ? text : undefined}
				onChange={(_, next) => onChange(next ?? '')}
			/>
		);
	else if (type === 'datetime')
		control = (
			<DatePicker
				{...shared}
				type="dateTime"
				format="yyyy-MM-dd HH:mm:ss"
				value={Number.isFinite(timestamp(text)) ? new Date(text) : undefined}
				onChange={(next) => onChange(next instanceof Date ? next.toISOString() : '')}
			/>
		);
	else if (type === 'number') control = <NumberInput {...shared} value={value} onChange={onChange} />;
	else control = <Input {...shared} value={text} onChange={onChange} />;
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
	const own = (at: AxcPath) =>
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
					{field.values !== undefined ? (
						<Select
							{...shared}
							multiple
							filter
							showClear
							maxTagCount={2}
							showRestTagsPopover
							placeholder={ui.choose}
							value={values}
							optionList={options(field)}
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
								allowDuplicates={false}
								separator={null}
								placeholder={ui.tagPlaceholder}
								value={values}
								onChange={commit}
							/>
						</span>
					)}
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
