import { useRef, type HTMLAttributes, type KeyboardEvent, type PointerEvent } from 'react';
import { text } from './core/locales/index.js';

interface ResizeSize {
	size: { width: number };
}

interface ResizableHeaderCellProps extends HTMLAttributes<HTMLTableCellElement> {
	width?: number;
	minWidth?: number;
	maxWidth?: number;
	resize?: boolean;
	onResize?: (size: ResizeSize) => void;
	onResizeStart?: (size: ResizeSize) => void;
	onResizeStop?: (size: ResizeSize) => void;
	onResizeCancel?: () => void;
}

interface Drag {
	start: number;
	current: number;
	x: number;
	input: 'pointer' | 'keyboard';
}

/**
 * Semi Table header cell with UIKit-owned pointer and keyboard resizing. Unlike Semi ResizableTable it has no
 * cached column state, so externally supplied widths always reach both the header and colgroup.
 */
export function ResizableHeaderCell({
	width,
	minWidth,
	maxWidth,
	resize,
	onResize,
	onResizeStart,
	onResizeStop,
	onResizeCancel,
	children,
	...props
}: ResizableHeaderCellProps) {
	const drag = useRef<Drag>();
	const renderedWidth = (handle: HTMLElement) =>
		typeof width === 'number' ? width : handle.parentElement!.getBoundingClientRect().width;
	const cancel = (handle: HTMLElement) => {
		if (!drag.current) return;
		drag.current = undefined;
		handle.removeEventListener('pointermove', move);
		handle.removeEventListener('pointerup', up);
		handle.removeEventListener('pointercancel', pointerCancel);
		handle.removeEventListener('lostpointercapture', pointerCancel);
		onResizeCancel?.();
	};
	const start = (event: PointerEvent<HTMLSpanElement>) => {
		if (event.button !== 0) return;
		event.preventDefault();
		event.stopPropagation();
		const handle = event.currentTarget;
		const initial = renderedWidth(handle);
		drag.current = { start: initial, current: initial, x: event.clientX, input: 'pointer' };
		handle.setPointerCapture(event.pointerId);
		onResizeStart?.({ size: { width: initial } });
		handle.addEventListener('pointermove', move);
		handle.addEventListener('pointerup', up);
		handle.addEventListener('pointercancel', pointerCancel);
		handle.addEventListener('lostpointercapture', pointerCancel);
	};
	const move = (event: globalThis.PointerEvent) => {
		const current = drag.current;
		if (!current) return;
		current.current = current.start + event.clientX - current.x;
		onResize?.({ size: { width: current.current } });
	};
	const finish = (handle: HTMLElement) => {
		const current = drag.current;
		if (!current) return;
		drag.current = undefined;
		handle.removeEventListener('pointermove', move);
		handle.removeEventListener('pointerup', up);
		handle.removeEventListener('pointercancel', pointerCancel);
		handle.removeEventListener('lostpointercapture', pointerCancel);
		onResizeStop?.({ size: { width: current.current } });
	};
	const up = (event: globalThis.PointerEvent) => {
		const handle = event.currentTarget as HTMLElement;
		const current = drag.current;
		if (current) current.current = current.start + event.clientX - current.x;
		finish(handle);
	};
	const pointerCancel = (event: globalThis.PointerEvent) => cancel(event.currentTarget as HTMLElement);
	const keyDown = (event: KeyboardEvent<HTMLSpanElement>) => {
		if (!['ArrowLeft', 'ArrowRight', 'Enter', 'Escape'].includes(event.key)) return;
		event.preventDefault();
		event.stopPropagation();
		const handle = event.currentTarget;
		const current = drag.current;
		if (event.key === 'Escape') {
			cancel(handle);
			return;
		}
		if (event.key === 'Enter') {
			finish(handle);
			return;
		}
		const initial = renderedWidth(handle);
		const next = initial + (event.key === 'ArrowRight' ? 1 : -1) * (event.shiftKey ? 10 : 1);
		if (!current) onResizeStart?.({ size: { width: initial } });
		drag.current = { start: current?.start ?? initial, current: next, x: 0, input: 'keyboard' };
		onResize?.({ size: { width: next } });
	};
	return (
		<th {...props}>
			{children}
			{resize === true && (
				<span
					className="axc-table-resize-handle"
					role="separator"
					tabIndex={0}
					aria-orientation="vertical"
					aria-label={text.resizeColumn}
					aria-describedby={props['aria-labelledby']}
					aria-valuemin={minWidth ?? 1}
					aria-valuemax={maxWidth}
					aria-valuenow={width}
					onPointerDown={start}
					onKeyDown={keyDown}
					onBlur={(event) => {
						if (drag.current?.input === 'keyboard') finish(event.currentTarget);
					}}
				/>
			)}
		</th>
	);
}
