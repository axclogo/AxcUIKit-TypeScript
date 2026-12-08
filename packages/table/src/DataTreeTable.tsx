import { useEffect, useMemo, useState } from 'react';
import { TableBody, useSelection } from './BaseTable.js';
import { cellFormatter } from './DataTable.js';
import type { TableKey } from './core/index.js';
import { mapRowAction, BatchBar, checkActions } from './actions.js';
import { indexRows } from './core/selection.js';
import type { DataTreeTableProps, TreeLocation, TreeMove, TableDrop, TableColumn, TableCell } from './types.js';
interface Branch<Row> extends TreeLocation<Row> {
	children?: readonly Row[];
	branches?: Branch<Row>[];
	subtreeHeight: number;
}
function treeModel<Row>(
	nodes: readonly Row[],
	rowKey: DataTreeTableProps<Row>['rowKey'],
	childrenKey: DataTreeTableProps<Row>['childrenKey'],
) {
	const byKey = new Map<TableKey, Branch<Row>>();
	const rows = new Map<TableKey, Row>();
	const visit = (siblings: readonly Row[], path: readonly TableKey[], branches: Branch<Row>[]) => {
		const keys = indexRows(siblings, rowKey);
		let height = 0,
			index = 0;
		for (const [key, row] of keys) {
			if (byKey.has(key)) throw new TypeError('Duplicate tree rowKey: ' + key);
			const children: unknown = typeof childrenKey === 'function' ? childrenKey(row) : row[childrenKey];
			if (children !== undefined && !Array.isArray(children))
				throw new TypeError('childrenKey must return an array or undefined at ' + key);
			const item: Branch<Row> = {
				row,
				rowKey: key,
				rowIndex: byKey.size,
				key,
				node: row,
				nodeIndex: byKey.size,
				depth: path.length,
				parentKey: path.at(-1),
				index: index++,
				path: [...path, key],
				expanded: false,
				hasChildren: !!children?.length,
				children,
				subtreeHeight: 0,
			};
			byKey.set(key, item);
			rows.set(key, row);
			branches.push(item);
			if (children?.length) {
				item.branches = [];
				item.subtreeHeight = 1 + visit(children, item.path, item.branches);
			}
			height = Math.max(height, item.subtreeHeight);
		}
		return height;
	};
	const roots: Branch<Row>[] = [];
	visit(nodes, [], roots);
	return { byKey, rows, roots };
}
/** Render a tree on Semi Table. Duplicate keys, non-array children and conflicting expansion inputs throw TypeError. */
export function DataTreeTable<Row extends object>(props: DataTreeTableProps<Row>) {
	const { nodes, rowKey, childrenKey, dragDrop: declaredDrag, columns } = props;
	const dragDrop = declaredDrag?.enabled === false ? undefined : declaredDrag;
	if (props.batchActions?.length && !props.onActionError) throw new TypeError('batchActions require onActionError');
	checkActions(props.batchActions);
	const model = useMemo(() => treeModel(nodes, rowKey, childrenKey), [nodes, rowKey, childrenKey]);
	if (
		(props.expandedRowKeys !== undefined &&
			(props.defaultExpandAll !== undefined || props.defaultExpandedRowKeys !== undefined)) ||
		(props.defaultExpandAll && props.defaultExpandedRowKeys !== undefined)
	)
		throw new TypeError('Conflicting controlled/default tree expansion');
	const allExpandable = useMemo(
		() => [...model.byKey.values()].filter((node) => node.hasChildren).map((node) => node.rowKey),
		[model],
	);
	const [initial, setInitial] = useState<readonly TableKey[]>(() =>
		props.defaultExpandAll ? allExpandable : (props.defaultExpandedRowKeys ?? []),
	);
	useEffect(() => {
		if (props.expandedRowKeys !== undefined) return;
		if (props.defaultExpandAll) setInitial(allExpandable);
		else setInitial((previous) => previous.filter((key) => model.rows.has(key)));
	}, [allExpandable, model, props.defaultExpandAll, props.expandedRowKeys]);
	const keys = new Set(props.expandedRowKeys ?? initial);
	const location = (n: Branch<Row>): Branch<Row> => ({ ...n, expanded: n.hasChildren && keys.has(n.rowKey) });
	const toggle = (n: Branch<Row>, expanded: boolean) => {
		const next = new Set(keys);
		if (expanded) next.add(n.rowKey);
		else next.delete(n.rowKey);
		const value = [...next];
		if (props.expandedRowKeys === undefined) setInitial(value);
		props.onExpandedRowKeysChange?.(
			value,
			value.filter((k) => model.rows.has(k)).map((k) => model.rows.get(k)!),
		);
	};
	const visibleBranches = (branches: readonly Branch<Row>[]): Branch<Row>[] =>
		branches.flatMap((branch) => [
			branch,
			...(branch.hasChildren && keys.has(branch.rowKey) ? visibleBranches(branch.branches ?? []) : []),
		]);
	const expandColumnKey = props.expandColumnKey ?? columns[0]?.key;
	if (expandColumnKey === undefined || !columns.some((column) => column.key === expandColumnKey))
		throw new TypeError('expandColumnKey must name a tree column: ' + String(expandColumnKey));
	const adapted: TableColumn<Branch<Row>>[] = columns.map((c) => {
		const render = cellFormatter(c, props);
		const className = c.className,
			tooltip = c.tooltip;
		return {
			...c,
			className:
				typeof className === 'function' ? (node: Branch<Row>) => className(node.row, node.rowIndex) : className,
			tooltip:
				typeof tooltip === 'function'
					? (cell: TableCell<Branch<Row>, TableColumn<Branch<Row>, never>>) =>
							tooltip({ ...location(cell.row), value: cell.value, column: c })
					: tooltip,
			dataIndex: ['row', ...(typeof c.dataIndex === 'object' ? c.dataIndex : [c.dataIndex ?? c.key])],
			render: (cell) => {
				const n = cell.row;
				const content = render({ ...location(n), value: cell.value, column: c });
				if (c.key !== expandColumnKey || !n.children || !props.childCount) return content;
				const count = typeof props.childCount === 'function' ? props.childCount(n.row, n.children) : n.children.length;
				return (
					<>
						{content} ({count})
					</>
				);
			},
		};
	});
	const s = props.selection;
	const selection = useSelection<Row, TreeLocation<Row>>(s, model.rows);
	const move = ({ drag, target, position }: TableDrop<Branch<Row>>): TreeMove<Row> | undefined => {
		const source = drag.row,
			dest = target.row;
		if (dest.path.includes(source.rowKey)) return;
		const inside = position === 'inside';
		const parent = inside ? dest.rowKey : dest.parentKey;
		let index = inside ? (dest.children?.length ?? 0) : dest.index + Number(position === 'after');
		const depth = dest.depth + Number(inside);
		if (parent === source.parentKey) {
			if (source.index < index) index--;
			if (source.index === index) return;
		}
		if (dragDrop?.maxDepth !== undefined && depth + source.subtreeHeight > dragDrop.maxDepth) return;
		return { drag: source, target: dest, position, nextParentKey: parent, nextDepth: depth, nextIndex: index };
	};
	const actions = props.actions?.map((a) => mapRowAction(a, (item: Branch<Row>) => item.row));
	return (
		<section
			className={['axc-table-tree', props.fillHeight && 'axc-table-fill', props.className].filter(Boolean).join(' ')}
			style={props.fillHeight ? { height: '100%', minHeight: 0, ...props.style } : props.style}
		>
			{s?.enabled !== false && (
				<BatchBar actions={props.batchActions} context={selection.context} onError={props.onActionError} />
			)}
			<TableBody<Branch<Row>>
				resolveTreeDrop
				{...props}
				rows={model.roots}
				rowKey="rowKey"
				columns={adapted}
				actions={actions}
				className={undefined}
				style={undefined}
				tree={{
					flat: [...model.byKey.values()],
					childrenName: 'branches',
					expanded: [...keys],
					expandColumnKey,
					depth: (node) => node.depth,
					indentSize: props.indentSize,
					expandOnRowClick: props.expandOnRowClick,
					onToggle: toggle,
				}}
				selectionOrder={visibleBranches(model.roots)}
				selection={
					s && s.enabled !== false
						? {
								selectedRowKeys: selection.keys,
								rangeSelection: s.rangeSelection,
								columnWidth: s.columnWidth,
								canSelect: (n) => s.canSelect?.(location(n), n.rowIndex) ?? true,
								onChange: selection.change,
							}
						: undefined
				}
				rowDragDrop={
					dragDrop && {
						allowedPositions: dragDrop.allowedPositions ?? ['before', 'inside', 'after'],
						canDrag: (n) => dragDrop.canDrag?.(location(n.row)) ?? true,
						canDrop: (drop) => {
							const m = move(drop);
							return !!m && (dragDrop.canDrop?.(m) ?? true);
						},
						onDrop: (drop) => dragDrop.onMove(move(drop)!),
					}
				}
				rowClassName={
					props.rowClassName &&
					(({ row: n }) => props.rowClassName!({ ...location(n), selected: selection.keys.includes(n.rowKey) }))
				}
				rowStyle={
					props.rowStyle &&
					(({ row: n }) => props.rowStyle!({ ...location(n), selected: selection.keys.includes(n.rowKey) }))
				}
				onRowClick={(n, _i, e) => props.onRowClick?.(n.row, n.rowIndex, e)}
			/>
		</section>
	);
}
