// Engine-free graph entry: relation data parsing and the workspace layout primitives. RelationGraph lives in
// `@axclogo/uikit/graph/relation` (needs @antv/g6) and GraphWorkbench in `@axclogo/uikit/graph/workbench`
// (needs @xyflow/react and @dagrejs/dagre), so a host bundles only the engine it mounts.
export * from './core/index.js';
export type {
	GraphWorkspaceCanvasProps,
	GraphWorkspaceInspectorProps,
	GraphWorkspaceInspectorSectionProps,
	GraphWorkspacePanelSectionProps,
	GraphWorkspaceProps,
	GraphWorkspaceSidePanelProps,
	GraphWorkspaceToolbarProps,
} from './types.js';
export * from './workspace.js';
