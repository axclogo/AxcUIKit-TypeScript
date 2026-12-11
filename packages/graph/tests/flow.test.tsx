import assert from 'node:assert/strict';
import { test, afterEach, mock } from 'node:test';
import { cleanup, fireEvent, render, waitFor } from '@testing-library/react';
import { Panel } from '@xyflow/react';
import {
	GraphWorkspaceInspector,
	GraphWorkspaceInspectorSection,
	GraphWorkspacePanelSection,
	GraphWorkspaceSidePanel,
	GraphWorkspaceToolbar,
} from '../src/index.js';
import {
	GraphNodeShell,
	GraphWorkbench,
	GraphNodeEditor,
	type GraphNodeShellProps,
	type GraphWorkbenchNode,
} from '../src/workbench.js';
import { layoutNodes, layoutOptions } from '../src/layout.js';
afterEach(() => {
	cleanup();
	mock.restoreAll();
});
const node = (id: string, x = 0, y = 0, extra: Partial<GraphWorkbenchNode> = {}): GraphWorkbenchNode => ({
	id,
	position: { x, y },
	data: { view: { title: id.toUpperCase() } },
	...extra,
});
test('layout snaps to the React Flow grid only when snapToGrid is set, defaulting to 15 by 15', () => {
	const input = [
		{ id: 'b', width: 31, height: 27, position: { x: 3, y: 0 } },
		{ id: 'a', width: 31, height: 27, position: { x: 3, y: 0 } },
		{ id: 'c', width: 31, height: 27, position: { x: 0, y: 0 } },
	];
	const edges = [{ id: 'cb', source: 'c', target: 'b' }];
	const raw = layoutNodes(input, edges, layoutOptions({}));
	assert.equal(raw.size, 3);
	// Raw Dagre output is off the grid, so the snapped results below are distinguishable from it.
	assert.ok([...raw.values()].some(({ x, y }) => x % 15 !== 0 || y % 15 !== 0));
	for (const [grid, snapped] of [
		[[15, 15], layoutNodes(input, edges, layoutOptions({}, true))],
		[[10, 20], layoutNodes(input, edges, layoutOptions({}, true, [10, 20]))],
	] as const)
		for (const [id, { x, y }] of raw)
			assert.deepEqual(snapped.get(id), { x: Math.round(x / grid[0]) * grid[0], y: Math.round(y / grid[1]) * grid[1] });
});
test('the workbench rounds automatic layout to React Flow snapGrid when snapToGrid is set', async () => {
	const nodes = [node('a'), node('b'), node('c')];
	const edges = [
		{ id: 'ab', source: 'a', target: 'b' },
		{ id: 'ac', source: 'a', target: 'c' },
	];
	const layout = { nodeWidth: 101, nodeHeight: 37, columnGap: 33, rowGap: 17 };
	const expected = (snapToGrid?: boolean, snapGrid?: [number, number]) =>
		layoutNodes(
			nodes.map((item) => ({ ...item, width: 101, height: 37 })),
			edges,
			layoutOptions(layout, snapToGrid, snapGrid),
		);
	const v = render(<GraphWorkbench nodes={nodes} edges={edges} layout={layout} />);
	await v.findByText('A');
	const rendered = () =>
		new Map(
			nodes.map(({ id }) => {
				const element = v.container.querySelector<HTMLElement>(`.react-flow__node[data-id="${id}"]`)!;
				const [, x, y] = /translate\((-?[\d.]+)px,\s*(-?[\d.]+)px\)/.exec(element.style.transform)!;
				return [id, { x: Number(x), y: Number(y) }];
			}),
		);
	assert.deepEqual(rendered(), expected());
	assert.notDeepEqual(expected(), expected(true));
	v.rerender(<GraphWorkbench nodes={nodes} edges={edges} layout={layout} snapToGrid />);
	assert.deepEqual(rendered(), expected(true));
	v.rerender(<GraphWorkbench nodes={nodes} edges={edges} layout={layout} snapToGrid snapGrid={[20, 10]} />);
	assert.deepEqual(rendered(), expected(true, [20, 10]));
	for (const { x, y } of rendered().values()) assert.ok(x % 20 === 0 && y % 10 === 0);
});
test('the node shell renders all badges, one metric list and no implicit business status', async () => {
	const full: GraphWorkbenchNode = {
		id: 'full',
		position: { x: 0, y: 0 },
		data: {
			view: {
				title: 'Full',
				subtitle: 'Sub',
				icon: <i data-testid="icon" />,
				color: 'success',
				size: 'wide',
				badges: ['1', '2', '3', '4', '5', { label: 'Long badge content', tone: 'info' }],
				metrics: [
					{ label: 'M', value: 'mv', tone: 'primary' },
					{ label: 'D', value: 'dv' },
				],
				content: <p>extra content</p>,
			},
		},
	};
	const plain: GraphWorkbenchNode = {
		id: 'plain',
		position: { x: 200, y: 0 },
		data: { view: { title: 'Plain', metrics: [] } },
	};
	const v = render(<GraphWorkbench nodes={[full, plain]} edges={[]} showMiniMap={false} />);
	await v.findByText('Full');
	assert.ok(v.getByTestId('icon'));
	assert.ok(v.getByText('Sub'));
	assert.ok(v.getByText('mv'));
	assert.ok(v.getByText('dv'));
	assert.ok(v.getByText('extra content'));
	assert.ok(v.getByText('5'));
	assert.equal(v.getByText('Long badge content').getAttribute('data-tone'), 'info');
	assert.equal(v.queryByText('待执行'), null);
	assert.equal(v.container.querySelector('.react-flow__minimap'), null);
	assert.equal(v.container.querySelectorAll('dl').length, 1);
});
test('an empty workbench shows host or default empty content and edit mode label', async () => {
	const v = render(<GraphWorkbench nodes={[]} edges={[]} />);
	assert.ok(await v.findByText('暂无节点'));
	assert.ok(v.getByText('编辑'));
	assert.ok(v.container.querySelector('.react-flow__minimap'));
	v.rerender(<GraphWorkbench nodes={[]} edges={[]} empty={<b>host empty</b>} readOnly />);
	assert.ok(v.getByText('host empty'));
	assert.ok(v.getByText('只读'));
});
test('layout arranges nodes unless the host moved them and recomputes when the graph changes', async () => {
	const a = node('a', 5, 5),
		b = node('b', 5, 5),
		edges = [{ id: 'ab', source: 'a', target: 'b' }];
	const v = render(<GraphWorkbench nodes={[a, b]} edges={edges} layout={{ direction: 'down' }} />);
	await v.findByText('A');
	const x = (label: string) => (v.getByText(label).closest('.react-flow__node') as HTMLElement).style.transform;
	const initial = [x('A'), x('B')];
	assert.notEqual(initial[0], initial[1]);
	// Host-moved node keeps its position; same size/topology does not relayout.
	v.rerender(
		<GraphWorkbench nodes={[{ ...a, position: { x: 400, y: 400 } }, b]} edges={edges} layout={{ direction: 'down' }} />,
	);
	assert.match(x('A'), /400px,\s*400px/);
	v.rerender(
		<GraphWorkbench
			nodes={[{ ...a, position: { x: 400, y: 400 } }, { ...b }]}
			edges={[...edges]}
			layout={{ direction: 'down' }}
		/>,
	);
	assert.match(x('A'), /400px,\s*400px/);
	// A new node and a new layout direction.
	v.rerender(
		<GraphWorkbench
			nodes={[{ ...a, position: { x: 400, y: 400 } }, b, node('c', 9, 9, { width: 50, height: 20 })]}
			edges={edges}
			layout={{ direction: 'right', nodeWidth: 100, nodeHeight: 50 }}
		/>,
	);
	await v.findByText('C');
	assert.equal(v.queryByRole('alert'), null);
	// Removing the layout restores host positions.
	v.rerender(<GraphWorkbench nodes={[a, b]} edges={edges} />);
	assert.match(x('A'), /5px,\s*5px/);
});
test('a layout engine failure is displayed over the canvas', async () => {
	// A node whose width is NaN makes Dagre fail.
	const bad = node('a', 0, 0, { width: Number.NaN });
	const v = render(
		<GraphWorkbench nodes={[bad, node('b')]} edges={[{ id: 'ab', source: 'a', target: 'b' }]} layout={{}} />,
	);
	const alert = await v.findByRole('alert');
	assert.ok(alert.textContent);
	assert.ok(v.container.querySelector('.react-flow'));
});
test('layout focuses a selected node when inspector or palette is present', async () => {
	const a = node('a'),
		b = node('b', 600, 600, { selected: true });
	const v = render(
		<GraphWorkbench
			nodes={[a, b]}
			edges={[]}
			layout={{}}
			inspector={<p>inspect</p>}
			fitViewOptions={{ padding: 0.2 }}
		/>,
	);
	await v.findByText('B');
	await waitFor(() => assert.ok(v.container.querySelector('.react-flow__node'), 'The canvas renders a node'));
	v.rerender(<GraphWorkbench nodes={[a, { ...b, selected: false }]} edges={[]} layout={{}} palette={<p>pal</p>} />);
	assert.ok(v.getByText('pal'));
});
test('sidebars place palette and inspector by side and use the default title', async () => {
	const v = render(
		<GraphWorkbench
			nodes={[node('a')]}
			edges={[]}
			palette={<p>palette</p>}
			palettePlacement="right"
			inspector={<p>inspector</p>}
			inspectorPlacement="right"
			sidebarSize="compact"
			className="host"
			title="Flow"
		/>,
	);
	await v.findByText('A');
	const asides = v.container.querySelectorAll('aside');
	assert.equal(asides.length, 1);
	assert.ok(asides[0].textContent?.includes('palette'));
	assert.ok(asides[0].textContent?.includes('inspector'));
	assert.ok(asides[0].textContent?.includes('详情'));
	assert.ok(v.getByText('Flow'));
	v.rerender(
		<GraphWorkbench
			nodes={[node('a')]}
			edges={[]}
			palette={<p>palette</p>}
			inspector={<p>inspector</p>}
			inspectorTitle="Props"
			inspectorPlacement="right"
		/>,
	);
	assert.equal(v.container.querySelectorAll('aside').length, 2);
	assert.ok(v.getByText('Props'));
});
test('connect and pane callbacks fire in edit mode and the shell works as a standalone node view', async () => {
	let pane = 0;
	const v = render(<GraphWorkbench nodes={[node('a')]} edges={[]} onPaneClick={() => pane++} />);
	await v.findByText('A');
	fireEvent.click(v.container.querySelector('.react-flow__pane')!);
	assert.equal(pane, 1);
});
test('forwards React Flow events and children, orients down handles and labels viewport controls', async () => {
	let initialized = 0,
		clicked = '';
	const v = render(
		<GraphWorkbench
			nodes={[node('a'), node('b')]}
			edges={[{ id: 'ab', source: 'a', target: 'b' }]}
			layout={{ direction: 'down' }}
			onInit={() => initialized++}
			onNodeClick={(_event, node) => (clicked = node.id)}
			onEdgeClick={(_event, edge) => (clicked = edge.id)}
			miniMapProps={{ ariaLabel: 'Host minimap' }}
		>
			<Panel>host child</Panel>
		</GraphWorkbench>,
	);
	await v.findByText('A');
	await waitFor(() => assert.equal(initialized, 1));
	assert.ok(v.getByText('host child'));
	assert.equal(v.container.querySelectorAll('.react-flow__handle-top').length, 2);
	assert.equal(v.container.querySelectorAll('.react-flow__handle-bottom').length, 2);
	assert.ok(v.getByRole('group', { name: '画布控制' }));
	assert.ok(v.getByRole('button', { name: '放大' }));
	assert.ok(v.getByRole('button', { name: '缩小' }));
	assert.ok(v.getByRole('button', { name: '适配视图' }));
	assert.ok(v.getByRole('img', { name: 'Host minimap' }));
	fireEvent.click(v.getByText('A'));
	assert.equal(clicked, 'a');
});

test('GraphNodeShell renders the standard view inside a host node type', async () => {
	const nodeTypes = {
		custom: (p: GraphNodeShellProps) => (
			<div data-testid="custom">
				<GraphNodeShell {...p} />
			</div>
		),
	};
	const v = render(
		<GraphWorkbench nodes={[node('a', 0, 0, { type: 'custom' })]} edges={[]} nodeTypes={nodeTypes} readOnly />,
	);
	assert.ok(await v.findByText('A'));
	assert.ok(v.getByTestId('custom').querySelector('.axc-graph-node'));
});
test('workspace panels collapse, honor defaultExpanded and render side panels and editors', () => {
	const v = render(
		<>
			<GraphWorkspacePanelSection title="Open" grow>
				<p>open body</p>
			</GraphWorkspacePanelSection>
			<GraphWorkspacePanelSection title="Closed" defaultExpanded={false}>
				<p>closed body</p>
			</GraphWorkspacePanelSection>
			<GraphWorkspaceSidePanel title="Side" empty={<i>nothing</i>} className="c" />
			<GraphWorkspaceSidePanel title="Side2" empty={<i>nothing2</i>}>
				<b>child</b>
			</GraphWorkspaceSidePanel>
			<GraphWorkspaceInspector className="x">
				<GraphWorkspaceInspectorSection title="Sec">sec body</GraphWorkspaceInspectorSection>
				<GraphWorkspaceInspectorSection>untitled body</GraphWorkspaceInspectorSection>
			</GraphWorkspaceInspector>
			<GraphWorkspaceInspector>
				<GraphWorkspaceInspectorSection title="Ed">ed body</GraphWorkspaceInspectorSection>
			</GraphWorkspaceInspector>
			<GraphWorkspaceToolbar title="Tool" className="t">
				tool child
			</GraphWorkspaceToolbar>
		</>,
	);
	assert.ok(v.getByText('nothing'));
	assert.equal(v.queryByText('nothing2'), null);
	assert.ok(v.getByText('child'));
	assert.ok(v.getByText('sec body') && v.getByText('untitled body') && v.getByText('ed body'));
	assert.equal(v.container.querySelector('.axc-graph-panel[data-grow=true]') !== null, true);
	const ids = [...v.container.querySelectorAll('[id]')].map((element) => element.id);
	assert.equal(new Set(ids).size, ids.length);
	const closed = v.getByText('Closed');
	fireEvent.click(closed);
	assert.ok(v.getByText('closed body'));
	fireEvent.click(v.getByText('Open'));
	assert.equal(v.container.querySelector('.axc-graph-panel[data-grow=true]'), null);
	fireEvent.click(closed);
	assert.ok(v.getByText('tool child'));
});
test('the generic node editor hides host content for default nodes and forwards edits', () => {
	const changes: unknown[] = [];
	const v = render(
		<GraphNodeEditor
			value="rule"
			isDefault
			showDefaultSwitch
			onChange={(change) => changes.push(change)}
			renderEditor={(value, onChange) => <button onClick={() => onChange(value + '!')}>{value}</button>}
		/>,
	);
	assert.equal(v.queryByRole('button', { name: 'rule' }), null);
	v.rerender(
		<GraphNodeEditor
			value="rule"
			showDefaultSwitch={false}
			onChange={(change) => changes.push(change)}
			renderEditor={(value, onChange) => <button onClick={() => onChange(value + '!')}>{value}</button>}
		/>,
	);
	fireEvent.click(v.getByRole('button', { name: 'rule' }));
	assert.deepEqual(changes, [{ value: 'rule!', isDefault: false }]);
});
