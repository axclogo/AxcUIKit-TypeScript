import type { ReactNode } from 'react';
import { Button, Tooltip, Typography } from '@douyinfe/semi-ui';
import { IconDelete, IconPlus } from '@douyinfe/semi-icons';
import { words } from '../core/locales/index.js';
import { Field } from './field.js';
/**
 * A titled table beside its label, laid out like the JSON editor's parameter tree: a header with the column
 * captions and the add action, then one line per row (`axc-plugin-row`) ending in its remove action.
 */
export function EditableList({
	title,
	columns,
	addText,
	onAdd,
	children,
}: {
	title: string;
	columns: readonly string[];
	addText: string;
	onAdd: () => void;
	children: ReactNode;
}) {
	return (
		<Field label={title} tall>
			{(labelId) => (
				<div role="group" aria-labelledby={labelId} className="axc-plugin-table">
					<div className="axc-plugin-row" data-head="">
						{columns.map((column) => (
							<span key={column} aria-hidden="true">
								<Typography.Text type="secondary" strong size="small">
									{column}
								</Typography.Text>
							</span>
						))}
						<Tooltip content={addText}>
							<Button
								size="small"
								theme="borderless"
								icon={<IconPlus aria-hidden />}
								aria-label={addText + ' · ' + title}
								onClick={onAdd}
							/>
						</Tooltip>
					</div>
					{children}
				</div>
			)}
		</Field>
	);
}
/** Icon-only remove action with a tooltip; `label` is its accessible name. */
export function RemoveButton({ label, onClick }: { label: string; onClick: () => void }) {
	return (
		<Tooltip content={words.remove}>
			<Button
				size="small"
				theme="borderless"
				type="danger"
				icon={<IconDelete aria-hidden />}
				aria-label={label}
				onClick={onClick}
			/>
		</Tooltip>
	);
}
