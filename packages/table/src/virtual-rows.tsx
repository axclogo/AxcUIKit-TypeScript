import { useCallback, useLayoutEffect, useMemo, useReducer, useRef, type CSSProperties, type ReactNode } from 'react';

/** Height cache for Semi's public variable-size virtualized table API. */
export class RowMeasurementCache {
	private heights = new Map<string, number>();
	private keys: string[] = [];
	constructor(readonly estimate: number) {}
	/** Keeps measurements by row key, drops removed rows and returns the first changed position. */
	reconcile(keys: readonly string[]): number | undefined {
		let first: number | undefined;
		for (let index = 0; index < Math.max(this.keys.length, keys.length); index++) {
			if (this.keys[index] !== keys[index]) {
				first ??= index;
				break;
			}
		}
		this.keys = [...keys];
		const present = new Set(keys);
		for (const key of this.heights.keys()) if (!present.has(key)) this.heights.delete(key);
		return first;
	}
	size(key: string | undefined): number {
		return key === undefined ? this.estimate : (this.heights.get(key) ?? this.estimate);
	}
	/** Returns the measured index when react-window's index cache must be invalidated. */
	measure(index: number, key: string, height: number): number | undefined {
		if (!Number.isFinite(height) || height <= 0) return;
		const previous = this.heights.get(key);
		if (previous !== undefined && Math.abs(previous - height) < 0.5) return;
		this.heights.set(key, height);
		return index;
	}
}
interface VirtualListHandle {
	resetAfterIndex(index: number, shouldForceUpdate?: boolean): void;
}
interface MeasuredRowProps {
	children: ReactNode;
	style: CSSProperties;
	'data-row-key': string;
	'aria-rowindex': number;
	onMeasure: (index: number, key: string, height: number) => void;
}
/** Semi's public body.row slot. The natural height is measured instead of react-window's estimated fixed height. */
export function MeasuredRow({ children, style, onMeasure, ...props }: MeasuredRowProps) {
	const host = useRef<HTMLDivElement>(null);
	const key = props['data-row-key'];
	const index = props['aria-rowindex'] - 1;
	const measure = useCallback(() => {
		const height = host.current?.getBoundingClientRect().height ?? 0;
		onMeasure(index, key, height);
	}, [index, key, onMeasure]);
	useLayoutEffect(() => {
		const element = host.current;
		if (!element) return;
		measure();
		if (typeof ResizeObserver === 'undefined') return;
		const observer = new ResizeObserver(measure);
		observer.observe(element);
		return () => observer.disconnect();
	}, [measure]);
	return (
		<div {...props} ref={host} data-axc-measured-row={key} style={{ ...style, height: undefined }}>
			{children}
		</div>
	);
}
/** Connects real DOM row measurements to Semi Table's public `components.body.row` and `virtualized.itemSize` slots. */
export function useVirtualRows(keys: readonly string[], estimate: number, enabled: boolean) {
	const [, refresh] = useReducer((value: number) => value + 1, 0);
	const cache = useMemo(() => new RowMeasurementCache(estimate), [estimate]);
	const list = useRef<{ current: VirtualListHandle | null } | null>(null);
	const reset = useCallback((index: number) => {
		list.current?.current?.resetAfterIndex(index, false);
		refresh();
	}, []);
	const measure = useCallback(
		(index: number, key: string, height: number) => {
			const changed = cache.measure(index, key, height);
			if (changed !== undefined) reset(changed);
		},
		[cache, reset],
	);
	useLayoutEffect(() => {
		if (!enabled) return;
		const changed = cache.reconcile(keys);
		if (changed !== undefined) reset(changed);
	}, [cache, enabled, keys, reset]);
	const components = useMemo(
		() => ({
			body: {
				row: (props: Omit<MeasuredRowProps, 'onMeasure'>) => <MeasuredRow {...props} onMeasure={measure} />,
			},
		}),
		[measure],
	);
	const itemSize = useCallback((index = 0) => cache.size(keys[index]), [cache, keys]);
	const getVirtualizedListRef = useCallback((ref: { current: unknown }) => {
		list.current = ref as { current: VirtualListHandle | null };
	}, []);
	return { components, itemSize, getVirtualizedListRef };
}
