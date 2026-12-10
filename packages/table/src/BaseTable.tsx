import { Button, Table, Tooltip, Typography } from '@douyinfe/semi-ui';
import { IconHandle, IconTreeTriangleDown, IconTreeTriangleRight } from '@douyinfe/semi-icons';
import {
	useLayoutEffect,
	useMemo,
	useRef,
	useState,
	type ComponentProps,
	type CSSProperties,
	type PointerEvent,
	type ReactNode,
} from 'react';
import { indexRows, togglePageSelection, toggleRangeSelection } from './core/selection.js';
import { cellValue, clampWidth, columnWidths, positive } from './core/columns.js';
import { text } from './core/locales/index.js';
import type { RowKey, TableKey } from './core/index.js';
import type {
	TableAction,
	TableBatchContext,
	TableSelection,
	BaseTableProps,
	DropPosition,
	TableColumn,
	TableDensity,
	TableDrop,
} from './types.js';
import { ActionButtons, BatchBar, actionsWidth, checkActions } from './actions.js';
import { useVirtualRows } from './virtual-rows.js';
type SemiColumn = NonNullable<ComponentProps<typeof Table>['columns']>[number];
const dropPositions: DropPosition[] = ['before', 'inside', 'after'];
/** Semi Table's own sizes: `small` is its tightest, `default` its loosest. */
const densitySize = { compact: 'small', normal: 'middle', spacious: 'default' } as const;
const densityRow = { compact: 30, normal: 45, spacious: 53 } as const;
const tints = {
	red: 'danger',
	orange: 'warning',
	green: 'success',
	blue: 'primary',
	grey: 'tertiary',
} as const;
type RowTint = keyof typeof tints | (string & {});
const defaultSelectionWidth = 40;
/** Semi needs string row keys. The key type is part of the id so `1` and `'1'` stay different rows. */
function keyId(key: TableKey) {
	return typeof key + ':' + key;
}
function readKey<Row>(row: Row, rowKey: RowKey<Row>): TableKey {
	return typeof rowKey === 'function' ? rowKey(row) : (row[rowKey] as TableKey);
}
export function useSelection<Row, Item = Row>(
	selection: TableSelection<Row, Item> | undefined,
	index: ReadonlyMap<TableKey, Row>,
) {
	const [local, setLocal] = useState<readonly TableKey[]>(selection?.defaultSelectedRowKeys ?? []);
	if (selection?.selectedRowKeys !== undefined && selection.defaultSelectedRowKeys !== undefined)
		throw new TypeError('selection cannot combine selectedRowKeys and defaultSelectedRowKeys');
	const keys = [...new Set(selection?.selectedRowKeys ?? local)];
	const records = (values: readonly TableKey[]) => values.filter((k) => index.has(k)).map((k) => index.get(k)!);
	const change = (next: TableKey[]) => {
		if (selection?.selectedRowKeys === undefined) setLocal(next);
		selection?.onChange?.(next, records(next));
	};
	return {
		keys,
		change,
		context: {
			selectedRowKeys: keys,
			selectedRows: records(keys),
			selectedCount: keys.length,
			clearSelection: () => change([]),
		},
	};
}
function capture(
	e: PointerEvent<HTMLElement>,
	move: (event: globalThis.PointerEvent) => void,
	end: (event: globalThis.PointerEvent) => void,
	cancel: () => void,
) {
	const el = e.currentTarget;
	el.setPointerCapture(e.pointerId);
	const cleanup = () => {
		el.removeEventListener('pointermove', move);
		el.removeEventListener('pointerup', finish);
		el.removeEventListener('lostpointercapture', lost);
	};
	const finish = (event: globalThis.PointerEvent) => {
		cleanup();
		end(event);
	};
	const lost = () => {
		cleanup();
		cancel();
	};
	el.addEventListener('pointermove', move);
	el.addEventListener('pointerup', finish);
	el.addEventListener('lostpointercapture', lost);
}
/** Options only the composed tables pass to the shared engine. */
export interface TableBodyExtras<Row> {
	rowColor?: (row: Row) => RowTint | undefined;
	/** CSS colors for host-defined row color names. Built-in colors use Semi tokens. */
	rowColors?: Readonly<Record<string, string>>;
	resolveTreeDrop?: boolean;
	selectionActions?: readonly TableAction<TableBatchContext<Row>>[];
	/** Visible rows in display order for range selection; defaults to every model row. */
	selectionOrder?: readonly Row[];
	/** Tree rows nest under `childrenName`; `flat` lists every node in preorder. */
	tree?: {
		flat: readonly Row[];
		childrenName: string;
		expanded: readonly TableKey[];
		expandColumnKey: string;
		depth: (row: Row) => number;
		indentSize?: number;
		expandOnRowClick?: boolean;
		onToggle: (row: Row, expanded: boolean) => void;
	};
}
/** Render a keyed table on Semi Table. Invalid keys, widths, state modes or action configuration throw TypeError. */
export function BaseTable<Row extends object>(props: BaseTableProps<Row>) {
	return <TableBody {...props} />;
}
export function TableBody<Row extends object>(props: BaseTableProps<Row> & TableBodyExtras<Row>) {
	const {
		columns,
		selection: declaredSelection,
		rowDragDrop: declaredDrag,
		columnSizing,
		actions,
		onActionError,
		tree,
	} = props;
	const selection = declaredSelection?.enabled === false ? undefined : declaredSelection;
	const drag = declaredDrag?.enabled === false ? undefined : declaredDrag;
	const density: TableDensity = props.density ?? 'compact';
	if (!Object.hasOwn(densitySize, density)) throw new TypeError('Unknown density: ' + density);
	positive('selection.columnWidth', selection?.columnWidth);
	positive('rowHeight', props.rowHeight);
	if (drag?.allowedPositions?.some((p) => !dropPositions.includes(p)))
		throw new TypeError('Invalid rowDragDrop.allowedPositions');
	if (actions?.length && !onActionError) throw new TypeError('actions require onActionError');
	if (props.selectionActions?.length && !onActionError) throw new TypeError('batchActions require onActionError');
	if (props.virtualized && !props.fillHeight && typeof props.height !== 'number')
		throw new TypeError('virtualized requires a numeric height or fillHeight');
	checkActions(actions);
	checkActions(props.selectionActions);
	if ((props.rows === undefined) === (props.groups === undefined))
		throw new TypeError('Table requires exactly one of rows or groups');
	if (props.groups && props.virtualized) throw new TypeError('groups cannot be combined with virtualized');
	const grouped = props.groups !== undefined;
	const all = tree?.flat ?? (grouped ? props.groups!.flatMap((group) => group.rows) : props.rows!);
	const model = useMemo(() => {
		const index = indexRows(all, props.rowKey);
		const items = Array.from(index, ([rowKey, row], rowIndex) => ({ row, rowKey, rowIndex }));
		return { index, items, positions: new Map(items.map((i) => [keyId(i.rowKey), i])) };
	}, [all, props.rowKey]);
	const groups = useMemo(() => {
		const byKey = new Map<string, NonNullable<BaseTableProps<Row>['groups']>[number]>();
		const byRow = new Map<Row, NonNullable<BaseTableProps<Row>['groups']>[number]>();
		for (const group of props.groups ?? []) {
			if (typeof group.key !== 'string' && typeof group.key !== 'number')
				throw new TypeError('Table group key must be a string or number');
			const id = keyId(group.key);
			if (byKey.has(id)) throw new TypeError('Duplicate table group key: ' + group.key);
			byKey.set(id, group);
			for (const row of group.rows) byRow.set(row, group);
		}
		return { byKey, byRow };
	}, [props.groups]);
	const state = useSelection(selection, model.index);
	const selectionAnchor = useRef<TableKey>();
	const selectionShift = useRef(false);
	const selectionOrder = props.selectionOrder ?? model.items.map((item) => item.row);
	const root = useRef<HTMLDivElement>(null);
	const [filledHeight, setFilledHeight] = useState(1);
	useLayoutEffect(() => {
		if (!props.fillHeight || !root.current) return;
		const element = root.current;
		const measure = () => {
			const header = element.querySelector('thead')?.getBoundingClientRect().height ?? 0;
			setFilledHeight(Math.max(1, element.getBoundingClientRect().height - header));
		};
		measure();
		if (typeof ResizeObserver === 'undefined') return;
		const observer = new ResizeObserver(measure);
		observer.observe(element);
		const header = element.querySelector('thead');
		if (header) observer.observe(header);
		return () => observer.disconnect();
	}, [props.fillHeight, density, props.showHeader]);
	const rowKeys = useMemo(() => model.items.map((item) => keyId(item.rowKey)), [model]);
	const virtualRows = useVirtualRows(rowKeys, props.rowHeight ?? densityRow[density], !!props.virtualized);
	const canSelectKey = (key: TableKey) => {
		const item = model.positions.get(keyId(key));
		return !!item && (!selection?.canSelect || selection.canSelect(item.row, item.rowIndex));
	};
	const selectable = selectionOrder.map((row) => readKey(row, props.rowKey)).filter(canSelectKey);
	const select = (record: Row, checked: boolean) => {
		const item = locate(record);
		const shift = !!selection?.rangeSelection && selectionShift.current && selectionAnchor.current !== undefined;
		selectionShift.current = false;
		const range = selectionOrder.map((row) => readKey(row, props.rowKey)).filter(canSelectKey);
		const next =
			shift && selectionAnchor.current !== undefined
				? toggleRangeSelection(state.keys, range, selectionAnchor.current, item.rowKey, checked)
				: togglePageSelection(state.keys, [item.rowKey], checked);
		if (!shift) selectionAnchor.current = item.rowKey;
		state.change(next);
	};
	const [localWidths, setWidths] = useState<Record<string, number>>({});
	const selectionWidth = selection?.columnWidth ?? defaultSelectionWidth;
	const widths = columnWidths(columns, columnSizing?.widths ?? localWidths);
	// Semi Table briefly renders the previous dataSource after `rows` change, so a row may be missing from the new model.
	const locate = (row: Row) => {
		const key = readKey(row, props.rowKey);
		return model.positions.get(keyId(key)) ?? { row, rowKey: key, rowIndex: -1 };
	};
	const [hover, setHover] = useState<{ id: string; position: DropPosition }>();
	const startDrag = (e: PointerEvent<HTMLElement>, source: (typeof model.items)[number]) => {
		e.preventDefault();
		const find = (event: globalThis.PointerEvent): TableDrop<Row> | undefined => {
			const tr = document.elementFromPoint(event.clientX, event.clientY)?.closest<HTMLElement>('[data-axc-row]');
			if (!tr || !root.current?.contains(tr)) return;
			const target = model.items[Number(tr.dataset.axcRow)];
			if (target.rowKey === source.rowKey) return;
			const rect = tr.getBoundingClientRect(),
				fraction = (event.clientY - rect.top) / rect.height;
			const preferred: DropPosition[] =
				fraction < 1 / 3
					? ['before', 'inside', 'after']
					: fraction > 2 / 3
						? ['after', 'inside', 'before']
						: ['inside', fraction < 0.5 ? 'before' : 'after', fraction < 0.5 ? 'after' : 'before'];
			for (const position of preferred) {
				const drop = { drag: source, target, position };
				if (!(drag!.allowedPositions ?? ['before', 'after']).includes(position)) continue;
				if (!drag!.canDrop || drag!.canDrop(drop)) return drop;
				if (drag!.resolveDropPosition) {
					const resolved = drag!.resolveDropPosition(drop, preferred);
					if (resolved !== undefined && resolved !== position && preferred.includes(resolved)) {
						const alternative = { ...drop, position: resolved };
						if (
							(drag!.allowedPositions ?? ['before', 'after']).includes(resolved) &&
							(!drag!.canDrop || drag!.canDrop(alternative))
						)
							return alternative;
					}
				}
				if (!props.resolveTreeDrop) return;
			}
		};
		capture(
			e,
			(p) => {
				const next = find(p);
				setHover(next && { id: keyId(next.target.rowKey), position: next.position });
			},
			(p) => {
				setHover(undefined);
				const next = find(p);
				if (next) {
					void Promise.resolve()
						.then(() => drag!.onDrop(next))
						.catch((error) => {
							if (onActionError) onActionError(error);
							else throw error;
						});
				}
			},
			() => setHover(undefined),
		);
	};
	const fixedAction = props.actionColumnFixed ?? 'right';
	const left = columns.filter((c) => c.fixed === 'left'),
		right = columns.filter((c) => c.fixed === 'right');
	const ordered = [...left, ...columns.filter((c) => !c.fixed), ...right];
	const handle = (item: (typeof model.items)[number]): ReactNode => (
		<Button
			size="small"
			theme="borderless"
			type="tertiary"
			className="axc-table-handle"
			icon={<IconHandle />}
			aria-label={text.moveRow + ' ' + item.rowKey}
			disabled={!!drag?.canDrag && !drag.canDrag(item)}
			onPointerDown={(e: PointerEvent<HTMLElement>) => startDrag(e, item)}
		/>
	);
	const cellProps = (record?: Row) => {
		const item = locate(record!);
		const color = props.rowColor?.(record!);
		const drop = hover?.id === keyId(item.rowKey) ? hover.position : undefined;
		const style: CSSProperties = {};
		// The tint is translucent, so it is layered over the table background to keep fixed cells opaque.
		if (color) {
			const tint = Object.hasOwn(tints, color)
				? 'var(--semi-color-' + tints[color as keyof typeof tints] + '-light-default)'
				: props.rowColors?.[color];
			if (!tint) throw new TypeError('Unknown row color: ' + color);
			style.background = 'linear-gradient(' + tint + ', ' + tint + '), var(--semi-color-bg-1)';
		}
		if (drop) {
			const edge = 'var(--semi-color-primary)';
			style.boxShadow =
				drop === 'before'
					? 'inset 0 2px ' + edge
					: drop === 'after'
						? 'inset 0 -2px ' + edge
						: 'inset 0 0 0 1px ' + edge;
		}
		return { 'data-axc-cell': '', 'data-color': color, style };
	};
	const headerCell = (className?: string) => ({
		className: ['axc-table-header-cell', className].filter(Boolean).join(' '),
	});
	const headerTitle = (title: ReactNode) => (
		<span
			className="axc-table-header-title"
			title={typeof title === 'string' || typeof title === 'number' ? String(title) : undefined}
		>
			{title}
		</span>
	);
	const dataColumns = ordered.map((c: TableColumn<Row>, position): SemiColumn => {
		return {
			key: c.key,
			title: headerTitle(c.title ?? c.key),
			width: widths[c.key],
			fixed: c.fixed,
			align: c.align,
			resize: c.resizable !== false,
			render: (_value: unknown, record: Row) => {
				const item = locate(record);
				const value = cellValue(record, c.dataIndex ?? c.key);
				const context = { value, row: record, rowIndex: item.rowIndex, column: c };
				const shown = c.render ? c.render(context) : value == null ? '' : String(value);
				const formatted = c.wrap ? (
					<span className="axc-table-wrap">{shown}</span>
				) : c.ellipsis ? (
					<Typography.Text ellipsis={{ showTooltip: true }} className="axc-table-ellipsis">
						{shown}
					</Typography.Text>
				) : (
					shown
				);
				const tooltip = c.tooltip === true ? shown : typeof c.tooltip === 'function' ? c.tooltip(context) : undefined;
				const cell =
					tooltip === undefined || tooltip === null ? (
						formatted
					) : (
						<Tooltip content={tooltip}>
							<span className="axc-table-tooltip">{formatted}</span>
						</Tooltip>
					);
				const children =
					tree && c.key === tree.expandColumnKey ? (record as Record<string, unknown>)[tree.childrenName] : undefined;
				const expanded = tree?.expanded.includes(item.rowKey) ?? false;
				const content =
					tree && c.key === tree.expandColumnKey ? (
						<span
							className="axc-table-tree-cell"
							style={{ paddingInlineStart: tree.depth(record) * (tree.indentSize ?? 16) }}
						>
							{Array.isArray(children) && children.length > 0 ? (
								<Button
									size="small"
									theme="borderless"
									type="tertiary"
									className="axc-table-tree-toggle"
									icon={expanded ? <IconTreeTriangleDown /> : <IconTreeTriangleRight />}
									aria-label={(expanded ? text.collapseRow : text.expandRow) + ' ' + item.rowKey}
									data-axc-tree-toggle=""
									onClick={(event) => {
										event.stopPropagation();
										tree.onToggle(record, !expanded);
									}}
								/>
							) : (
								<span className="axc-table-tree-spacer" />
							)}
							{cell}
						</span>
					) : (
						cell
					);
				return (
					<div className="axc-table-cell">
						{drag && position === 0 ? (
							<span className="axc-table-lead">
								{handle(item)}
								{content}
							</span>
						) : (
							content
						)}
					</div>
				);
			},
			onHeaderCell: () => headerCell(c.headerClassName),
			onCell: (record) => {
				const item = locate(record!);
				return {
					...cellProps(record),
					className: typeof c.className === 'function' ? c.className(record!, item.rowIndex) : c.className,
				};
			},
		};
	});
	const actionWidth = actions?.length
		? actionsWidth(
				actions,
				model.items.map((i) => i.row),
				props.actionOverflow,
			)
		: 0;
	const actionColumn: SemiColumn[] = actions?.length
		? [
				{
					key: '__actions',
					title: headerTitle(props.actionColumnTitle ?? text.actions),
					width: actionWidth,
					fixed: fixedAction || undefined,
					resize: false,
					onHeaderCell: () => headerCell(),
					render: (_value: unknown, record: Row) => (
						// Clicks, including those bubbling from confirmation popups, must not toggle the row's tree expansion.
						<div className="axc-table-cell" onClick={(e) => e.stopPropagation()}>
							<ActionButtons actions={actions} item={record} onError={onActionError} overflow={props.actionOverflow} />
						</div>
					),
					onCell: cellProps,
				},
			]
		: [];
	const semiColumns = fixedAction === 'left' ? [...actionColumn, ...dataColumns] : [...dataColumns, ...actionColumn];
	const pinned = fixedAction !== false && actions?.length ? true : ordered.some((c) => c.fixed);
	const totalWidth =
		(selection ? selectionWidth : 0) + actionWidth + ordered.reduce((total, c) => total + widths[c.key], 0);
	const resize = (column: SemiColumn) => {
		const key = String(column.key);
		const declared = columns.find((c) => c.key === key);
		return declared && typeof column.width === 'number' ? { width: clampWidth(declared, column.width) } : {};
	};
	const done = (column: SemiColumn) => {
		const next = resize(column);
		const key = String(column.key);
		if (typeof next.width === 'number') {
			const all = { ...widths, [key]: next.width };
			if (!columnSizing?.widths) setWidths(all);
			columnSizing?.onResizeEnd?.(key, next.width, all);
		}
		return next;
	};
	const records = useMemo(() => [...(grouped ? all : props.rows!)], [all, grouped, props.rows]);
	const table = (
		<div
			ref={root}
			className={['axc-table', props.fillHeight && 'axc-table-fill', props.className].filter(Boolean).join(' ')}
			data-density={density}
			style={
				props.fillHeight
					? { height: '100%', minHeight: 0, display: 'flex', flexDirection: 'column', ...props.style }
					: props.style
			}
		>
			<Table
				style={props.fillHeight ? { flex: '1 1 0', minHeight: 0 } : undefined}
				size={densitySize[density]}
				bordered
				onHeaderRow={() => ({ className: 'axc-table-header-row' })}
				columns={semiColumns}
				dataSource={records}
				groupBy={grouped ? (row?: Row) => (row === undefined ? '' : (groups.byRow.get(row)?.key ?? '')) : undefined}
				defaultExpandAllGroupRows={grouped || undefined}
				renderGroupSection={
					grouped
						? (key) => <span className="axc-table-group-title">{groups.byKey.get(keyId(key as TableKey))?.title}</span>
						: undefined
				}
				onGroupedRow={
					grouped
						? (record) => {
								const key = (record as Row & { groupKey?: TableKey }).groupKey;
								return { className: key === undefined ? undefined : groups.byKey.get(keyId(key))?.className };
							}
						: undefined
				}
				rowKey={(row) => keyId(readKey(row as Row, props.rowKey))}
				loading={props.loading}
				empty={props.empty ?? props.emptyDescription}
				showHeader={props.showHeader}
				pagination={false}
				childrenRecordName={tree?.childrenName}
				expandedRowKeys={tree?.expanded.map(keyId)}
				hideExpandedColumn={tree ? true : undefined}
				expandIcon={tree ? false : undefined}
				indentSize={tree ? 0 : undefined}
				expandRowByClick={tree ? false : undefined}
				onExpand={(expanded, record) => {
					if (tree && expanded !== undefined && record) tree.onToggle(record as Row, expanded);
				}}
				resizable={
					(columns.some((c) => c.resizable !== false)
						? { onResize: resize, onResizeStop: done }
						: false) as ComponentProps<typeof Table>['resizable']
				}
				components={props.virtualized ? virtualRows.components : undefined}
				getVirtualizedListRef={props.virtualized ? virtualRows.getVirtualizedListRef : undefined}
				virtualized={props.virtualized ? { itemSize: virtualRows.itemSize } : undefined}
				scroll={{
					x: pinned ? totalWidth : undefined,
					y: props.height ?? (props.fillHeight ? filledHeight : undefined),
				}}
				rowSelection={
					selection
						? {
								width: selectionWidth,
								fixed: fixedAction === 'left' || left.length > 0,
								onCell: cellProps,
								renderCell: ({ originNode, inHeader }) =>
									inHeader ? (
										<span className="axc-table-selection-control">{originNode}</span>
									) : (
										<div
											className="axc-table-cell axc-table-selection-cell"
											onClickCapture={(event) => {
												selectionShift.current = event.shiftKey;
											}}
										>
											{originNode}
										</div>
									),
								selectedRowKeys: state.keys.map(keyId),
								getCheckboxProps: (record) => {
									const item = locate(record as Row);
									return {
										'aria-label': text.selectRow + ' ' + item.rowKey,
										disabled: !!selection.canSelect && !selection.canSelect(item.row, item.rowIndex),
									};
								},
								onSelect: (record, checked) => select(record as Row, !!checked),
								onSelectAll: (checked) => {
									selectionAnchor.current = undefined;
									state.change(togglePageSelection(state.keys, selectable, !!checked));
								},
							}
						: undefined
				}
				onRow={(record) => {
					const row = record as Row;
					const item = locate(row);
					const context = { row, rowIndex: item.rowIndex, selected: state.keys.includes(item.rowKey) };
					return {
						'data-axc-row': item.rowIndex,
						className: props.rowClassName?.(context),
						style: props.rowStyle?.(context),
						onClick: (e: React.MouseEvent) => {
							if (
								(e.target as Element).closest('[data-axc-cell]') &&
								!(e.target as Element).closest('button,a,input,select,textarea,[role="button"]') &&
								!window.getSelection()?.toString()
							) {
								if (tree && tree.expandOnRowClick !== false) {
									const children = (row as Record<string, unknown>)[tree.childrenName];
									if (Array.isArray(children) && children.length > 0)
										tree.onToggle(row, !tree.expanded.includes(item.rowKey));
								}
								props.onRowClick?.(row, item.rowIndex, e);
							}
						},
					};
				}}
			/>
		</div>
	);
	return (
		<>
			{selection && props.selectionActions && (
				<BatchBar actions={props.selectionActions} context={state.context} onError={onActionError} />
			)}
			{table}
		</>
	);
}
