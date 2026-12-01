import { useState } from 'react';
import {
	AxcCondition,
	validateCondition,
	emptyCondition,
	type AxcConditionValue,
	type ConditionField,
} from '@axclogo/uikit/condition';
import { Modal } from '@douyinfe/semi-ui';
import { text } from './core/locales/index.js';
import type { AnalysisConfig, DataAnalysisField } from './types.js';
export function ConditionDialog({
	fields,
	value,
	onApply,
	onClose,
}: {
	fields: ConditionField[];
	value: AnalysisConfig['condition'];
	onApply: (v: AnalysisConfig['condition']) => void;
	onClose: () => void;
}) {
	const [draft, setDraft] = useState<AxcConditionValue>(() => value?.query ?? emptyCondition());
	const invalid = validateCondition(draft, { fields, maxLevels: 6 }, { allowEmpty: true }).length > 0;
	return (
		<Modal
			visible
			title={text.filters}
			width={760}
			onCancel={onClose}
			okText={text.confirm}
			cancelText={text.cancel}
			okButtonProps={{ disabled: invalid }}
			onOk={() => {
				onApply(draft.rules.length || draft.not ? { query: draft } : null);
				onClose();
			}}
		>
			<AxcCondition value={draft} onChange={setDraft} fields={fields} allowEmpty maxLevels={6} />
		</Modal>
	);
}
/** Build the filter catalog from the analysis fields. Duplicate names, unknown data types and enums without options throw TypeError. */
export function conditionCatalog(fields: readonly DataAnalysisField[]): ConditionField[] {
	const names = new Set<string>();
	for (const f of fields) {
		if (names.has(f.name)) throw new TypeError('Duplicate field name: ' + f.name);
		names.add(f.name);
		if (!['string', 'number', 'boolean', 'enum', 'array', 'object', 'date', 'datetime'].includes(f.dataType))
			throw new TypeError('Unknown dataType for ' + f.name + ': ' + f.dataType);
		if (f.dataType === 'enum' && !f.options?.length) throw new TypeError('Enum requires options: ' + f.name);
	}
	return fields
		.filter((f) => f.conditionable)
		.map((f) => {
			if (f.conditionField) return f.conditionField;
			const base = { name: f.name, label: f.label };
			const dataType = f.dataType;
			if (dataType === 'string' || dataType === 'array' || dataType === 'enum')
				return {
					...base,
					dataType,
					values: f.options?.map((o) => {
						if (typeof o.value !== 'string')
							throw new TypeError('conditionField required for non-string options: ' + f.name);
						return { ...o, value: o.value };
					}),
				};
			return { ...base, dataType };
		});
}
