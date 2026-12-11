import { useId, useState } from 'react';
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
/** Append a host class after the package class. */
function classes(base: string, host: string | undefined) {
	return host ? base + ' ' + host : base;
}
/** Compose a canvas with optional sidebars. An explicitly empty sidebar retains its column. */
export function GraphWorkspace({
	children,
	className,
	toolbar,
	leftSidebar,
	rightSidebar,
	sidebarSize,
	...html
}: GraphWorkspaceProps) {
	return (
		<div {...html} className={classes('axc-graph', className)} data-sidebar-size={sidebarSize}>
			{toolbar}
			<div className="axc-graph-main" data-left={leftSidebar !== undefined} data-right={rightSidebar !== undefined}>
				{leftSidebar !== undefined && <aside>{leftSidebar}</aside>}
				{children}
				{rightSidebar !== undefined && <aside>{rightSidebar}</aside>}
			</div>
		</div>
	);
}
/** Render the common toolbar with host title and actions, forwarding native attributes to its `header`. */
export function GraphWorkspaceToolbar({ title, className, children, ...html }: GraphWorkspaceToolbarProps) {
	return (
		<header {...html} className={classes('axc-graph-toolbar', className)}>
			<Typography.Text strong>{title}</Typography.Text>
			{children}
		</header>
	);
}
/** Render the grid's canvas item and forward native section attributes. */
export function GraphWorkspaceCanvas({ className, ...props }: GraphWorkspaceCanvasProps) {
	return <section {...props} className={classes('axc-graph-canvas', className)} />;
}
/** Group inspector content in a scrollable sidebar, forwarding native attributes to its `div`. */
export function GraphWorkspaceInspector({ className, ...html }: GraphWorkspaceInspectorProps) {
	return <div {...html} className={classes('axc-graph-inspector', className)} />;
}
/** Display a titled inspector section, forwarding native attributes to its `section`. */
export function GraphWorkspaceInspectorSection({
	title,
	className,
	children,
	...html
}: GraphWorkspaceInspectorSectionProps) {
	return (
		<section {...html} className={classes('axc-graph-section', className)}>
			{title && <Typography.Text strong>{title}</Typography.Text>}
			{children}
		</section>
	);
}
/**
 * Render an independently collapsible panel; defaultExpanded is read on mount. Native attributes are forwarded to
 * its `section`.
 */
export function GraphWorkspacePanelSection({
	title,
	children,
	grow,
	defaultExpanded = true,
	className,
	...html
}: GraphWorkspacePanelSectionProps) {
	const [expanded, set] = useState(defaultExpanded);
	const itemKey = useId();
	return (
		<section {...html} className={classes('axc-graph-panel', className)} data-grow={grow && expanded}>
			<Collapse
				motion={false}
				activeKey={expanded ? [itemKey] : []}
				onChange={(keys) => set((Array.isArray(keys) ? keys : [keys]).length > 0)}
			>
				<Collapse.Panel header={title} itemKey={itemKey}>
					{children}
				</Collapse.Panel>
			</Collapse>
		</section>
	);
}
/**
 * Render a standalone Semi Card side panel showing `empty` while children are absent. Native attributes are
 * forwarded to the Card root.
 */
export function GraphWorkspaceSidePanel({ title, children, empty, className, ...html }: GraphWorkspaceSidePanelProps) {
	return (
		<Card {...html} className={classes('axc-graph-side', className)} title={title} bordered={false}>
			{children ?? empty}
		</Card>
	);
}
