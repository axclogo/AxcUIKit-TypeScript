import {
	useId,
	useLayoutEffect,
	useRef,
	useState,
	type DragEvent,
	type Key,
	type KeyboardEvent,
	type ReactNode,
} from 'react';
import { Button, List } from '@douyinfe/semi-ui';
import { IconHandle } from '@douyinfe/semi-icons';
import { text } from './core/locales/index.js';
type Drop = { key: Key; after: boolean };
type KeyProps<T> = [T] extends [{ id: Key }]
	? { /** Stable key of an item. Defaults to `item.id`. */ getKey?: (item: T) => Key }
	: { /** Stable key of an item. */ getKey: (item: T) => Key };
/** Props of {@link SortableList}. */
export type SortableListProps<T> = KeyProps<T> & {
	items: readonly T[];
	/** Renders the content beside the drag handle. */
	renderItem: (item: T, index: number) => ReactNode;
	/** Accessible name of the list. */
	label: string;
	/** Accessible name of an item's handle, for example a move label with the item name. Default is the Chinese word for move followed by the key. */
	handleLabel?: (item: T, index: number) => string;
	/** Called with the old and new index after a drag or ArrowUp/ArrowDown on a handle. */
	onMove?: (from: number, to: number) => void;
	/** Called with the item keys in their new order after a move. */
	onReorder?: (keys: Key[]) => void;
	/** Return false to hide an item's handle and reject it as a drag source or drop target. */
	canReorder?: (item: T, index: number) => boolean;
	className?: string;
};
/**
 * Vertical list on Semi `List` whose items move by dragging their handle or by pressing ArrowUp/ArrowDown
 * on it. Keyboard moves keep focus on the moved item's handle. Moves past either end are ignored.
 * The host owns the order: apply `onMove` or `onReorder` and pass the new `items`.
 */
export function SortableList<T>(props: SortableListProps<T>) {
	const { items, renderItem, label, handleLabel, onMove, onReorder } = props;
	const id = useId();
	const keyOf = (item: T): Key => (props.getKey ? props.getKey(item) : (item as { id: Key }).id);
	const allowed = (item: T, index: number) => (props.canReorder ? props.canReorder(item, index) : true);
	const [source, setSource] = useState<Key>();
	const [drop, setDrop] = useState<Drop>();
	const root = useRef<HTMLDivElement>(null);
	const focus = useRef<Key>();
	useLayoutEffect(() => {
		if (focus.current === undefined) return;
		root.current?.querySelector<HTMLElement>(`[data-handle="${id}-${String(focus.current)}"]`)?.focus();
		focus.current = undefined;
	}, [items, id]);
	function move(from: number, to: number, focusKey?: Key) {
		if (to < 0 || to >= items.length || from === to || !allowed(items[from], from) || !allowed(items[to], to)) return;
		focus.current = focusKey;
		onMove?.(from, to);
		if (onReorder) {
			const keys = items.map(keyOf);
			const [key] = keys.splice(from, 1);
			keys.splice(to, 0, key);
			onReorder(keys);
		}
	}
	function end() {
		setSource(undefined);
		setDrop(undefined);
	}
	function after(event: DragEvent<HTMLElement>) {
		const rect = event.currentTarget.getBoundingClientRect();
		return event.clientY >= rect.top + rect.height / 2;
	}
	return (
		<div
			ref={root}
			className={'axc-sortable-list' + (props.className ? ' ' + props.className : '')}
			aria-label={label}
			role="group"
			onDragLeave={(e) => {
				if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDrop(undefined);
			}}
		>
			<List
				size="small"
				dataSource={[...items]}
				renderItem={(item, index) => {
					const key = keyOf(item);
					return (
						<List.Item key={key}>
							<div
								className="axc-sortable-item"
								data-dragging={source === key || undefined}
								data-drop={drop?.key === key && key !== source ? (drop.after ? 'after' : 'before') : undefined}
								onDragOver={(event) => {
									if (source === undefined || !allowed(item, index)) return;
									event.preventDefault();
									event.dataTransfer.dropEffect = 'move';
									setDrop({ key, after: after(event) });
								}}
								onDrop={(event) => {
									if (source === undefined) return;
									event.preventDefault();
									if (source !== key) {
										const from = items.findIndex((candidate) => keyOf(candidate) === source);
										move(from, index + Number(after(event)) - Number(from < index));
									}
									end();
								}}
							>
								{allowed(item, index) && (
									<Button
										size="small"
										theme="borderless"
										type="tertiary"
										className="axc-sortable-handle"
										data-handle={`${id}-${String(key)}`}
										icon={<IconHandle />}
										aria-label={handleLabel ? handleLabel(item, index) : text.moveItem + ' ' + String(key)}
										disabled={items.length === 1}
										draggable
										onDragStart={(event: DragEvent<HTMLButtonElement>) => {
											event.dataTransfer.effectAllowed = 'move';
											event.dataTransfer.setData('application/x-axc-sortable', String(key));
											event.dataTransfer.setDragImage(event.currentTarget.closest('li')!, 14, 14);
											setSource(key);
										}}
										onDragEnd={end}
										onKeyDown={(event: KeyboardEvent<HTMLButtonElement>) => {
											if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return;
											event.preventDefault();
											move(index, index + (event.key === 'ArrowUp' ? -1 : 1), key);
										}}
									/>
								)}
								<div className="axc-sortable-content">{renderItem(item, index)}</div>
							</div>
						</List.Item>
					);
				}}
			/>
		</div>
	);
}
