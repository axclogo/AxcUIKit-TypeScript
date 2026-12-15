import { useId, useState } from 'react';
import { Button, Empty, Input, Select, Typography } from '@douyinfe/semi-ui';
import { Dialog, useImeSafeEnter } from '@axclogo/uikit/feedback';
import { IconDelete, IconPlus } from '@douyinfe/semi-icons';
import { COLOR_OPERATORS } from './core/columns.js';
import { text } from './core/locales/index.js';
import type { AnalysisColorOption, AnalysisConfig, DataAnalysisField } from './types.js';
type Rule = AnalysisConfig['colorRules'][number];
type Color = Rule['color'];
const palette = ['danger', 'warning', 'success', 'primary', 'neutral'] as const;
const operatorLabels = { '=': text.equal, '!=': text.notEqual, contains: text.contains } as const;
type Operator = (typeof COLOR_OPERATORS)[number];
export const defaultColorOptions: readonly AnalysisColorOption[] = palette.map((color) => ({
	value: color,
	label: text[color],
}));
const encode = (v: string | number | boolean) => typeof v + ':' + v;
interface Draft {
	field?: string;
	operator: Operator;
	value: string;
	color: Color;
}
/**
 * Edit color rules in one row: field, operator, value, color, then add.
 * Rules are applied on confirm and discarded on cancel.
 */
export function ColorsDialog({
	fields,
	rules,
	colors,
	onChange,
	onClose,
}: {
	fields: readonly DataAnalysisField[];
	rules: readonly Rule[];
	colors?: readonly AnalysisColorOption[];
	onChange: (rules: Rule[]) => void;
	onClose: () => void;
}) {
	const colorOptions = [...defaultColorOptions, ...(colors ?? [])];
	const [list, setList] = useState<readonly Rule[]>(rules);
	const [draft, setDraft] = useState<Draft>({ operator: '=', value: '', color: 'danger' });
	const field = fields.find((f) => f.name === draft.field);
	const choices =
		field?.dataType === 'boolean'
			? [
					{ value: 'true', label: text.yes },
					{ value: 'false', label: text.no },
				]
			: field?.options?.length
				? field.options.map((o) => ({ value: encode(o.value), label: o.label }))
				: undefined;
	const operators = COLOR_OPERATORS.filter((o) => o !== 'contains' || (!choices && field?.dataType !== 'number'));
	const ready =
		field !== undefined && draft.value !== '' && (field.dataType !== 'number' || Number.isFinite(Number(draft.value)));
	function add() {
		if (!field) return;
		const chosen = field.options?.find((o) => encode(o.value) === draft.value);
		const value: string | number | boolean = chosen
			? chosen.value
			: field.dataType === 'boolean'
				? draft.value === 'true'
				: field.dataType === 'number'
					? Number(draft.value)
					: draft.value;
		const shown = chosen?.label ?? (typeof value === 'boolean' ? (value ? text.yes : text.no) : String(value));
		setList([
			...list,
			{
				id: crypto.getRandomValues(new Uint32Array(4)).join('-'),
				name: [
					field.label,
					operatorLabels[draft.operator],
					shown,
					colorOptions.find((c) => c.value === draft.color)?.label ?? draft.color,
				].join(' '),
				condition: {
					combinator: 'and',
					not: false,
					rules: [{ field: field.name, operator: draft.operator, value }],
				},
				color: draft.color,
			},
		]);
		setDraft({ ...draft, value: '' });
	}
	const valueKeys = useImeSafeEnter<HTMLInputElement>(() => ready && add());
	const id = useId();
	return (
		<Dialog open title={text.colorRuleTitle} width="large" onClose={onClose} onOk={() => onChange([...list])}>
			<div className="axc-table-color-editor">
				<div className="axc-table-color-form">
					{/* Semi Select ignores aria-label, so its controls name themselves after these hidden labels. */}
					<span id={id + '-field'} hidden>
						{text.field}
					</span>
					<span id={id + '-operator'} hidden>
						{text.operator}
					</span>
					<span id={id + '-value'} hidden>
						{text.value}
					</span>
					<span id={id + '-color'} hidden>
						{text.color}
					</span>
					<Select
						filter
						className="axc-table-color-field"
						aria-labelledby={id + '-field'}
						inputProps={{ 'aria-labelledby': id + '-field' }}
						placeholder={text.field}
						optionList={fields.map((f) => ({ value: f.name, label: f.label }))}
						value={draft.field}
						onChange={(v) => setDraft({ ...draft, field: String(v), operator: '=', value: '' })}
					/>
					<Select
						filter
						className="axc-table-color-operator"
						aria-labelledby={id + '-operator'}
						inputProps={{ 'aria-labelledby': id + '-operator' }}
						optionList={operators.map((o) => ({ value: o, label: operatorLabels[o] }))}
						value={draft.operator}
						onChange={(v) => setDraft({ ...draft, operator: v as Operator })}
					/>
					{choices ? (
						<Select
							filter
							className="axc-table-color-value"
							aria-labelledby={id + '-value'}
							inputProps={{ 'aria-labelledby': id + '-value' }}
							placeholder={text.pleaseSelect}
							optionList={choices}
							value={draft.value === '' ? undefined : draft.value}
							onChange={(v) => setDraft({ ...draft, value: String(v) })}
						/>
					) : (
						<Input
							className="axc-table-color-value"
							aria-label={text.value}
							disabled={!field}
							placeholder={field ? text.pleaseInput : text.selectField}
							value={draft.value}
							onChange={(value) => setDraft({ ...draft, value })}
							{...valueKeys}
						/>
					)}
					<Select
						filter
						className="axc-table-color-choice"
						aria-labelledby={id + '-color'}
						inputProps={{ 'aria-labelledby': id + '-color' }}
						optionList={colorOptions}
						value={draft.color}
						onChange={(v) => setDraft({ ...draft, color: v as Color })}
					/>
					<Button theme="solid" type="primary" icon={<IconPlus aria-hidden />} disabled={!ready} onClick={add}>
						{text.add}
					</Button>
				</div>
				{list.length === 0 ? (
					<Empty description={text.noRules} />
				) : (
					<ul className="axc-table-color-rules" aria-label={text.rules}>
						{list.map((rule) => {
							const option = colorOptions.find((color) => color.value === rule.color);
							const custom =
								option?.color ??
								(!defaultColorOptions.some((color) => color.value === rule.color) ? rule.color : undefined);
							return (
								<li key={rule.id}>
									<span
										className="axc-table-swatch"
										data-color={rule.color}
										style={custom ? { background: custom } : undefined}
									/>
									<Typography.Text className="axc-table-color-name">{rule.name}</Typography.Text>
									<Button
										size="small"
										type="tertiary"
										icon={<IconDelete aria-hidden />}
										aria-label={text.remove + ' ' + rule.name}
										onClick={() => setList(list.filter((r) => r.id !== rule.id))}
									/>
								</li>
							);
						})}
					</ul>
				)}
			</div>
		</Dialog>
	);
}
