import { useEffect, useState } from 'react';
import type * as CanvasModule from './flow-canvas.js';
import {
	GraphWorkspace,
	GraphWorkspaceCanvas,
	GraphWorkspaceToolbar,
	GraphWorkspacePanelSection,
	GraphWorkspaceInspectorSection,
} from './workspace.js';
import { Space, Switch, Tag, Typography } from '@douyinfe/semi-ui';
import { text } from './core/locales/index.js';
import { GraphAlert, GraphBusy } from './notice.js';
import type {
	GraphNodeEditorProps,
	GraphWorkbenchProps,
	GraphWorkbenchNodeData,
	GraphNodeShellProps,
} from './workbench-types.js';

function useCanvas() {
	const [state, set] = useState<{ module?: typeof CanvasModule; error?: string }>({});
	const [attempt, setAttempt] = useState(0);
	useEffect(() => {
		let active = true;
		void import('./flow-canvas.js').then(
			(module) => {
				if (active) set({ module });
			},
			(error: unknown) => {
				if (active) set({ error: error instanceof Error ? error.message || error.name : String(error) });
			},
		);
		return () => {
			active = false;
		};
	}, [attempt]);
	return {
		...state,
		retry: () => {
			set({});
			setAttempt((value) => value + 1);
		},
	};
}

/**
 * Render a controlled React Flow canvas. Typed props are trusted; layout and engine failures are shown in the
 * canvas and keep the host's data unchanged.
 */
export function GraphWorkbench<T extends GraphWorkbenchNodeData = GraphWorkbenchNodeData>(p: GraphWorkbenchProps<T>) {
	const { module, error, retry } = useCanvas();
	const panels = (side: 'left' | 'right') => {
		const palette = p.palette !== undefined && (p.palettePlacement ?? 'left') === side,
			inspect = p.inspector !== undefined && (p.inspectorPlacement ?? 'left') === side;
		if (!palette && !inspect) return undefined;
		return (
			<>
				{palette && (
					<GraphWorkspacePanelSection title={text.nodes} grow={!inspect}>
						{p.palette}
					</GraphWorkspacePanelSection>
				)}
				{inspect && (
					<GraphWorkspacePanelSection title={p.inspectorTitle ?? text.inspector} grow>
						{p.inspector}
					</GraphWorkspacePanelSection>
				)}
			</>
		);
	};
	return (
		<GraphWorkspace
			className={p.className}
			leftSidebar={panels('left')}
			rightSidebar={panels('right')}
			sidebarSize={p.sidebarSize}
			toolbar={
				<GraphWorkspaceToolbar title={p.title ?? text.graph}>
					<Tag>{p.readOnly ? text.readOnly : text.edit}</Tag>
					{p.toolbar}
				</GraphWorkspaceToolbar>
			}
		>
			<GraphWorkspaceCanvas>
				{error !== undefined ? (
					<GraphAlert title={text.loadFailed} detail={error} onRetry={retry} />
				) : module ? (
					<module.FlowCanvas {...p} />
				) : (
					<GraphBusy />
				)}
			</GraphWorkspaceCanvas>
		</GraphWorkspace>
	);
}

/** Render the standard node view and direction-aware connection handles inside a React Flow node. */
export function GraphNodeShell<T extends GraphWorkbenchNodeData = GraphWorkbenchNodeData>(p: GraphNodeShellProps<T>) {
	const { module, error, retry } = useCanvas();
	return error !== undefined ? (
		<GraphAlert title={text.loadFailed} detail={error} onRetry={retry} />
	) : module ? (
		<module.NodeShell {...p} />
	) : null;
}

/**
 * Compose a host editor with an optional default-case switch without depending on a business editor package.
 * Native attributes, `className` and `style` are forwarded to the root `section`.
 */
export function GraphNodeEditor<T>({
	value,
	onChange,
	renderEditor,
	title,
	isDefault = false,
	showDefaultSwitch = false,
	defaultLabel = text.defaultEditor,
	...html
}: GraphNodeEditorProps<T>) {
	const hideEditor = showDefaultSwitch && isDefault;
	return (
		<GraphWorkspaceInspectorSection {...html} title={title}>
			{showDefaultSwitch && (
				<Space>
					<Switch
						size="small"
						aria-label={typeof defaultLabel === 'string' ? defaultLabel : text.defaultEditor}
						checked={isDefault}
						onChange={(next) => onChange({ value, isDefault: next })}
					/>
					<Typography.Text>{defaultLabel}</Typography.Text>
				</Space>
			)}
			{!hideEditor && renderEditor(value, (next) => onChange({ value: next, isDefault }))}
		</GraphWorkspaceInspectorSection>
	);
}
