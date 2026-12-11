// Types of the React Flow workbench; only the workbench entry exports them.
import type { HTMLAttributes, ReactNode } from 'react';
import type {
	Edge,
	FitViewOptions,
	MiniMapProps,
	Node,
	NodeProps,
	NodeTypes,
	OnConnect,
	OnEdgesChange,
	OnNodesChange,
	ReactFlowProps,
} from '@xyflow/react';
export type { Edge, Node, OnConnect, OnNodesChange, OnEdgesChange } from '@xyflow/react';

/**
 * Automatic Dagre layout settings. Omit layout to keep host positions authoritative. When the React Flow
 * `snapToGrid` prop is set, computed positions are rounded to its `snapGrid` (React Flow's default is 15 by 15).
 */
export interface GraphWorkbenchLayoutOptions {
	/** Main flow direction. Defaults to right. */
	direction?: 'right' | 'down';
	/** Fallback node width used before measurement. Defaults to 268. */
	nodeWidth?: number;
	/** Fallback node height used before measurement. Defaults to 136. */
	nodeHeight?: number;
	/** Rank separation in the main flow direction. Defaults to 144. */
	columnGap?: number;
	/** Node separation perpendicular to the main flow direction. Defaults to 40. */
	rowGap?: number;
}

/** Semantic accents shared by node, badge and metric presentation. */
export type GraphWorkbenchTone = 'primary' | 'info' | 'success' | 'warning' | 'danger' | 'neutral';

/** A badge label with an optional semantic accent. */
export type GraphWorkbenchBadge =
	| string
	| {
			/** Badge text, also used as its hover title. */
			label: string;
			/** Semantic accent of the badge; omitted uses the neutral badge color. */
			tone?: GraphWorkbenchTone;
	  };

/** Host-owned presentation data for the standard node shell. */
export interface GraphNodeViewMeta {
	/** Primary node label. */
	title: string;
	/** Optional secondary label. */
	subtitle?: string;
	/** Optional leading icon. */
	icon?: ReactNode;
	/** Semantic accent tone. */
	color?: GraphWorkbenchTone;
	/** Explicit status content. No business status is supplied by default. */
	status?: ReactNode;
	/** All badges are rendered; long collections wrap instead of being silently discarded. */
	badges?: readonly GraphWorkbenchBadge[];
	/** Node width preset. */
	size?: 'normal' | 'wide' | 'compact' | 'hub';
	/** Label/value facts rendered in order as the node's single description list. */
	metrics?: readonly {
		/** Fact name, rendered as the term of the node's description list. */
		label: string;
		/** Fact value, rendered as the description next to the label. */
		value: ReactNode;
		/** Semantic accent applied to the value text; omitted uses the default text color. */
		tone?: GraphWorkbenchTone;
	}[];
	/** Optional host-owned body content. */
	content?: ReactNode;
}

/** Data contract for the standard node shell. */
export interface GraphWorkbenchNodeData extends Record<string, unknown> {
	/** What the standard node shell draws: title, icon, tone, status, badges, metrics and body content. */
	view: GraphNodeViewMeta;
}

/** A React Flow node with the standard view data contract. */
export type GraphWorkbenchNode<T extends GraphWorkbenchNodeData = GraphWorkbenchNodeData> = Node<T>;
/** A host-owned React Flow edge. */
export type GraphWorkbenchEdge = Edge;

/**
 * Controlled workbench props. Unspecified React Flow props and events pass through to the canvas, including
 * `snapToGrid` and `snapGrid`, which also round automatic layout positions.
 */
export interface GraphWorkbenchProps<T extends GraphWorkbenchNodeData = GraphWorkbenchNodeData> extends Omit<
	ReactFlowProps<GraphWorkbenchNode<T>, GraphWorkbenchEdge>,
	'nodes' | 'edges' | 'nodeTypes' | 'children' | 'className' | 'title' | 'onNodesChange' | 'onEdgesChange' | 'onConnect'
> {
	/** Controlled nodes. Hosts apply edits from onNodesChange. */
	nodes: GraphWorkbenchNode<T>[];
	/** Controlled edges. Hosts apply edits from onEdgesChange. */
	edges: GraphWorkbenchEdge[];
	/** Custom node renderers merged over the standard shell. */
	nodeTypes?: NodeTypes;
	/** Additional React Flow children, such as a Background or Panel. */
	children?: ReactNode;
	/** Automatic layout; omitted positions remain unchanged. */
	layout?: GraphWorkbenchLayoutOptions;
	/** Workspace heading. */
	title?: ReactNode;
	/** Palette content. Undefined omits its section. */
	palette?: ReactNode;
	/** Palette sidebar. Defaults to left. */
	palettePlacement?: 'left' | 'right';
	/** Inspector content. Undefined omits its section. */
	inspector?: ReactNode;
	/** Inspector heading. */
	inspectorTitle?: ReactNode;
	/** Inspector sidebar. Defaults to left. */
	inspectorPlacement?: 'left' | 'right';
	/** Width preset shared by workspace sidebars. Compact is narrower than default. */
	sidebarSize?: 'default' | 'compact';
	/** Additional workspace actions. */
	toolbar?: ReactNode;
	/** Content displayed when there are no nodes. */
	empty?: ReactNode;
	/** Additional class on the workspace root. */
	className?: string;
	/** Viewport fitting options. */
	fitViewOptions?: FitViewOptions<GraphWorkbenchNode<T>>;
	/** Show the minimap unless explicitly disabled. Defaults to true. */
	showMiniMap?: boolean;
	/** Minimap presentation and accessibility props. */
	miniMapProps?: MiniMapProps<GraphWorkbenchNode<T>>;
	/** Show keyboard-accessible viewport controls unless explicitly disabled. Defaults to true. */
	showControls?: boolean;
	/** Controlled node changes. */
	onNodesChange?: OnNodesChange<GraphWorkbenchNode<T>>;
	/** Controlled edge changes. */
	onEdgesChange?: OnEdgesChange<GraphWorkbenchEdge>;
	/** New connection event. Hosts add the edge to their controlled array. */
	onConnect?: OnConnect;
	/** Disable dragging, connecting, reconnecting and deletion while retaining inspection and navigation. */
	readOnly?: boolean;
}

/** Props received by the standard node shell inside a React Flow node renderer. */
export type GraphNodeShellProps<T extends GraphWorkbenchNodeData = GraphWorkbenchNodeData> = NodeProps<
	GraphWorkbenchNode<T>
>;

/**
 * Generic controlled node editor composition. The host supplies the actual editor UI. Native attributes are
 * forwarded to the root `section`.
 */
export interface GraphNodeEditorProps<T = unknown> extends Omit<
	HTMLAttributes<HTMLElement>,
	'title' | 'children' | 'onChange'
> {
	/** Current editor value. */
	value: T;
	/** Called with a complete next editor value. */
	onChange: (next: { value: T; isDefault: boolean }) => void;
	/** Render the host editor and wire its changes to onChange. */
	renderEditor: (value: T, onChange: (value: T) => void) => ReactNode;
	/** Optional section heading. */
	title?: ReactNode;
	/** Whether this node handles the default case. */
	isDefault?: boolean;
	/** Show the default-case switch. Defaults to false. */
	showDefaultSwitch?: boolean;
	/** Visible switch label. */
	defaultLabel?: ReactNode;
}
