# Graphs

Each canvas has its own entry, so a host bundles and installs only the engine it mounts. Load `@axclogo/uikit/graph/styles.css` with any of them.

| Entry                                                                                                                                                                                                                                                                                                                                               | Exports                                                                                                                                                                      | Peers                             |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------- |
| `@axclogo/uikit/graph/relation`                                                                                                                                                                                                                                                                                                                     | `RelationGraph` and its prop types                                                                                                                                           | `@antv/g6`                        |
| `@axclogo/uikit/graph/workbench`                                                                                                                                                                                                                                                                                                                    | `GraphWorkbench`, `GraphNodeShell`, `GraphWorkbenchEditor`, `GraphWorkbenchEditorSection`, `GraphWorkbenchRightSidebarToolbar`, `ControlConditionNodeEditor` and their types | `@xyflow/react`, `@dagrejs/dagre` |
| `@axclogo/uikit/graph`                                                                                                                                                                                                                                                                                                                              | Workspace layout primitives (`GraphWorkspace*`) and the relation parser                                                                                                      | none                              |
| `@axclogo/uikit/graph/core`                                                                                                                                                                                                                                                                                                                         | React-free relation parsing                                                                                                                                                  | none                              |
| Bundlers resolve dynamic imports at build time, so importing an entry needs its peers installed even before a canvas mounts; the other entries never reference them. See the [component reference](api/index.api.md), [relation reference](api/relation.api.md), [workbench reference](api/workbench.api.md) and [core reference](api/core.api.md). |
| Install the peer for each canvas you mount:                                                                                                                                                                                                                                                                                                         |

```sh
npm install @antv/g6@5.1.1                         # RelationGraph
npm install @xyflow/react@12.11.1 @dagrejs/dagre@3.1.4  # GraphWorkbench
```

Controls, panels and text come from Semi UI 2.79.0 (`@douyinfe/semi-ui`, `@douyinfe/semi-icons`) on React 18, and the interface text is Chinese. The root `.axc-graph` element is `calc(100vh - 132px)` high with a 620px minimum; override its height through `className` to fit the host layout. For GraphWorkbench also import `@xyflow/react/dist/style.css`. For the optional condition editor import `@axclogo/uikit/condition/styles.css`.

## RelationGraph

Pass records, JSON text containing a record array, or a table with named columns and positional rows. Each record contains `id`, `name`, `related_id` and `relation_type`, plus optional `color`. The last two relation fields are both null for a node-only declaration. Names and IDs must identify real nodes. Color is a six-digit hex color or null. Table column order is arbitrary; row width and the exact set of column names are checked.

```tsx
import { useState } from 'react';
import type { RelationGraphSelection } from '@axclogo/uikit/graph';
import { RelationGraph, type RelationGraphProps } from '@axclogo/uikit/graph/relation';
import '@axclogo/uikit/graph/styles.css';

const props: RelationGraphProps = {
	data: [
		{ id: 'a', name: 'A', related_id: 'b', relation_type: 'links' },
		{ id: 'b', name: 'B', related_id: null, relation_type: null },
	],
	selected: null,
	layout: { type: 'dagre', direction: 'LR' },
};
export function Diagram() {
	const [selected, setSelected] = useState<RelationGraphSelection | null>(null);
	return <RelationGraph {...props} selected={selected} onSelectionChange={setSelected} />;
}
```

`normalizeRelationGraph(input: unknown): RelationGraphModel` validates external data. It throws a data error for malformed input, conflicting declarations, missing endpoints or duplicate relations. Parallel relation types, cycles, self-loops and isolated nodes are valid. Normalization canonicalizes finite numeric IDs to strings as specified by the protocol. Use `relationGraphRelationKey(source, target, type)` to address a relation, including when values contain delimiters. Controlled selection uses `selected` and `onSelectionChange(next)`; clearing selects null. Node and relation resolvers supply presentation. Invalid data or renderer failure is visible in the canvas. Invalid component configuration throws TypeError.

## GraphWorkbench

Use React Flow nodes, edges and change callbacks. The host owns both arrays and applies edits. In readonly mode you can inspect a node, pan and zoom. Dragging nodes, creating connections and keyboard deletion are disabled, including for nodes that allow dragging or connections in edit mode. A custom node uses GraphNodeShell; editor sections, palette and inspector content are slots. Supplied node positions remain authoritative when layout is omitted. A layout object opts into Dagre. Directions right/down map to LR/TB. In LR, columnGap is rank separation and rowGap is node separation; in TB these roles switch. Subtract half each node's dimensions from Dagre's center coordinates for React Flow. Previous positions stabilize the ordering. Topology changes trigger layout, manual coordinate changes alone do not. Apply snapToGrid when configured. Duplicate node or edge IDs and missing endpoints stop the canvas and show the offending ID. Correcting the graph data restores the canvas. If Dagre fails on a valid graph, the workbench displays the layout error and keeps the supplied node positions.

```tsx
import { useState } from 'react';
import { addEdge, applyEdgeChanges, applyNodeChanges } from '@xyflow/react';
import { GraphWorkbench, type GraphWorkbenchNode, type GraphWorkbenchEdge } from '@axclogo/uikit/graph/workbench';
import '@xyflow/react/dist/style.css';
import '@axclogo/uikit/graph/styles.css';

export function DiagramEditor() {
	const [nodes, setNodes] = useState<GraphWorkbenchNode[]>([
		{ id: 'a', position: { x: 0, y: 0 }, data: { view: { title: 'Alpha' } } },
		{ id: 'b', position: { x: 280, y: 0 }, data: { view: { title: 'Beta' } } },
	]);
	const [edges, setEdges] = useState<GraphWorkbenchEdge[]>([]);
	return (
		<GraphWorkbench
			nodes={nodes}
			edges={edges}
			layout={{ direction: 'right' }}
			onNodesChange={(changes) => setNodes((current) => applyNodeChanges(changes, current))}
			onEdgesChange={(changes) => setEdges((current) => applyEdgeChanges(changes, current))}
			onConnect={(connection) => setEdges((current) => addEdge(connection, current))}
		/>
	);
}
```

## Public props

| Surface                      | Supported API                                                                                                                                                                                                                                                                                                                                                           |
| ---------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| RelationGraph                | data, className, empty, fitViewMinZoom, inspector, inspectorTitle, inspectorSize, layout, nodeDraggable, selected, selectionMode, onSelectionChange, resolveNodeView, resolveRelationView, searchPlaceholder, showToolbar, straightEdges, title, toolbar and zoomRange. Pass `selected={null}` for no selection.                                                        |
| Relation data and appearance | force, circular, concentric and dagre layouts. Force accepts chargeStrength, iterations, linkDistance and nodeSpacing; Dagre accepts direction, nodeGap and rankGap. Node views accept fill, highlight, iconText, label alignment/lines/placement, ribbon, shape, size, subtitle, tone and color. Relation views accept color, dashed, directed, label, tone and width. |
| GraphWorkbench               | nodes, edges, nodeTypes, mode, layout, className, title, toolbar, empty, palette, inspector, inspectorTitle, palettePlacement, inspectorPlacement, rightSidebarSize, fitViewOptions, showMiniMap, onNodesChange, onEdgesChange, onConnect, onNodeClick and onPaneClick.                                                                                                 |
| Workbench geometry           | direction, nodeWidth, nodeHeight, columnGap, rowGap and snapToGrid. Node view data accepts title, subtitle, icon, color, showStatus, badges, size, metrics, details and content.                                                                                                                                                                                        |
| Workspace                    | GraphWorkspace, GraphWorkspaceToolbar, GraphWorkspaceCanvas, GraphWorkspaceSidePanel, GraphWorkspacePanelSection, GraphWorkspaceInspector and GraphWorkspaceInspectorSection. An undefined sidebar omits its column; null preserves its space. Panel sections are Semi Collapse panels; side panels are Semi Cards.                                                     |
| Editor helpers               | GraphNodeShell, GraphWorkbenchEditor, GraphWorkbenchEditorSection, GraphWorkbenchRightSidebarToolbar (items with key/label/onClick) and ControlConditionNodeEditor (fields, rule, isDefault, showDefaultSwitch, maxLevels, onChange), which renders `AxcCondition` from `@axclogo/uikit/condition` below a Semi Switch for the default rule.                            |

## Engines and styling contract

G6 5.1.1, React Flow 12.11.1 and Dagre 3.1.4 are exact optional peers and development fixtures. RelationGraph loads G6 with dynamic import and checks the runtime version. GraphWorkbench uses React Flow and synchronous Dagre. Import React Flow's base stylesheet from the host once when using the workbench. Import the UIKit graph stylesheet for layout. Canvas, node and React Flow colors read Semi CSS variables (`--semi-color-*`), so both canvases follow Semi dark mode (`body[theme-mode="dark"]`). RelationGraph restyles its existing canvas when `theme-mode` changes, keeping node positions, zoom and selection.

The build probe loads G6, checks its version and runs a two-node Dagre layout from built ESM. Changes that depend on browser geometry need a browser check of canvas startup and teardown, G6 selection/search/zoom, React Flow drag/connect, inspector interaction, viewport fitting and LR/TB layout with real node dimensions.
