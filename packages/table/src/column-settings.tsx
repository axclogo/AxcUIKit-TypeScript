import { useId, useLayoutEffect, useRef, useState, type DragEvent, type ReactNode } from 'react';
import { Button, Checkbox, List, Select } from '@douyinfe/semi-ui';
import { IconHandle } from '@douyinfe/semi-icons';
import { text } from './core/locales/index.js';
type Column = { key: string; title?: ReactNode; fixed?: 'left' | 'right' };
type Drop = { key: string; after: boolean };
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
	const [source, setSource] = useState<string>();
	const [drop, setDrop] = useState<Drop>();
	const focus = useRef<HTMLButtonElement | null>(null);
	useLayoutEffect(() => {
		focus.current?.focus();
		focus.current = null;
	}, [columns]);
	function move(from: number, to: number, handle?: HTMLButtonElement) {
		const keys = columns.map((column) => column.key);
		if (from < 0 || to < 0 || to >= keys.length || from === to) return;
		const [key] = keys.splice(from, 1);
		keys.splice(to, 0, key);
		focus.current = handle ?? null;
		onOrder(keys);
	}
	function end() {
		setSource(undefined);
		setDrop(undefined);
	}
	function placement(event: DragEvent<HTMLElement>) {
		const rect = event.currentTarget.getBoundingClientRect();
		return event.clientY >= rect.top + rect.height / 2;
	}
	return (
		<div
			aria-label={text.columns}
			role="group"
			onDragLeave={(e) => {
				if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDrop(undefined);
			}}
		>
			<List
				size="small"
				dataSource={[...columns]}
				renderItem={({ key, title, fixed }, index) => {
					const shown = visible.includes(key);
					const name = typeof title === 'string' ? title : key;
					const label = id + '-' + index;
					return (
						<List.Item key={key}>
							<div
								className="axc-table-column-item"
								data-dragging={source === key || undefined}
								data-drop={drop?.key === key && key !== source ? (drop.after ? 'after' : 'before') : undefined}
								onDragOver={(event) => {
									if (source === undefined) return;
									event.preventDefault();
									event.dataTransfer.dropEffect = 'move';
									setDrop({ key, after: placement(event) });
								}}
								onDrop={(event) => {
									if (source === undefined) return;
									event.preventDefault();
									if (source !== key) {
										const from = columns.findIndex((c) => c.key === source);
										move(from, index + Number(placement(event)) - Number(from < index));
									}
									end();
								}}
							>
								<Button
									size="small"
									theme="borderless"
									type="tertiary"
									className="axc-table-handle"
									icon={<IconHandle />}
									aria-label={text.moveColumn + ' ' + name}
									disabled={columns.length === 1}
									draggable
									onDragStart={(event: DragEvent<HTMLButtonElement>) => {
										event.dataTransfer.effectAllowed = 'move';
										event.dataTransfer.setData('application/x-axc-table-column', key);
										event.dataTransfer.setDragImage(event.currentTarget.closest('li')!, 14, 14);
										setSource(key);
									}}
									onDragEnd={end}
									onKeyDown={(event: React.KeyboardEvent<HTMLButtonElement>) => {
										if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return;
										event.preventDefault();
										move(index, index + (event.key === 'ArrowUp' ? -1 : 1), event.currentTarget);
									}}
								/>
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
						</List.Item>
					);
				}}
			/>
		</div>
	);
}
