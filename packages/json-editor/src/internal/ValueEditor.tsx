import { DatePicker, Input, Select, Switch, TextArea, Typography } from '@douyinfe/semi-ui';
import { useContext, useId } from 'react';
import type { JsonFieldDefinition, JsonFieldOption, IssuePath, JsonValue } from '../core/index.js';
import { words } from '../core/locales/index.js';
import { Hint } from './Hint.js';
import { FileInputContext } from './context.js';
import { constraintIssue, equal, isValidNumber, readDraft, toDraft, validDraft, type Node } from './tree.js';
export interface Editability {
	readOnly?: boolean;
	disabled?: boolean;
}
type Primitive = boolean | number | string;
function isPrimitive(value: JsonValue | undefined): value is Primitive {
	return typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean';
}
function fieldPlaceholder(field: JsonFieldDefinition | undefined) {
	return isPrimitive(field?.default) ? String(field.default) : undefined;
}
type OptionsField = JsonFieldDefinition & { options: readonly JsonFieldOption[] };
function OptionsEditor({
	field,
	draft,
	present,
	label,
	describedBy,
	access,
	onChange,
	removable,
}: {
	field: OptionsField;
	draft: Node['draft'];
	present: boolean;
	label: string;
	describedBy?: string;
	access: Editability;
	onChange: (value: JsonValue | undefined) => void;
	removable: boolean;
}) {
	const labelId = useId();
	const selected = !present
		? []
		: draft.type === 'array' && field.multiple
			? draft.children.map((child) => readDraft(child.draft))
			: [readDraft(draft)];
	const options = [...field.options];
	for (const value of selected) {
		if (!options.some((option) => equal(option.value, value))) options.push({ value });
	}
	const choices = options.map((option, index) => ({
		label: option.label ?? (typeof option.value === 'string' ? option.value : JSON.stringify(option.value)),
		value: String(index),
	}));
	const values = selected.map((value) => String(options.findIndex((option) => equal(option.value, value))));
	const issue = present ? constraintIssue(draft, field) : undefined;
	const message = issue ? words.constraintIssues[issue.code](issue.limit) : undefined;
	const shared = {
		'aria-labelledby': labelId,
		// A filterable Semi select renders a search input that it does not label itself.
		inputProps: { 'aria-labelledby': labelId },
		'aria-describedby': describedBy,
		size: 'small',
		filter: true,
		className: 'axc-json-control',
		disabled: access.disabled || access.readOnly,
		optionList: choices,
		placeholder: fieldPlaceholder(field) ?? words.choose,
		validateStatus: issue ? 'error' : 'default',
	} as const;
	if (access.readOnly) {
		const names = values.map((id) => choices[Number(id)].label);
		return <Typography.Text type={issue ? 'danger' : undefined}>{names.join(words.separator)}</Typography.Text>;
	}
	const name = (
		<span className="axc-json-hidden" id={labelId}>
			{label}
		</span>
	);
	return (
		<Hint message={message}>
			{name}
			<Select
				{...shared}
				multiple={field.multiple || undefined}
				maxTagCount={field.multiple ? 3 : undefined}
				showClear={field.multiple || removable}
				value={field.multiple ? values : values[0]}
				onChange={(next) => {
					if (field.multiple) onChange((next as string[]).map((id) => options[Number(id)].value));
					else onChange(next === undefined || next === '' ? undefined : options[Number(next as string)].value);
				}}
				onClear={field.multiple ? undefined : () => onChange(undefined)}
			/>
		</Hint>
	);
}
export function hasOptions(
	field: JsonFieldDefinition | undefined,
	draft: Node['draft'],
	present: boolean,
): field is OptionsField {
	if (!field?.options) return false;
	if (!present) return true;
	if (field.multiple) return draft.type === 'array' && draft.children.every((child) => validDraft(child.draft));
	return validDraft(draft);
}
const valid = (text: string) => text !== '' && Number.isFinite(new Date(text).getTime());
export function ValueEditor({
	node,
	field,
	present,
	label,
	describedBy,
	access,
	onDraft,
	onRemove,
	path,
}: {
	node: Node;
	field?: JsonFieldDefinition;
	present: boolean;
	label: string;
	describedBy?: string;
	access: Editability;
	onDraft: (draft: Node['draft']) => void;
	onRemove?: () => void;
	path: IssuePath | undefined;
}) {
	const files = useContext(FileInputContext);
	const { draft } = node;
	const locked = access.disabled || access.readOnly;
	if (field?.dataType === 'file' && draft.type === 'string') {
		if (access.readOnly)
			return present ? (
				<Typography.Text>{files.getName ? files.getName(draft.text) : draft.text}</Typography.Text>
			) : null;
		// Public editor entries have already checked that the host supplied a file picker.
		return files.render!({
			disabled: access.disabled,
			label,
			describedBy,
			path,
			value: present ? draft.text : undefined,
			onChange: (text) => onDraft({ type: 'string', text }),
		});
	}
	if (field && hasOptions(field, draft, present)) {
		return (
			<OptionsEditor
				field={field}
				draft={draft}
				label={label}
				describedBy={describedBy}
				access={access}
				present={present}
				removable={onRemove !== undefined}
				onChange={(value) => (value === undefined ? onRemove!() : onDraft(toDraft(value)))}
			/>
		);
	}
	const shared = {
		'aria-label': label,
		'aria-describedby': describedBy,
		size: 'small',
	} as const;
	if (draft.type === 'boolean') {
		return (
			<Switch
				size="small"
				aria-label={label}
				aria-describedby={describedBy}
				checked={present && draft.value}
				disabled={locked}
				onChange={(value) => onDraft({ type: 'boolean', value })}
			/>
		);
	}
	if (draft.type === 'string' && (field?.format === 'date' || field?.format === 'date-time')) {
		const dateTime = field.format === 'date-time';
		return (
			<DatePicker
				{...shared}
				type={dateTime ? 'dateTime' : 'date'}
				format={dateTime ? 'yyyy-MM-dd HH:mm:ss' : 'yyyy-MM-dd'}
				disabled={locked}
				placeholder={fieldPlaceholder(field)}
				value={present && valid(draft.text) ? (dateTime ? new Date(draft.text) : draft.text) : undefined}
				onChange={(next, text) =>
					onDraft({
						type: 'string',
						text: next instanceof Date && dateTime ? next.toISOString() : typeof text === 'string' ? text : '',
					})
				}
			/>
		);
	}
	if (draft.type === 'string') {
		const Control = field?.multiline ? TextArea : Input;
		return (
			<Control
				{...shared}
				autosize={field?.multiline ? { minRows: 1 } : undefined}
				value={present ? draft.text : ''}
				placeholder={fieldPlaceholder(field)}
				readonly={access.readOnly}
				disabled={access.disabled}
				onChange={(text: string) => onDraft({ type: 'string', text })}
			/>
		);
	}
	if (draft.type === 'number') {
		const invalidNumber = present && !isValidNumber(draft.text);
		const issue = present ? constraintIssue(draft, field) : undefined;
		const invalid = invalidNumber || issue !== undefined;
		const message = invalidNumber
			? words.invalidNumber
			: issue
				? words.constraintIssues[issue.code](issue.limit)
				: undefined;
		return (
			<Hint message={message}>
				<Input
					{...shared}
					inputMode="decimal"
					aria-invalid={invalid ? true : undefined}
					value={present ? draft.text : ''}
					placeholder={fieldPlaceholder(field)}
					readonly={access.readOnly}
					disabled={access.disabled}
					validateStatus={invalid ? 'error' : 'default'}
					onChange={(text) => onDraft({ type: 'number', text })}
				/>
			</Hint>
		);
	}
	if (draft.type === 'null' && present) return <Typography.Text type="tertiary">{words.types.null}</Typography.Text>;
	return null;
}
