import { useState } from 'react';
import { Card, Collapse, Typography } from '@douyinfe/semi-ui';
import type {
	GraphWorkspaceProps,
	GraphWorkspaceToolbarProps,
	GraphWorkspaceCanvasProps,
	GraphWorkspaceInspectorProps,
	GraphWorkspaceInspectorSectionProps,
	GraphWorkspacePanelSectionProps,
	GraphWorkspaceSidePanelProps,
} from './types.js';
/** Compose a canvas with optional sidebars. An explicitly empty sidebar retains its column. */
export function GraphWorkspace({
	children,
	className,
	toolbar,
	leftSidebar,
	rightSidebar,
	rightSidebarSize,
	...html
}: GraphWorkspaceProps) {
	return (
		<div {...html} className={'axc-graph ' + (className ?? '')} data-sidebar-size={rightSidebarSize}>
			{toolbar}
			<div className="axc-graph-main" data-left={leftSidebar !== undefined} data-right={rightSidebar !== undefined}>
				{leftSidebar !== undefined && <aside>{leftSidebar}</aside>}
				{children}
				{rightSidebar !== undefined && <aside>{rightSidebar}</aside>}
			</div>
		</div>
	);
}
/** Render the common toolbar with host title and actions. */
export function GraphWorkspaceToolbar({ title, className, children }: GraphWorkspaceToolbarProps) {
	return (
		<header className={'axc-graph-toolbar ' + (className ?? '')}>
			<Typography.Text strong>{title}</Typography.Text>
			{children}
		</header>
	);
}
/** Render the grid's canvas item and forward native section attributes. */
export function GraphWorkspaceCanvas({ className, ...props }: GraphWorkspaceCanvasProps) {
	return <section {...props} className={'axc-graph-canvas ' + (className ?? '')} />;
}
/** Group inspector content in a scrollable sidebar. */
export function GraphWorkspaceInspector({ children, className }: GraphWorkspaceInspectorProps) {
	return <div className={'axc-graph-inspector ' + (className ?? '')}>{children}</div>;
}
/** Display a titled inspector section. */
export function GraphWorkspaceInspectorSection({ title, className, children }: GraphWorkspaceInspectorSectionProps) {
	return (
		<section className={'axc-graph-section ' + (className ?? '')}>
			{title && <Typography.Text strong>{title}</Typography.Text>}
			{children}
		</section>
	);
}
/** Render an independently collapsible panel; defaultExpanded is read on mount. */
export function GraphWorkspacePanelSection({
	title,
	children,
	grow,
	defaultExpanded = true,
}: GraphWorkspacePanelSectionProps) {
	const [expanded, set] = useState(defaultExpanded);
	return (
		<section className="axc-graph-panel" data-grow={grow && expanded}>
			<Collapse
				motion={false}
				activeKey={expanded ? ['panel'] : []}
				onChange={(keys) => set((Array.isArray(keys) ? keys : [keys]).length > 0)}
			>
				<Collapse.Panel header={title} itemKey="panel">
					{children}
				</Collapse.Panel>
			</Collapse>
		</section>
	);
}
/** Render a standalone side panel, displaying empty content while children are absent. */
export function GraphWorkspaceSidePanel({ title, children, empty, className }: GraphWorkspaceSidePanelProps) {
	return (
		<Card className={'axc-graph-side ' + (className ?? '')} title={title} bordered={false}>
			{children ?? empty}
		</Card>
	);
}
