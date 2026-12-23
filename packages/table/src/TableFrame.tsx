import { forwardRef, type ReactNode } from 'react';
import type { TableFrameProps, TableSizing } from './types.js';

const tableKeys = [
	'columns',
	'selection',
	'rowDragDrop',
	'columnSizing',
	'actions',
	'onActionError',
	'tree',
	'rows',
	'groups',
	'rowKey',
	'actionColumnFixed',
	'actionOverflow',
	'actionColumnTitle',
	'density',
	'height',
	'virtualized',
	'loading',
	'empty',
	'showHeader',
	'fillHeight',
	'rowHeight',
	'className',
	'style',
	'rowClassName',
	'rowStyle',
	'onRowClick',
	'frameProps',
	'tableProps',
	'rowColor',
	'rowColors',
	'resolveTreeDrop',
	'selectionActions',
	'selectionOrder',
	'frameRef',
];

/** The body sizing props of a composed table, kept as one `TableSizing` variant when forwarded to the body. */
export function sizingProps(sizing: TableSizing): TableSizing {
	if (!sizing.virtualized) return { height: sizing.height, fillHeight: sizing.fillHeight };
	return sizing.fillHeight
		? { virtualized: true, fillHeight: true, height: sizing.height }
		: { virtualized: true, height: sizing.height };
}
/** Props a composed table applies to its own frame and never forwards to the body it renders. */
const composedFrameKeys = new Set(['className', 'style', 'frameProps']);
/** `T` without its frame props; distributes over unions such as `TableSizing` so each variant stays intact. */
type BodyProps<T> = T extends unknown ? Omit<T, 'className' | 'style' | 'frameProps'> : never;
/**
 * The table-owned props of a composed table, for the `TableBody` it renders. Composed props (search, filters,
 * toolbar, tree expansion, ...), native attributes, `className`, `style` and `frameProps` stay on the composed
 * frame, so nothing reaches the DOM twice or as an unknown attribute.
 */
export function tableBodyProps<T extends object>(source: T): BodyProps<T> {
	const body: Record<string, unknown> = {};
	for (const key of tableKeys)
		if (Object.hasOwn(source, key) && !composedFrameKeys.has(key)) body[key] = (source as Record<string, unknown>)[key];
	return body as BodyProps<T>;
}
/** Separate native frame attributes from table-owned props without forwarding implementation details to the DOM. */
export function nativeFrameProps(source: object, extraKeys: readonly string[] = []): TableFrameProps {
	const native: Record<string, unknown> = { ...source };
	for (const key of [...tableKeys, ...extraKeys]) Reflect.deleteProperty(native, key);
	return native;
}

/** Shared outer frame for composed tables; forwards native attributes and ref without Semi class overrides. */
export const TableFrame = forwardRef(function TableFrame(
	{
		className,
		fillHeight,
		children,
		frameProps,
		...props
	}: TableFrameProps & { fillHeight?: boolean; children: ReactNode; frameProps?: TableFrameProps },
	ref: React.ForwardedRef<HTMLDivElement>,
) {
	return (
		<div
			{...props}
			{...frameProps}
			ref={ref}
			className={[className, frameProps?.className].filter(Boolean).join(' ')}
			style={
				fillHeight
					? { height: '100%', minHeight: 0, ...props.style, ...frameProps?.style }
					: { ...props.style, ...frameProps?.style }
			}
		>
			{children}
		</div>
	);
});
