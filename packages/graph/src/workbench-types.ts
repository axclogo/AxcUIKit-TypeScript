// Types of the React Flow workbench; only the workbench entry exports them.
import type { ReactNode } from 'react';
import type { AxcConditionValue, ConditionField } from '@axclogo/uikit/condition';
import type {
	Edge,
	FitViewOptions,
	Node,
	NodeProps,
	NodeTypes,
	OnConnect,
	OnEdgesChange,
	OnNodesChange,
} from '@xyflow/react';
import type { GraphWorkspaceInspectorProps, GraphWorkspaceInspectorSectionProps } from './types.js';
export type { Edge, Node, OnConnect, OnNodesChange, OnEdgesChange } from '@xyflow/react';
export interface GraphWorkbenchLayoutOptions {
	direction?: 'right' | 'down';
	nodeWidth?: number;
	nodeHeight?: number;
	columnGap?: number;
	rowGap?: number;
	snapToGrid?: boolean;
}

export type GraphWorkbenchMode = 'edit' | 'readonly';

export interface GraphNodeViewMeta {
	title: string;
	subtitle?: string;
	icon?: ReactNode;
	color?: 'blue' | 'green' | 'orange' | 'red' | 'grey';
	showStatus?: boolean;
	badges?: string[];
	size?: 'normal' | 'wide' | 'compact' | 'hub';
	metrics?: Array<{
		label: string;
		value: ReactNode;
		tone?: 'blue' | 'green' | 'orange' | 'red' | 'grey';
	}>;
	details?: Array<{
		label: string;
		value: ReactNode;
		tone?: 'blue' | 'green' | 'orange' | 'red' | 'grey';
	}>;
	content?: ReactNode;
}

export interface GraphWorkbenchNodeData extends Record<string, unknown> {
	view: GraphNodeViewMeta;
}

export type GraphWorkbenchNode<T extends GraphWorkbenchNodeData = GraphWorkbenchNodeData> = Node<T>;
export type GraphWorkbenchEdge = Edge;

export interface GraphWorkbenchProps<T extends GraphWorkbenchNodeData = GraphWorkbenchNodeData> {
	nodes: GraphWorkbenchNode<T>[];
	edges: GraphWorkbenchEdge[];
	nodeTypes?: NodeTypes;
	mode?: GraphWorkbenchMode;
	layout?: GraphWorkbenchLayoutOptions;
	title?: ReactNode;
	palette?: ReactNode;
	palettePlacement?: 'left' | 'right';
	inspector?: ReactNode;
	inspectorTitle?: ReactNode;
	inspectorPlacement?: 'left' | 'right';
	rightSidebarSize?: 'default' | 'compact';
	toolbar?: ReactNode;
	empty?: ReactNode;
	className?: string;
	fitViewOptions?: FitViewOptions<GraphWorkbenchNode<T>>;
	showMiniMap?: boolean;
	onNodesChange?: OnNodesChange<GraphWorkbenchNode<T>>;
	onEdgesChange?: OnEdgesChange<GraphWorkbenchEdge>;
	onConnect?: OnConnect;
	onNodeClick?: (node: GraphWorkbenchNode<T>) => void;
	onPaneClick?: () => void;
}
export type GraphNodeShellProps<T extends GraphWorkbenchNodeData = GraphWorkbenchNodeData> = NodeProps<
	GraphWorkbenchNode<T>
>;
export type GraphWorkbenchEditorProps = GraphWorkspaceInspectorProps;
export type GraphWorkbenchEditorSectionProps = GraphWorkspaceInspectorSectionProps;
export interface GraphWorkbenchRightSidebarToolbarProps {
	items: readonly { key: string; label: ReactNode; onClick: () => void }[];
}
export interface ControlConditionNodeEditorProps {
	fields: ConditionField[];
	rule: AxcConditionValue;
	isDefault?: boolean;
	showDefaultSwitch?: boolean;
	maxLevels?: number;
	onChange: (next: { rule: AxcConditionValue; isDefault?: boolean }) => void;
}
