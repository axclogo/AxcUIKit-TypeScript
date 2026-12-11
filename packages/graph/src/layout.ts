import { Graph, layout } from '@dagrejs/dagre';
import type { GraphWorkbenchLayoutOptions } from './workbench-types.js';
type Point = { x: number; y: number };
interface LayoutNode {
	id: string;
	width: number;
	height: number;
	position: Point;
}
/** React Flow's default `snapGrid` (12.11.1 store default), used when `snapToGrid` is set without a grid. */
const REACT_FLOW_SNAP_GRID: readonly [number, number] = [15, 15];
/**
 * Resolve layout defaults and the grid that computed positions snap to. The grid follows React Flow's own
 * `snapToGrid`/`snapGrid` props so automatic layout and dragging land on the same points.
 */
export function layoutOptions(
	options: GraphWorkbenchLayoutOptions,
	snapToGrid = false,
	snapGrid: readonly [number, number] = REACT_FLOW_SNAP_GRID,
) {
	const result = {
		direction: options.direction ?? 'right',
		nodeWidth: options.nodeWidth ?? 268,
		nodeHeight: options.nodeHeight ?? 136,
		columnGap: options.columnGap ?? 144,
		rowGap: options.rowGap ?? 40,
		snapGrid: snapToGrid ? snapGrid : undefined,
	};
	return result;
}
export function layoutNodes(
	nodes: readonly LayoutNode[],
	edges: readonly { id: string; source: string; target: string }[],
	o: ReturnType<typeof layoutOptions>,
) {
	const horizontal = o.direction === 'right';
	const g = new Graph({ multigraph: true })
		.setGraph({
			rankdir: horizontal ? 'LR' : 'TB',
			nodesep: horizontal ? o.rowGap : o.columnGap,
			ranksep: horizontal ? o.columnGap : o.rowGap,
		})
		.setDefaultEdgeLabel(() => ({}));
	for (const n of [...nodes].sort(
		(a, b) => a.position.y - b.position.y || a.position.x - b.position.x || a.id.localeCompare(b.id),
	)) {
		g.setNode(n.id, { width: n.width, height: n.height });
	}
	for (const e of [...edges].sort((a, b) => a.id.localeCompare(b.id))) {
		g.setEdge(e.source, e.target, {}, e.id);
	}
	layout(g);
	const positions = new Map<string, Point>();
	const grid = o.snapGrid;
	for (const n of nodes) {
		const p = g.node(n.id),
			x = p.x - n.width / 2,
			y = p.y - n.height / 2;
		positions.set(
			n.id,
			grid ? { x: Math.round(x / grid[0]) * grid[0], y: Math.round(y / grid[1]) * grid[1] } : { x, y },
		);
	}
	return positions;
}
