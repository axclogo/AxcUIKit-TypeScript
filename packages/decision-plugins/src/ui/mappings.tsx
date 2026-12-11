import { Input, Select } from '@douyinfe/semi-ui';
import type { PluginOutput } from '../types.js';
import { words as l } from '../core/locales/index.js';
import { Hint } from './field.js';
import { EditableList, RemoveButton } from './list.js';
const outputTypes = ['number', 'string', 'boolean'] as const;
const typeOptions = outputTypes.map((t) => ({ value: t, label: l.types[t] }));
/** One line per output in the JSON editor's column order: name, type, then the JSONPath that supplies the value. */
export function OutputBindings({
	outputs,
	change,
	invalid,
}: {
	outputs: PluginOutput[];
	change: (v: PluginOutput[]) => void;
	/** Indexes of outputs whose key cannot form a unique `plugin.*` field. */
	invalid: ReadonlySet<number>;
}) {
	return (
		<EditableList
			title={l.outputs}
			columns={[l.outputKey, l.type, l.path]}
			addText={l.add}
			onAdd={() => change([...outputs, { key: '', type: 'string', path: '$' }])}
		>
			{outputs.map((o, i) => {
				const edit = (p: Partial<PluginOutput>) => change(outputs.map((v, j) => (j === i ? { ...v, ...p } : v)));
				return (
					<div className="axc-plugin-row" key={i}>
						<Hint message={invalid.has(i) ? l.outputNames : undefined}>
							<Input
								size="small"
								placeholder={l.outputKey}
								aria-label={l.outputKey}
								validateStatus={invalid.has(i) ? 'error' : 'default'}
								value={o.key}
								onChange={(key) => edit({ key })}
							/>
						</Hint>
						<Hint label={l.type}>
							{(labelId) => (
								<Select
									aria-labelledby={labelId}
									size="small"
									optionList={typeOptions}
									value={o.type}
									onChange={(type) => edit({ type: type as PluginOutput['type'] })}
								/>
							)}
						</Hint>
						<Input
							size="small"
							placeholder={l.pathHint}
							aria-label={l.path}
							value={o.path}
							onChange={(path) => edit({ path })}
						/>
						<RemoveButton
							label={l.remove + ' · ' + (o.key || String(i + 1))}
							onClick={() => change(outputs.filter((_, j) => i !== j))}
						/>
					</div>
				);
			})}
		</EditableList>
	);
}
