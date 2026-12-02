import { useId, type ReactNode } from 'react';
import { Checkbox, Select } from '@douyinfe/semi-ui';
import { SortableList } from '@axclogo/uikit/list';
import { text } from './core/locales/index.js';
type Column = { key: string; title?: ReactNode; fixed?: 'left' | 'right' };
const pins = [
	{ value: '', label: text.unpinned },
	{ value: 'left', label: text.left },
	{ value: 'right', label: text.right },
];
export function ColumnSettings({
	columns,
	visible,
	onToggle,
	onOrder,
	onPin,
}: {
	columns: readonly Column[];
	visible: readonly string[];
	onToggle: (key: string) => void;
	onOrder: (order: string[]) => void;
	onPin: (key: string, side: 'left' | 'right' | undefined) => void;
}) {
	const id = useId();
	return (
		<SortableList
			items={columns}
			getKey={(column) => column.key}
			label={text.columns}
			handleLabel={({ key, title }) => text.moveColumn + ' ' + (typeof title === 'string' ? title : key)}
			onReorder={(keys) => onOrder(keys as string[])}
			renderItem={({ key, title, fixed }, index) => {
				const shown = visible.includes(key);
				const label = id + '-' + index;
				return (
					<div className="axc-table-column-item">
						<Checkbox
							className="axc-table-column-name"
							checked={shown}
							disabled={shown && visible.length === 1}
							onChange={() => onToggle(key)}
						>
							<span id={label}>{title ?? key}</span>
						</Checkbox>
						<Select
							size="small"
							aria-labelledby={label}
							value={fixed ?? ''}
							optionList={pins}
							onChange={(v) => onPin(key, v === 'left' || v === 'right' ? v : undefined)}
						/>
					</div>
				);
			}}
		/>
	);
}
