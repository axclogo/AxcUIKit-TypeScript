import { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
	Background,
	Handle,
	MiniMap,
	Panel,
	Position,
	ReactFlow,
	ReactFlowProvider,
	useNodesInitialized,
	useReactFlow,
} from '@xyflow/react';
import { Button, Empty, Tag, Tooltip, Typography } from '@douyinfe/semi-ui';
import { IconExpand, IconMinus, IconPlus } from '@douyinfe/semi-icons';
import type {
	GraphWorkbenchProps,
	GraphWorkbenchNodeData,
	GraphNodeShellProps,
	GraphWorkbenchNode,
	GraphWorkbenchLayoutOptions,
} from './workbench-types.js';
import { layoutNodes, layoutOptions } from './layout.js';
import { text } from './core/locales/index.js';
import { GraphAlert } from './notice.js';

const LayoutDirectionContext = createContext<GraphWorkbenchLayoutOptions['direction']>('right');

/**
 * Render the standard node view with handles oriented to the active layout direction. React Flow anchors every edge
 * on a handle, so both handles are always rendered; a node that is not connectable (read-only) keeps them only as
 * invisible edge anchors that cannot start or receive a connection.
 */
export function NodeShell<T extends GraphWorkbenchNodeData>({ data, selected, isConnectable }: GraphNodeShellProps<T>) {
	const view = data.view;
	const direction = useContext(LayoutDirectionContext);
	const horizontal = direction !== 'down';
	return (
		<div
			className="axc-graph-node"
			data-selected={selected}
			data-tone={view.color}
			data-size={view.size}
			role="group"
			aria-label={view.title}
		>
			<Handle
				type="target"
				position={horizontal ? Position.Left : Position.Top}
				isConnectable={isConnectable}
				className={isConnectable ? undefined : 'axc-graph-anchor'}
			/>
			<header>
				{view.icon}
				<div>
					<Typography.Text strong ellipsis={{ showTooltip: true }}>
						{view.title}
					</Typography.Text>
					{view.subtitle && (
						<Typography.Text type="tertiary" size="small" ellipsis={{ showTooltip: true }}>
							{view.subtitle}
						</Typography.Text>
					)}
				</div>
			</header>
			{view.status !== undefined && <Tag size="small">{view.status}</Tag>}
			{!!view.badges?.length && (
				<div className="axc-graph-badges">
					{view.badges.map((badge, index) => {
						const label = typeof badge === 'string' ? badge : badge.label;
						const tone = typeof badge === 'string' ? undefined : badge.tone;
						return (
							<span key={index} className="axc-graph-badge" data-tone={tone} title={label}>
								{label}
							</span>
						);
					})}
				</div>
			)}
			{!!view.metrics?.length && (
				<dl>
					{view.metrics.map((metric, index) => (
						<div key={index} data-tone={metric.tone}>
							<dt>{metric.label}</dt>
							<dd>{metric.value}</dd>
						</div>
					))}
				</dl>
			)}
			{view.content}
			<Handle
				type="source"
				position={horizontal ? Position.Right : Position.Bottom}
				isConnectable={isConnectable}
				className={isConnectable ? undefined : 'axc-graph-anchor'}
			/>
		</div>
	);
}

type InputNode = {
	id: string;
	position: { x: number; y: number };
	measured?: { width?: number; height?: number };
	width?: number;
	height?: number;
	selected?: boolean;
};

function topologyIssue(nodes: readonly InputNode[], edges: GraphWorkbenchProps['edges']) {
	const ids = new Set<string>();
	for (const node of nodes) {
		if (ids.has(node.id)) return text.duplicateNodeId(node.id);
		ids.add(node.id);
	}
	const edgeIds = new Set<string>();
	for (const edge of edges) {
		if (edgeIds.has(edge.id)) return text.duplicateEdgeId(edge.id);
		if (!ids.has(edge.source) || !ids.has(edge.target)) return text.missingEndpoint(edge.id);
		edgeIds.add(edge.id);
	}
}

function compute(
	nodes: readonly InputNode[],
	edges: GraphWorkbenchProps['edges'],
	options: ReturnType<typeof layoutOptions> | undefined,
	explicit?: GraphWorkbenchLayoutOptions,
) {
	if (!options) return { nodes: [...nodes] };
	const input = nodes.map((node) => ({
		...node,
		width: explicit?.nodeWidth ?? node.width ?? node.measured?.width ?? options.nodeWidth,
		height: explicit?.nodeHeight ?? node.height ?? node.measured?.height ?? options.nodeHeight,
	}));
	try {
		return { nodes, positions: layoutNodes(input, edges, options) };
	} catch (error) {
		return { nodes: [...nodes], error: error instanceof Error ? error.message || error.name : String(error) };
	}
}

function useLayout<T extends GraphWorkbenchNodeData>(
	nodes: GraphWorkbenchNode<T>[],
	edges: GraphWorkbenchProps['edges'],
	layout: GraphWorkbenchLayoutOptions | undefined,
	snap: Pick<GraphWorkbenchProps<T>, 'snapToGrid' | 'snapGrid'>,
	attempt: number,
) {
	// React Flow's own snapToGrid/snapGrid also round the automatic layout, so laid-out and dragged nodes align.
	const options = layout && layoutOptions(layout, snap.snapToGrid, snap.snapGrid);
	const key = JSON.stringify([
		options,
		attempt,
		nodes
			.map((node) => [node.id, node.width ?? node.measured?.width, node.height ?? node.measured?.height])
			.sort((a, b) => String(a[0]).localeCompare(String(b[0]))),
		edges.map((edge) => [edge.id, edge.source, edge.target]).sort((a, b) => a[0].localeCompare(b[0])),
	]);
	const previousInput = useRef(new Map(nodes.map((node) => [node.id, node.position])));
	const skippedLayout = useRef<string>();
	const hostMoved = nodes.some((node) => {
		const previous = previousInput.current.get(node.id);
		return previous && (previous.x !== node.position.x || previous.y !== node.position.y);
	});
	if (hostMoved) skippedLayout.current = key;
	const input = useRef({ nodes, edges, options, layout });
	input.current = { nodes, edges, options, layout };
	// The key is the complete layout input. Position-only edits must not create a hidden coordinate cache.
	const result = useMemo(() => {
		const current = input.current;
		return { key, ...compute(current.nodes, current.edges, current.options, current.layout) };
	}, [key]);
	useEffect(() => {
		previousInput.current = new Map(nodes.map((node) => [node.id, node.position]));
	}, [nodes]);
	return {
		key: result.key,
		error: result.error,
		nodes:
			skippedLayout.current !== key && result.positions
				? nodes.map((node) => ({ ...node, position: result.positions!.get(node.id)! }))
				: nodes,
	};
}

/** Keyboard-accessible viewport controls with visible focus and localized accessible names. */
function WorkbenchControls() {
	const instance = useReactFlow();
	return (
		<Panel position="bottom-left">
			<div className="axc-graph-flow-controls" role="group" aria-label={text.controls}>
				{(
					[
						['zoomIn', <IconPlus aria-hidden key="zoomIn" />, () => instance.zoomIn()],
						['zoomOut', <IconMinus aria-hidden key="zoomOut" />, () => instance.zoomOut()],
						['fit', <IconExpand aria-hidden key="fit" />, () => instance.fitView()],
					] as const
				).map(([name, icon, run]) => (
					<Tooltip key={name} content={text[name]}>
						<Button
							size="small"
							className="axc-graph-control"
							icon={icon}
							aria-label={text[name]}
							onClick={() => void run()}
						/>
					</Tooltip>
				))}
			</div>
		</Panel>
	);
}

function Canvas<T extends GraphWorkbenchNodeData>(p: GraphWorkbenchProps<T>) {
	const {
		nodes,
		edges,
		nodeTypes,
		layout,
		children,
		className: _className,
		title: _title,
		palette: _palette,
		palettePlacement: _palettePlacement,
		inspector: _inspector,
		inspectorTitle: _inspectorTitle,
		inspectorPlacement: _inspectorPlacement,
		sidebarSize: _sidebarSize,
		toolbar: _toolbar,
		empty,
		fitViewOptions,
		fitView = true,
		showMiniMap = true,
		miniMapProps,
		showControls = true,
		onNodesChange,
		onEdgesChange,
		onConnect,
		onReconnect,
		onKeyDown,
		readOnly = false,
		...flowProps
	} = p;
	const [layoutAttempt, setLayoutAttempt] = useState(0);
	const arranged = useLayout(nodes, edges, layout, flowProps, layoutAttempt);
	const types = useMemo(() => ({ default: NodeShell, ...nodeTypes }), [nodeTypes]);
	const instance = useReactFlow(),
		ready = useNodesInitialized();
	const layoutKey = layout && arranged.error === undefined ? arranged.key : undefined;
	const focusId =
		p.inspector !== undefined || p.palette !== undefined ? arranged.nodes.find((node) => node.selected)?.id : undefined;
	const canvas = useRef<HTMLDivElement>(null);
	const fittedLayout = useRef<string | undefined>(undefined);
	const viewport = useRef(fitViewOptions);
	viewport.current = fitViewOptions;
	useEffect(() => {
		if (!ready || !layoutKey || !canvas.current) {
			fittedLayout.current = undefined;
			return;
		}
		const changed = fittedLayout.current !== layoutKey;
		fittedLayout.current = layoutKey;
		const selected = focusId === undefined ? undefined : instance.getNode(focusId);
		if (!selected) {
			if (changed) void instance.fitView(viewport.current);
			return;
		}
		const center = {
			x: selected.position.x + (selected.measured?.width ?? 0) / 2,
			y: selected.position.y + (selected.measured?.height ?? 0) / 2,
		};
		const point = instance.flowToScreenPosition(center);
		const bounds = canvas.current.getBoundingClientRect();
		if (changed || point.x < bounds.left || point.x > bounds.right || point.y < bounds.top || point.y > bounds.bottom)
			void instance.setCenter(center.x, center.y, { zoom: instance.getZoom() });
	}, [instance, layoutKey, ready, focusId]);
	const keyboard = (event: React.KeyboardEvent<HTMLDivElement>) => {
		onKeyDown?.(event);
		if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
		if ((event.target as HTMLElement).closest('input, textarea, select, [contenteditable="true"], .react-flow__node'))
			return;
		if (event.key === '+' || event.key === '=') void instance.zoomIn();
		else if (event.key === '-') void instance.zoomOut();
		else if (event.key === '0') void instance.fitView(viewport.current);
		else return;
		event.preventDefault();
	};
	return (
		<LayoutDirectionContext.Provider value={layout?.direction ?? 'right'}>
			<ReactFlow
				{...flowProps}
				ref={canvas}
				nodes={
					readOnly ? arranged.nodes.map((node) => ({ ...node, draggable: false, connectable: false })) : arranged.nodes
				}
				edges={edges}
				nodeTypes={types}
				onNodesChange={onNodesChange}
				onEdgesChange={onEdgesChange}
				onConnect={readOnly ? undefined : onConnect}
				onReconnect={readOnly ? undefined : onReconnect}
				onKeyDown={keyboard}
				elementsSelectable={!readOnly || !!flowProps.onNodeClick || !!flowProps.onSelectionChange}
				nodesDraggable={!readOnly}
				nodesConnectable={!readOnly}
				edgesReconnectable={!readOnly && !!onReconnect}
				deleteKeyCode={readOnly ? null : (flowProps.deleteKeyCode ?? ['Backspace', 'Delete'])}
				fitView={fitView}
				fitViewOptions={fitViewOptions}
				nodesFocusable={flowProps.nodesFocusable ?? true}
				edgesFocusable={flowProps.edgesFocusable ?? true}
				disableKeyboardA11y={flowProps.disableKeyboardA11y ?? false}
				aria-label={flowProps['aria-label'] ?? text.workbenchCanvasLabel}
				tabIndex={flowProps.tabIndex ?? 0}
			>
				<Background />
				{showControls && <WorkbenchControls />}
				{showMiniMap && (
					<MiniMap {...miniMapProps} role="img" ariaLabel={miniMapProps?.ariaLabel ?? text.miniMap} pannable zoomable />
				)}
				{arranged.error !== undefined && (
					<Panel position="top-center">
						<GraphAlert
							title={text.layoutFailed}
							detail={arranged.error}
							onRetry={() => setLayoutAttempt((value) => value + 1)}
						/>
					</Panel>
				)}
				{!nodes.length && <Panel position="top-center">{empty ?? <Empty description={text.empty} />}</Panel>}
				{children}
			</ReactFlow>
		</LayoutDirectionContext.Provider>
	);
}

/** Validate controlled topology before mounting React Flow, then render the configured canvas. */
export function FlowCanvas<T extends GraphWorkbenchNodeData>(p: GraphWorkbenchProps<T>) {
	const issue = useMemo(() => topologyIssue(p.nodes, p.edges), [p.nodes, p.edges]);
	if (issue) return <GraphAlert>{issue}</GraphAlert>;
	return (
		<ReactFlowProvider>
			<Canvas {...p} />
		</ReactFlowProvider>
	);
}
