import { useLayoutEffect, useReducer, useRef, useState, type CSSProperties, type Key, type ReactNode } from 'react';
import {
	Virtualizer,
	elementScroll,
	measureElement,
	observeElementOffset,
	observeElementRect,
} from '@tanstack/virtual-core';
import { Button } from '@douyinfe/semi-ui';
import { IconArrowDown } from '@douyinfe/semi-icons';
import { text } from './core/locales/index.js';
/** Distance in pixels from the bottom within which the list counts as at the bottom. */
const BOTTOM_THRESHOLD = 80;
type KeyProps<T> = [T] extends [{ id: Key }]
	? { /** Stable key of an item. Defaults to `item.id`. */ getKey?: (item: T, index: number) => Key }
	: { /** Stable key of an item. */ getKey: (item: T, index: number) => Key };
/** Props of {@link VirtualList}. */
export type VirtualListProps<T> = KeyProps<T> & {
	items: readonly T[];
	/** Renders one item. The result is measured, so heights may vary. */
	renderItem: (item: T, index: number) => ReactNode;
	/** Estimated item height in pixels before measuring. Default 48. */
	estimateSize?: number;
	/** Items rendered beyond the visible window on each side. Default 6. */
	overscan?: number;
	/** Keep the bottom in view while new content arrives, until the user scrolls up. */
	follow?: boolean;
	/** Called when the list enters or leaves the bottom zone (within 80px of the bottom). */
	onAtBottomChange?: (atBottom: boolean) => void;
	/** Text of the button that returns to the bottom after the user scrolls away. Defaults to the locale's back-to-bottom text. */
	latestLabel?: string;
	/** Remembers the scroll position per key and restores it when the key returns. */
	restoreKey?: Key;
	/** Container height. Without it the list fills its parent. */
	height?: number | string;
	className?: string;
	style?: CSSProperties;
	/** Passed to the scroll container, for example `log`. */
	role?: string;
	'aria-label'?: string;
	'aria-labelledby'?: string;
	'aria-live'?: 'off' | 'polite' | 'assertive';
};
type Saved = { offset: number; atBottom: boolean };
/**
 * Virtualized vertical list with measured item heights. Only the visible window plus `overscan` items is
 * rendered. With `follow` the list sticks to the bottom while it is within 80px of it and shows a back-to-bottom
 * button after the user scrolls away. `restoreKey` remembers one scroll position per key.
 * Each item needs a stable key from `getKey` (or `item.id`).
 */
export function VirtualList<T>(props: VirtualListProps<T>) {
	const { items, renderItem, estimateSize = 48, overscan = 6, follow, onAtBottomChange, restoreKey } = props;
	const scroll = useRef<HTMLDivElement>(null);
	const [, render] = useReducer((n: number) => n + 1, 0);
	const [atBottom, setAtBottom] = useState(true);
	const state = useRef({ atBottom: true, saved: new Map<Key, Saved>() });
	const keyOf = (item: T, index: number): Key => (props.getKey ? props.getKey(item, index) : (item as { id: Key }).id);
	const latest = useRef({ items, keyOf, onAtBottomChange, restoreKey });
	latest.current = { items, keyOf, onAtBottomChange, restoreKey };
	const [virtualizer] = useState(
		() =>
			new Virtualizer<HTMLDivElement, HTMLDivElement>({
				count: 0,
				observeElementRect,
				observeElementOffset,
				scrollToFn: elementScroll,
				measureElement,
				getScrollElement: () => scroll.current,
				estimateSize: () => estimateSize,
				onChange: () => render(),
			}),
	);
	virtualizer.setOptions({
		...virtualizer.options,
		count: items.length,
		estimateSize: () => estimateSize,
		overscan,
		getItemKey: (index) => latest.current.keyOf(latest.current.items[index], index),
		onChange: () => render(),
	});
	useLayoutEffect(() => virtualizer._didMount(), [virtualizer]);
	useLayoutEffect(() => virtualizer._willUpdate());
	/** Reads the scroll position, records it for the current key and reports a change of the bottom zone. */
	function sync(element: HTMLDivElement) {
		const next = element.scrollHeight - element.scrollTop - element.clientHeight <= BOTTOM_THRESHOLD;
		const { restoreKey: key, onAtBottomChange: notify } = latest.current;
		if (key !== undefined) state.current.saved.set(key, { offset: element.scrollTop, atBottom: next });
		if (next === state.current.atBottom) return;
		state.current.atBottom = next;
		setAtBottom(next);
		notify?.(next);
	}
	function pin(element: HTMLDivElement) {
		element.scrollTop = element.scrollHeight;
	}
	const restored = useRef<Key>();
	useLayoutEffect(() => {
		const element = scroll.current!;
		if (restoreKey === undefined || restored.current === restoreKey) return;
		restored.current = restoreKey;
		const saved = state.current.saved.get(restoreKey);
		if (saved && !(saved.atBottom && follow)) element.scrollTop = saved.offset;
		else if (follow) pin(element);
		else element.scrollTop = 0;
		state.current.atBottom = saved?.atBottom ?? !!follow;
		sync(element);
	}, [restoreKey, follow]);
	useLayoutEffect(() => {
		const element = scroll.current!;
		if (follow && state.current.atBottom) pin(element);
		sync(element);
	});
	const total = virtualizer.getTotalSize();
	return (
		<div
			className={'axc-virtual-list' + (props.className ? ' ' + props.className : '')}
			style={{ height: props.height ?? '100%', ...props.style }}
		>
			<div
				ref={scroll}
				className="axc-virtual-list-scroll"
				role={props.role}
				aria-label={props['aria-label']}
				aria-labelledby={props['aria-labelledby']}
				aria-live={props['aria-live']}
				onScroll={(event) => sync(event.currentTarget)}
			>
				<div className="axc-virtual-list-space" style={{ height: total }}>
					{virtualizer.getVirtualItems().map((row) => (
						<div
							key={row.key}
							ref={virtualizer.measureElement}
							data-index={row.index}
							className="axc-virtual-list-item"
							style={{ transform: `translateY(${row.start}px)` }}
						>
							{renderItem(items[row.index], row.index)}
						</div>
					))}
				</div>
			</div>
			{follow && !atBottom && (
				<Button
					className="axc-virtual-list-latest"
					size="small"
					theme="solid"
					type="tertiary"
					icon={<IconArrowDown />}
					onClick={() => pin(scroll.current!)}
				>
					{props.latestLabel ?? text.toBottom}
				</Button>
			)}
		</div>
	);
}
