# Graphs

Each canvas has its own entry, so a host bundles and installs only the engine it mounts. Load `@axclogo/uikit/graph/styles.css` with any of them.

| Entry                            | Exports                                                                                                                                                                                                    | Peers                             |
| -------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------- |
| `@axclogo/uikit/graph/relation`  | `RelationGraph`, its prop types and the data types they reference (`RelationGraphInput`, `RelationGraphRecord`, `RelationGraphId`, `RelationGraphNode`, `RelationGraphRelation`, `RelationGraphSelection`) | `@antv/g6`                        |
| `@axclogo/uikit/graph/workbench` | `GraphWorkbench`, `GraphNodeShell`, `GraphNodeEditor` and their types                                                                                                                                      | `@xyflow/react`, `@dagrejs/dagre` |
| `@axclogo/uikit/graph`           | Workspace layout primitives (`GraphWorkspace*`) and the relation parser                                                                                                                                    | none                              |
| `@axclogo/uikit/graph/core`      | React-free relation parsing                                                                                                                                                                                | none                              |

Bundlers resolve dynamic imports at build time, so importing an entry needs its peers installed even before a canvas mounts; the other entries never reference them. See the [component reference](api/index.api.md), [relation reference](api/relation.api.md), [workbench reference](api/workbench.api.md) and [core reference](api/core.api.md).

```sh
npm install @antv/g6@^5.1.1
npm install @xyflow/react@12.11.1 @dagrejs/dagre@3.1.4
```

Controls, panels and text come from Semi UI 2.79.0 (`@douyinfe/semi-ui`, `@douyinfe/semi-icons`) on React 18. The root `.axc-graph` has an automatic height with a `480px` minimum and does not assume a host viewport height. Override `--axc-graph-height` and `--axc-graph-min-height`, or set `height`/`minHeight` through `className` (or `style` on RelationGraph and `GraphWorkspace`), to fit the host layout. For GraphWorkbench also import `@xyflow/react/dist/style.css`. `GraphNodeEditor` is generic and has no condition-package dependency.

## RelationGraph

Pass records, JSON text containing a record array, or a table with named columns and positional rows. Each record requires `id`, `name`, `related_id` and `relation_type`; `color` is optional. The last two relation fields are both null for a node-only declaration. Names and IDs must identify real nodes. Color is a six-digit hex color or null.

The protocol is **not** limited to five columns. Table column order is arbitrary, row width must match the supplied header, and every additional column is preserved in `node.data` or `relation.data`. Repeated declarations of one node merge their additional fields while retaining first declaration order. Numeric IDs are canonicalized to strings; nodes and relations otherwise retain source declaration order.

```tsx
import { useState } from 'react';
import { RelationGraph, type RelationGraphProps, type RelationGraphSelection } from '@axclogo/uikit/graph/relation';
import '@axclogo/uikit/graph/styles.css';

const props: RelationGraphProps = {
	data: [
		{ id: 'a', name: 'A', related_id: 'b', relation_type: 'links', owner: 'Ada' },
		{ id: 'b', name: 'B', related_id: null, relation_type: null, owner: 'Grace' },
	],
	selected: null,
	layout: { type: 'dagre', direction: 'LR' },
};
export function Diagram() {
	const [selected, setSelected] = useState<RelationGraphSelection | null>(null);
	return <RelationGraph {...props} selected={selected} onSelectionChange={setSelected} />;
}
```

`normalizeRelationGraph(input: unknown): RelationGraphModel` validates external data. `RelationGraphDataError` extends `UIKitError` from `@axclogo/uikit/shared`; its `issues` array is the sole structured payload. The first issue is also available through `code`, `path` and `params`, with `path` using the shared `IssuePath` array shape and codes using camelCase. Hosts branch on `code`, not on the debug `message` or localized canvas text.

```ts
import { normalizeRelationGraph, RelationGraphDataError } from '@axclogo/uikit/graph/core';

try {
	normalizeRelationGraph(input);
} catch (error) {
	if (error instanceof RelationGraphDataError) {
		console.log(error.issues); // [{ code, path, params? }]
	}
}
```

Parallel relation types, cycles, self-loops and isolated nodes are valid. Use `relationGraphRelationKey(source, target, type)` to address a relation, including when values contain delimiters. Controlled selection uses `selected` and `onSelectionChange(next)`; clearing selects null. Node and relation resolvers supply presentation and receive preserved host data. Invalid data or renderer failure is visible in the canvas. Typed settings are trusted as given; only relation data is validated.

`visual` configures padding, default card size, card corner radius (`cardRadius`, default 8), viewport animation duration, parallel-edge distance and label font sizes. `className` and `style` apply to the root `.axc-graph` region.

Node and relation views also accept `style`, typed as G6 `NodeData['style']` and `EdgeData['style']`. It is merged last over the style computed from the other view fields, the theme and `visual`, so a host can change any G6 attribute (for example `radius`, `shadowBlur` or `lineDash`) without a new library prop. Node positions stay owned by the layout and dragging, and the selected state still draws its highlight on top:

```tsx
<RelationGraph
	data={data}
	selected={selected}
	onSelectionChange={setSelected}
	visual={{ cardRadius: 4 }}
	resolveNodeView={(node) => ({ shape: 'card', style: node.data.pinned ? { shadowBlur: 12 } : undefined })}
	resolveRelationView={() => ({ style: { lineDash: [2, 2] } })}
/>
```

`graphRef` receives the mounted G6 instance and null after disposal; `onGraphReady` runs after the first render of each instance. The installed G6 runtime is loaded without an exact-version runtime throw; the declared peer version remains the tested version.

The focused graph supports `+`/`-` zoom, `0` or `F` fit, and `Escape` to clear its selection. Escape does not listen on `document` and is ignored inside editable controls.

## GraphWorkbench

Use React Flow nodes, edges and change callbacks. The host owns both arrays and applies edits. `readOnly` disables dragging, connecting, reconnecting and keyboard deletion while retaining inspection, pan and zoom; edges are drawn exactly as in edit mode. A custom node uses `GraphNodeShell`, which keeps its handles in read-only as hidden edge anchors (React Flow draws an edge only between handles, so a custom node renderer must always render its handles too); editor sections, palette and inspector content are slots. React Flow props, events and `children` pass through to the canvas, including `onInit`, `onEdgeClick`, `onReconnect`, connection events and `ariaLabelConfig`.

Supplied node positions remain authoritative when layout is omitted. A layout object opts into Dagre. Directions right/down map to LR/TB and to left/right or top/bottom handles. In LR, `columnGap` is rank separation and `rowGap` is node separation; in TB these roles switch. Subtract half each node's dimensions from Dagre's center coordinates for React Flow. Topology, dimensions or layout changes trigger layout; manual coordinate changes alone do not. Layout results are derived during render without a hidden coordinate cache or render-phase state updates. Without React Flow's `snapToGrid` prop the Dagre coordinates are used unrounded. With `snapToGrid`, automatic layout positions are rounded to React Flow's `snapGrid` (React Flow's default is 15 by 15), the same grid React Flow uses for dragging.

Duplicate node or edge IDs and missing endpoints stop the canvas and show the offending ID. Correcting the graph data restores the canvas. If Dagre fails, the workbench displays the layout error, retains supplied positions and offers retry. Reconnecting is enabled only when `onReconnect` is supplied and `readOnly` is false.

```tsx
import { useState } from 'react';
import { addEdge, applyEdgeChanges, applyNodeChanges, reconnectEdge } from '@xyflow/react';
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
			onReconnect={(oldEdge, connection) => setEdges((current) => reconnectEdge(oldEdge, connection, current))}
		/>
	);
}
```

The standard node has no implicit business status. `status` is explicit host content, all `badges` wrap without truncation and accept an optional semantic `tone`, and `metrics` is the single label/value list. Viewport controls have localized accessible names and keyboard focus; the minimap has an accessible name overridable through `miniMapProps`. React Flow keyboard node navigation stays enabled, and the canvas supports `+`/`-` zoom and `0` fit.

`GraphNodeEditor` composes any host editor and optionally emits a default-node switch without importing a business condition package. Its `className`, `style` and native attributes go to its root `section`:

```tsx
<GraphNodeEditor
	value={rule}
	isDefault={isDefault}
	showDefaultSwitch
	onChange={({ value, isDefault }) => {
		setRule(value);
		setIsDefault(isDefault);
	}}
	renderEditor={(value, onChange) => <HostConditionEditor value={value} onChange={onChange} />}
/>
```

Sidebar commands are plain Semi buttons placed in the `palette` or `inspector` slot, so they keep every Semi `Button` prop:

```tsx
import { Button, Space } from '@douyinfe/semi-ui';

<GraphWorkbench
	nodes={nodes}
	edges={edges}
	palettePlacement="right"
	palette={
		<Space vertical align="start">
			<Button size="small" onClick={addNode}>
				添加节点
			</Button>
			<Button size="small" disabled={!selectedNode} onClick={removeNode}>
				删除节点
			</Button>
		</Space>
	}
/>;
```

## Public props

| Surface                      | Supported API                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| ---------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| RelationGraph                | data, className, style, empty, fitViewMinZoom, inspector, inspectorTitle, sidebarSize, layout, nodeDraggable, selected, selectionMode, onSelectionChange, resolveNodeView, resolveRelationView, searchPlaceholder, showToolbar, straightEdges, title, toolbar, visual, zoomRange, graphRef and onGraphReady. Pass `selected={null}` for no selection.                                                                                                                                                                                                                                                 |
| Relation data and appearance | force, circular, concentric and dagre layouts. Force accepts chargeStrength, iterations, linkDistance and nodeSpacing; circular and concentric accept nodeSpacing; Dagre accepts direction, nodeGap and rankGap. `visual` accepts padding, cardSize, cardRadius, animationDuration, parallelEdgeDistance, nodeFontSize and relationFontSize. Node views accept fill, highlight, iconText, label alignment/lines/placement, ribbon, shape, size, subtitle, tone, color and a G6 `style` pass-through. Relation views accept color, dashed, directed, label, tone, width and a G6 `style` pass-through. |
| GraphWorkbench               | Controlled nodes/edges and change callbacks, nodeTypes, readOnly, layout, className, title, toolbar, empty, palette, inspector, inspectorTitle, palettePlacement, inspectorPlacement, sidebarSize, fitViewOptions, showMiniMap, miniMapProps, showControls and children. Other React Flow props/events pass through; `snapToGrid`/`snapGrid` also round automatic layout.                                                                                                                                                                                                                             |
| Workbench geometry           | direction, nodeWidth, nodeHeight, columnGap and rowGap. Node view data accepts title, subtitle, icon, color, status, badges, size, metrics and content. `size` picks a width: `compact` 180px, `normal` 218px, `wide` 300px and `hub` 318px; `--axc-graph-node-width` changes the `normal` width. RelationGraph canvas card radius is set only through `visual.cardRadius`.                                                                                                                                                                                                                           |
| Workspace                    | GraphWorkspace, GraphWorkspaceToolbar, GraphWorkspaceCanvas, GraphWorkspaceSidePanel, GraphWorkspacePanelSection, GraphWorkspaceInspector and GraphWorkspaceInspectorSection. Each accepts `className`, `style` and native HTML attributes on its root element (the Semi Card root for side panels); the host class follows the package class. An undefined sidebar omits its column; null preserves its space. `sidebarSize='compact'` is narrower than `default` for both sides. Panel sections are Semi Collapse panels; side panels are Semi Cards.                                               |
| Editor helpers               | GraphNodeShell and generic GraphNodeEditor (value, onChange, renderEditor, title, isDefault, showDefaultSwitch, defaultLabel, plus `className`, `style` and native attributes on its root section). Sidebar commands are host Semi buttons in a sidebar slot.                                                                                                                                                                                                                                                                                                                                         |

## Engines, styling and verification

G6 5.1.1, React Flow 12.11.1 and Dagre 3.1.4 are the declared optional peers and development fixtures. RelationGraph loads G6 dynamically. GraphWorkbench uses React Flow and synchronous Dagre. Import React Flow's base stylesheet once when using the workbench and the UIKit graph stylesheet for layout.

Canvas, node and React Flow colors read Semi CSS variables (`--semi-color-*`), so both canvases follow Semi dark mode (`body[theme-mode="dark"]`). RelationGraph restyles its existing canvas when `theme-mode` changes, keeping node positions, zoom and selection. The package does not override `.semi-*` classes. Supported style adjustments are listed in [Style variables](#style-variables); other stylesheet values are internal. Semantic tones are `primary`, `info`, `success`, `warning`, `danger` and `neutral`; `primary` follows the Semi theme rather than a literal blue. Viewport animation defaults to 180ms; set `visual.animationDuration` to change it (0 moves the viewport at once). System settings do not change it.

Run the package checks with:

```sh
npm run test:graph
npm run build
node scripts/check-table-graph-build.mjs
npm run test:relation-build
node packages/graph/tests/browser-check.mjs
```

The browser check mounts the real components and verifies canvas startup, selection/search, scoped Escape, keyboard zoom, LR/TB handles, readonly behavior, React Flow children, all badges, drag/connect/reconnect, controls, minimap, motion that ignores the system setting, dark mode and a narrow viewport. Set `PLAYWRIGHT_CHANNEL` when a specific installed Chromium channel is required and `GRAPH_SCREENSHOT` to choose the screenshot path.

<!-- css-variables:start -->

## Style variables

These are the only supported style adjustments. Set them on the component, an ancestor or `:root`; each default is the `var()` fallback where the package reads it, and Semi tokens in a default follow the host theme. Other classes and values are internal and may change. Generated from `scripts/style-contract.mjs` by `npm run css-variables`.

| Variable                        | Default                            | Adjusts                                                 |
| ------------------------------- | ---------------------------------- | ------------------------------------------------------- |
| `--axc-graph-height`            | `auto`                             | Height of the graph workspace.                          |
| `--axc-graph-min-height`        | `480px`                            | Minimum height of the graph workspace.                  |
| `--axc-graph-radius`            | `var(--semi-border-radius-large)`  | Corner radius of the workspace frame.                   |
| `--axc-graph-border-color`      | `var(--semi-color-border)`         | Border color of the frame, toolbar, sidebars and nodes. |
| `--axc-graph-background`        | `var(--semi-color-bg-1)`           | Workspace background.                                   |
| `--axc-graph-header-background` | `var(--semi-color-bg-0)`           | Toolbar background.                                     |
| `--axc-graph-node-width`        | `218px`                            | Width of a workbench node of the default size.          |
| `--axc-graph-node-radius`       | `var(--semi-border-radius-medium)` | Corner radius of workbench nodes.                       |

<!-- css-variables:end -->
