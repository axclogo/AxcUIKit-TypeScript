import type { RelationGraphModel, RelationGraphSelection } from '../core/index.js';
import type { RelationGraphProps } from '../types.js';
import type { EdgeData, Graph, GraphOptions, NodeData } from '@antv/g6';
import type { RelationGraphTheme } from './g6-adapter.js';
import { RELATION_GRAPH_IDLE_STATE, relationGraphElementStates } from '../core/selection.js';

/** G6 viewport animation options for the host's duration in milliseconds (default 180; 0 moves at once). */
export function relationGraphViewportAnimation(duration = 180) {
	return { duration };
}

/** Read the canvas palette from the Semi CSS variables in effect at the element. */
export function readTheme(el: HTMLElement): RelationGraphTheme {
	const css = getComputedStyle(el);
	const value = (name: string) =>
		css
			.getPropertyValue('--semi-' + name)
			.replace(/\s+/g, ' ')
			.trim();
	const tone = (fill: string, stroke: string) => ({ fill: value(fill), stroke: value(stroke) });
	return {
		background: value('color-bg-0'),
		border: value('color-border'),
		primary: value('color-primary'),
		primarySoft: value('color-primary-light-default'),
		text: value('color-text-0'),
		textMuted: value('color-text-2'),
		tones: {
			primary: tone('color-primary-light-default', 'color-primary'),
			info: tone('color-info-light-default', 'color-info'),
			success: tone('color-success-light-default', 'color-success'),
			warning: tone('color-warning-light-default', 'color-warning'),
			danger: tone('color-danger-light-default', 'color-danger'),
			neutral: tone('color-fill-0', 'color-text-2'),
		},
	};
}
function restingNodeState(data: NodeData) {
	return {
		fill: data.style?.fill,
		fillOpacity: 1,
		halo: data.style?.halo,
		haloLineWidth: data.style?.haloLineWidth,
		haloStroke: data.style?.haloStroke,
		haloStrokeOpacity: data.style?.haloStrokeOpacity,
		iconOpacity: 1,
		labelFill: data.style?.labelFill,
		labelFillOpacity: 1,
		labelFontWeight: data.style?.labelFontWeight ?? ('normal' as const),
		lineWidth: data.style?.lineWidth,
		stroke: data.style?.stroke,
		strokeOpacity: 1,
	};
}

function restingEdgeState(data: EdgeData) {
	return {
		labelFill: data.style?.labelFill,
		labelFillOpacity: 1,
		lineWidth: data.style?.lineWidth,
		stroke: data.style?.stroke,
		strokeOpacity: 1,
	};
}

interface RelationGraphOptionsInput {
	container: HTMLElement;
	maxZoom: number;
	minZoom: number;
	nodeDraggable: boolean;
	straightEdges: boolean;
	theme: RelationGraphTheme;
	/** Canvas geometry and motion settings supplied by the host. */
	visual?: RelationGraphProps['visual'];
}

export function createRelationGraphOptions({
	container,
	maxZoom,
	minZoom,
	nodeDraggable,
	straightEdges,
	theme,
	visual,
}: RelationGraphOptionsInput): GraphOptions {
	return {
		container,
		autoResize: false,
		animation: false,
		padding: visual?.padding ?? 48,
		zoomRange: [minZoom, maxZoom],
		theme: false,
		behaviors: [
			'drag-canvas',
			'zoom-canvas',
			...(nodeDraggable
				? [
						{
							type: 'drag-element' as const,
							animation: false,
							dropEffect: 'none' as const,
							hideEdge: 'none' as const,
						},
					]
				: []),
		],
		transforms: straightEdges
			? []
			: [
					{
						type: 'process-parallel-edges',
						mode: 'bundle',
						distance: visual?.parallelEdgeDistance ?? 20,
						loopMode: 'spread',
					},
				],
		node: {
			state: {
				[RELATION_GRAPH_IDLE_STATE]: restingNodeState,
				selected: {
					fill: theme.primarySoft,
					fillOpacity: 1,
					halo: true,
					haloLineWidth: 18,
					haloStroke: theme.primary,
					haloStrokeOpacity: 0.34,
					iconOpacity: 1,
					labelFillOpacity: 1,
					labelFontWeight: 'bold',
					lineWidth: 4,
					stroke: theme.primary,
					strokeOpacity: 1,
				},
				active: (data: NodeData) => ({
					...restingNodeState(data),
					fillOpacity: 0.82,
					iconOpacity: 0.88,
					labelFillOpacity: 0.88,
					strokeOpacity: 0.9,
				}),
				inactive: (data: NodeData) => ({
					...restingNodeState(data),
					fillOpacity: 0.4,
					iconOpacity: 0.48,
					labelFillOpacity: 0.48,
					strokeOpacity: 0.5,
				}),
			},
		},
		edge: {
			state: {
				[RELATION_GRAPH_IDLE_STATE]: restingEdgeState,
				selected: (data: EdgeData) => ({
					labelFillOpacity: 1,
					lineWidth: Math.max(3, Number(data.style?.lineWidth ?? 0) + 1),
					stroke: theme.primary,
					strokeOpacity: 1,
				}),
				active: (data: EdgeData) => ({
					...restingEdgeState(data),
					labelFillOpacity: 0.88,
					lineWidth: Math.max(2.2, Number(data.style?.lineWidth ?? 0)),
					strokeOpacity: 0.9,
				}),
				inactive: (data: EdgeData) => ({
					...restingEdgeState(data),
					labelFillOpacity: 0.18,
					strokeOpacity: 0.18,
				}),
			},
		},
	};
}

export async function applyRelationGraphSelection(
	graph: Graph,
	model: RelationGraphModel,
	selection: RelationGraphSelection | null,
) {
	await graph.setElementState(relationGraphElementStates(model, selection), false);
}

/** Fits the graph into the canvas without enlarging a small graph past its natural size. */
export async function fitRelationGraphView(
	graph: Pick<Graph, 'fitView' | 'getZoom' | 'zoomTo'>,
	minimumZoom?: number,
	animationDuration?: number,
) {
	const animation = relationGraphViewportAnimation(animationDuration);
	await graph.fitView({ when: 'always' }, animation);
	if (graph.getZoom() > 1) await graph.zoomTo(1, animation);
	if (minimumZoom !== undefined && graph.getZoom() < minimumZoom) {
		await graph.zoomTo(minimumZoom, animation);
	}
}
