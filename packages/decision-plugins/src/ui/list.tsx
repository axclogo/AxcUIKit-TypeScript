import type { ReactNode } from 'react';
import { Button } from '@douyinfe/semi-ui';
import { IconDelete, IconPlus } from '@douyinfe/semi-icons';
import { Field } from './field.js';
/** A titled list of one-line rows beside its label; column captions appear once rows exist and the add action follows the rows. */
export function EditableList({
	title,
	kind,
	columns,
	rows,
	addText,
	onAdd,
	children,
}: {
	title: string;
	kind: 'outputs' | 'params';
	columns: readonly string[];
	rows: number;
	addText: string;
	onAdd: () => void;
	children: ReactNode;
}) {
	return (
		<Field label={title} tall>
			{(labelId) => (
				<div role="group" aria-labelledby={labelId} className="axc-plugin-list" data-list={kind}>
					{rows > 0 && (
						<div className="axc-plugin-item" data-head="" aria-hidden="true">
							{columns.map((column) => (
								<span key={column}>{column}</span>
							))}
						</div>
					)}
					{children}
					<Button
						size="small"
						theme="borderless"
						icon={<IconPlus />}
						aria-label={addText + ' · ' + title}
						onClick={onAdd}
					>
						{addText}
					</Button>
				</div>
			)}
		</Field>
	);
}
/** Icon-only remove action; `label` is its accessible name. */
export function RemoveButton({ label, onClick }: { label: string; onClick: () => void }) {
	return (
		<Button size="small" theme="borderless" type="danger" icon={<IconDelete />} aria-label={label} onClick={onClick} />
	);
}
