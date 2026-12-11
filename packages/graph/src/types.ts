// Engine-free types: relation graph props and the workspace primitives. Workbench types live in
// workbench-types.ts because they reference React Flow.
import type { CSSProperties, ReactNode, HTMLAttributes, Ref } from 'react';
import type { EdgeData, Graph, NodeData } from '@antv/g6';
import type {
	RelationGraphInput,
	RelationGraphNode,
	RelationGraphRelation,
	RelationGraphSelection,
} from './core/index.js';
/** Semantic tones aligned with Semi UI; primary is not a literal blue. */
export type RelationGraphTone = 'primary' | 'info' | 'success' | 'warning' | 'danger' | 'neutral';
/** Built-in G6 node shapes available to node view resolvers. */
export type RelationGraphNodeShape = 'card' | 'circle' | 'diamond' | 'hexagon' | 'rect';

/** Presentation overrides for one node. Geometry and colors remain host-controlled. */
export interface RelationGraphNodeView {
	/** A six-digit hex color overriding the resolved tone fill and stroke. */
	color?: string;
	/** A CSS fill overriding the theme background for cards. */
	fill?: string;
	/** Emphasize the node with a halo and stronger border. */
	highlight?: boolean;
	/** Short text drawn in the card corner. */
	iconText?: string;
	/** Horizontal alignment of card labels. */
	labelAlign?: 'left' | 'center';
	/** Maximum number of visible label lines. */
	labelMaxLines?: number;
	/** Label position relative to non-card nodes. */
	labelPlacement?: 'center' | 'bottom';
	/** Decorative ribbon drawn across the top-left corner of a card. */
	ribbon?: {
		/** Ribbon label. */
		text: string;
		/** CSS color of the ribbon band. */
		background: string;
		/** CSS color of the ribbon label. */
		foreground: string;
	};
	/** Rendered node shape. */
	shape?: RelationGraphNodeShape;
	/** Square size or explicit width and height. */
	size?: number | [number, number];
	/** Second line of card or bottom label content. */
	subtitle?: string;
	/** Theme tone used for fill, stroke and icon colors. */
	tone?: RelationGraphTone;
	/**
	 * G6 node style merged last over the style computed from the other view fields, theme and `visual`, so any G6
	 * node attribute can be changed. Positions stay owned by the layout and node dragging.
	 */
	style?: NonNullable<NodeData['style']>;
}

/** Presentation overrides for one relation. */
export interface RelationGraphRelationView {
	/** A six-digit hex color overriding the resolved tone. */
	color?: string;
	/** Render a dashed line. */
	dashed?: boolean;
	/** Draw an arrow at the target. Defaults to true. */
	directed?: boolean;
	/** Label overriding the relation type. */
	label?: string;
	/** Theme tone used for the line and label. */
	tone?: RelationGraphTone;
	/** Line width in pixels. */
	width?: number;
	/** G6 edge style merged last over the style computed from the other view fields, theme and `visual`. */
	style?: NonNullable<EdgeData['style']>;
}

/** Automatic relation layout and its engine-specific parameters. */
export type RelationGraphLayout =
	| {
			/** Force-directed layout. */
			type: 'force';
			/** Many-body charge strength; negative values repel. */
			chargeStrength?: number;
			/** Maximum force simulation iterations. */
			iterations?: number;
			/** Desired link distance in pixels. */
			linkDistance?: number;
			/** Minimum node separation in pixels. */
			nodeSpacing?: number;
	  }
	| {
			/** Nodes placed evenly on one circle. */
			type: 'circular';
			/** Gap between neighboring nodes on the circle in pixels. Defaults to 56. */
			nodeSpacing?: number;
	  }
	| {
			/** Nodes placed on concentric rings, with higher-degree nodes nearer the center. */
			type: 'concentric';
			/** Minimum gap between nodes in pixels. Defaults to 52. */
			nodeSpacing?: number;
	  }
	| {
			/** Hierarchical Dagre layout. */
			type: 'dagre';
			/** Main flow direction. */
			direction?: 'LR' | 'TB';
			/** Separation between nodes in the same rank. */
			nodeGap?: number;
			/** Separation between ranks. */
			rankGap?: number;
	  };

/** Canvas geometry and motion settings that do not depend on Semi color tokens. */
export interface RelationGraphVisualOptions {
	/** Viewport fitting padding in pixels. Defaults to 48. */
	padding?: number;
	/** Default card width and height. Defaults to 220 by 64. */
	cardSize?: readonly [number, number];
	/** Corner radius of card nodes in pixels. Defaults to 8. */
	cardRadius?: number;
	/** Viewport animation duration in milliseconds. Defaults to 180; 0 moves the viewport at once. */
	animationDuration?: number;
	/** Distance between bundled parallel edges in pixels. Defaults to 20. */
	parallelEdgeDistance?: number;
	/** Node label font size in pixels. Defaults to 12. */
	nodeFontSize?: number;
	/** Relation label font size in pixels. Defaults to 11. */
	relationFontSize?: number;
}

/** Props for the controlled, read-only G6 relation canvas. */
export interface RelationGraphProps {
	/** Additional class on the workspace root. */
	className?: string;
	/** Inline style on the workspace root, the element that also receives `className`. */
	style?: CSSProperties;
	/** Source records, JSON text, or a named-column table. Additional columns are retained. */
	data: RelationGraphInput;
	/** Content displayed when the validated model has no nodes. */
	empty?: ReactNode;
	/** Minimum zoom applied after fitting a changed topology or layout. */
	fitViewMinZoom?: number;
	/** Optional inspector content. Undefined omits the sidebar. */
	inspector?: ReactNode;
	/** Inspector width preset. */
	sidebarSize?: 'default' | 'compact';
	/** Inspector heading; defaults to the localized inspector title. */
	inspectorTitle?: ReactNode;
	/** Automatic layout and its parameters. Defaults to force. */
	layout?: RelationGraphLayout;
	/** Whether nodes can be dragged. Defaults to true. */
	nodeDraggable?: boolean;
	/** Called when the user selects or clears a node or relation. */
	onSelectionChange?: (selection: RelationGraphSelection | null) => void;
	/** Resolve presentation from a normalized node, including host data. */
	resolveNodeView?: (node: RelationGraphNode) => RelationGraphNodeView | undefined;
	/** Resolve presentation from a normalized relation, including host data. */
	resolveRelationView?: (relation: RelationGraphRelation) => RelationGraphRelationView | undefined;
	/** Search input placeholder and accessible name. */
	searchPlaceholder?: string;
	/** Controlled selection; null clears selection. */
	selected: RelationGraphSelection | null;
	/** Whether relation clicks can select relations. Defaults to node-and-relation. */
	selectionMode?: 'node' | 'node-and-relation';
	/** Whether the built-in toolbar is rendered. Defaults to true. */
	showToolbar?: boolean;
	/** Draw direct lines instead of bundling parallel edges. */
	straightEdges?: boolean;
	/** Toolbar heading. */
	title?: ReactNode;
	/** Additional toolbar actions. */
	toolbar?: ReactNode;
	/** Visual geometry and motion settings. */
	visual?: RelationGraphVisualOptions;
	/** Minimum and maximum viewport zoom. Defaults to 0.25 through 3. */
	zoomRange?: readonly [min: number, max: number];
	/** Receives the mounted G6 instance and null after disposal. */
	graphRef?: Ref<Graph | null>;
	/** Called once after each G6 instance finishes rendering. */
	onGraphReady?: (graph: Graph) => void;
}
/** Compose a toolbar, canvas and optional sidebars into a responsive workspace. */
export interface GraphWorkspaceProps extends Omit<HTMLAttributes<HTMLDivElement>, 'title'> {
	/** Canvas content. */
	children: ReactNode;
	/** Optional toolbar rendered above the main grid. */
	toolbar?: ReactNode;
	/** Left sidebar; undefined omits it and null preserves an empty column. */
	leftSidebar?: ReactNode;
	/** Right sidebar; undefined omits it and null preserves an empty column. */
	rightSidebar?: ReactNode;
	/** Shared sidebar width preset. Compact is narrower than default. */
	sidebarSize?: 'default' | 'compact';
}
/** Native attributes forwarded to the workspace canvas section. */
export type GraphWorkspaceCanvasProps = HTMLAttributes<HTMLElement>;
/** Props for a scrollable inspector content group. Native attributes are forwarded to its root `div`. */
export interface GraphWorkspaceInspectorProps extends HTMLAttributes<HTMLDivElement> {
	/** Inspector sections, stacked vertically with the section spacing. */
	children?: ReactNode;
}
/** Props for a titled inspector section. Native attributes are forwarded to its root `section`. */
export interface GraphWorkspaceInspectorSectionProps extends Omit<HTMLAttributes<HTMLElement>, 'title' | 'children'> {
	/** Optional section heading in strong text; omitted or empty renders no heading. */
	title?: ReactNode;
	/** Section body below the heading. */
	children?: ReactNode;
}
/** Props for the common workspace toolbar. Native attributes are forwarded to its root `header`. */
export interface GraphWorkspaceToolbarProps extends Omit<HTMLAttributes<HTMLElement>, 'title' | 'children'> {
	/** Toolbar heading in strong text, placed before the actions. */
	title?: ReactNode;
	/** Toolbar actions placed after the heading. */
	children?: ReactNode;
}
/** Props for an independently collapsible sidebar panel. Native attributes are forwarded to its root `section`. */
export interface GraphWorkspacePanelSectionProps extends Omit<HTMLAttributes<HTMLElement>, 'title' | 'children'> {
	/** Panel heading, also the Collapse header that toggles the panel. */
	title: ReactNode;
	/** Panel body, shown while the panel is expanded. */
	children?: ReactNode;
	/** Initial expanded state; later changes are host-independent. */
	defaultExpanded?: boolean;
	/** Grow to fill available sidebar space while expanded. */
	grow?: boolean;
}
/** Props for a standalone Semi Card side panel. Native attributes are forwarded to the Card root `div`. */
export interface GraphWorkspaceSidePanelProps extends Omit<HTMLAttributes<HTMLDivElement>, 'title' | 'children'> {
	/** Card title. */
	title?: ReactNode;
	/** Panel content; while absent the panel shows `empty`. */
	children?: ReactNode;
	/** Content displayed when children are absent. */
	empty?: ReactNode;
}
