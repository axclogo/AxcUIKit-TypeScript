// Engine-free types: relation graph props and the workspace primitives. Workbench types live in
// workbench-types.ts because they reference React Flow.
import type { ReactNode, HTMLAttributes } from 'react';
import type {
	RelationGraphInput,
	RelationGraphNode,
	RelationGraphRelation,
	RelationGraphSelection,
} from './core/index.js';
export type RelationGraphTone = 'blue' | 'cyan' | 'green' | 'orange' | 'purple' | 'red' | 'grey';
export type RelationGraphNodeShape = 'card' | 'circle' | 'diamond' | 'hexagon' | 'rect';

export interface RelationGraphNodeView {
	color?: string;
	fill?: string;
	highlight?: boolean;
	iconText?: string;
	labelAlign?: 'left' | 'center';
	labelMaxLines?: number;
	labelPlacement?: 'center' | 'bottom';
	ribbon?: { text: string; background: string; foreground: string };
	shape?: RelationGraphNodeShape;
	size?: number | [number, number];
	subtitle?: string;
	tone?: RelationGraphTone;
}

export interface RelationGraphRelationView {
	color?: string;
	dashed?: boolean;
	directed?: boolean;
	label?: string;
	tone?: RelationGraphTone;
	width?: number;
}

export type RelationGraphLayout =
	| {
			type: 'force';
			chargeStrength?: number;
			iterations?: number;
			linkDistance?: number;
			nodeSpacing?: number;
	  }
	| { type: 'circular'; nodeSpacing?: number }
	| { type: 'concentric'; nodeSpacing?: number }
	| {
			type: 'dagre';
			direction?: 'LR' | 'TB';
			nodeGap?: number;
			rankGap?: number;
	  };

export interface RelationGraphProps {
	className?: string;
	data: RelationGraphInput;
	empty?: ReactNode;
	fitViewMinZoom?: number;
	inspector?: ReactNode;
	inspectorSize?: 'default' | 'compact';
	inspectorTitle?: ReactNode;
	layout?: RelationGraphLayout;
	nodeDraggable?: boolean;
	onSelectionChange?: (selection: RelationGraphSelection | null) => void;
	resolveNodeView?: (node: RelationGraphNode) => RelationGraphNodeView | undefined;
	resolveRelationView?: (relation: RelationGraphRelation) => RelationGraphRelationView | undefined;
	searchPlaceholder?: string;
	selected: RelationGraphSelection | null;
	selectionMode?: 'node' | 'node-and-relation';
	showToolbar?: boolean;
	straightEdges?: boolean;
	title?: ReactNode;
	toolbar?: ReactNode;
	zoomRange?: readonly [min: number, max: number];
}
export interface GraphWorkspaceProps extends Omit<HTMLAttributes<HTMLDivElement>, 'title'> {
	children: ReactNode;
	toolbar?: ReactNode;
	leftSidebar?: ReactNode;
	rightSidebar?: ReactNode;
	rightSidebarSize?: 'default' | 'compact';
}
export type GraphWorkspaceCanvasProps = HTMLAttributes<HTMLElement>;
export interface GraphWorkspaceInspectorProps {
	children?: ReactNode;
	className?: string;
}
export interface GraphWorkspaceInspectorSectionProps extends GraphWorkspaceInspectorProps {
	title?: ReactNode;
}
export type GraphWorkspaceToolbarProps = GraphWorkspaceInspectorSectionProps;
export interface GraphWorkspacePanelSectionProps {
	title: ReactNode;
	children?: ReactNode;
	defaultExpanded?: boolean;
	grow?: boolean;
}
export interface GraphWorkspaceSidePanelProps extends GraphWorkspaceInspectorSectionProps {
	empty?: ReactNode;
}
