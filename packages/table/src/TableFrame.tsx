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
	return sizing.fillHeight ? { virtualized: true, fillHeight: true } : { virtualized: true, height: sizing.height };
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
