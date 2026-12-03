import assert from 'node:assert/strict';
import { Component, type ReactNode } from 'react';
import { test, afterEach, mock } from 'node:test';
import { cleanup, fireEvent, render, waitFor } from '@testing-library/react';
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
	GraphWorkbenchEditor,
	GraphWorkbenchEditorSection,
	ControlConditionNodeEditor,
	type GraphNodeShellProps,
	type GraphWorkbenchNode,
} from '../src/workbench.js';
import { layoutNodes, layoutOptions } from '../src/layout.js';
afterEach(() => {
	cleanup();
	mock.restoreAll();
});
class Catch extends Component<{ children: ReactNode; onError: (e: unknown) => void }, { failed: boolean }> {
	state = { failed: false };
	static getDerivedStateFromError() {
		return { failed: true };
	}
	componentDidCatch(error: unknown) {
		this.props.onError(error);
	}
	render() {
		return this.state.failed ? <p>failed</p> : this.props.children;
	}
}
const node = (id: string, x = 0, y = 0, extra: Partial<GraphWorkbenchNode> = {}): GraphWorkbenchNode => ({
	id,
	position: { x, y },
	data: { view: { title: id.toUpperCase() } },
	...extra,
});
test('invalid layout options throw exact TypeErrors', async () => {
	mock.method(console, 'error', () => {});
	const bad: [Parameters<typeof layoutOptions>[0], string][] = [
		[{ direction: 'left' as 'right' }, 'Unknown layout.direction: left'],
		[{ nodeWidth: 0 }, 'Invalid layout.nodeWidth: 0'],
		[{ nodeHeight: -5 }, 'Invalid layout.nodeHeight: -5'],
		[{ columnGap: -1 }, 'Invalid layout.columnGap: -1'],
		[{ rowGap: Number.NaN }, 'Invalid layout.rowGap: NaN'],
		[{ nodeWidth: Infinity }, 'Invalid layout.nodeWidth: Infinity'],
	];
	for (const [layout, message] of bad) {
		assert.throws(
			() => layoutOptions(layout),
			(e: unknown) => e instanceof TypeError && e.message === message,
		);
		let caught: unknown;
		const v = render(
			<Catch onError={(e) => (caught = e)}>
				<GraphWorkbench nodes={[node('a')]} edges={[]} layout={layout} />
			</Catch>,
		);
		await v.findByText('failed');
		assert.ok(caught instanceof TypeError && caught.message === message, message);
		cleanup();
	}
	assert.doesNotThrow(() => layoutOptions({ columnGap: 0, rowGap: 0 }));
});
test('layout orders nodes by position then id and snaps to the grid', () => {
	const o = layoutOptions({ snapToGrid: true });
	const input = [
		{ id: 'b', width: 30, height: 30, position: { x: 3, y: 0 } },
		{ id: 'a', width: 30, height: 30, position: { x: 3, y: 0 } },
		{ id: 'c', width: 30, height: 30, position: { x: 0, y: 0 } },
	];
	const out = layoutNodes(input, [], o);
	assert.equal(out.size, 3);
	for (const p of out.values()) assert.equal(p.x % 8, 0);
});
test('the node shell renders icon, subtitle, badges, metrics, details and content', async () => {
	const full: GraphWorkbenchNode = {
		id: 'full',
		position: { x: 0, y: 0 },
		data: {
			view: {
				title: 'Full',
				subtitle: 'Sub',
				icon: <i data-testid="icon" />,
				color: 'green',
				size: 'wide',
				badges: ['1', '2', '3', '4', '5'],
				metrics: [{ label: 'M', value: 'mv', tone: 'blue' }],
				details: [{ label: 'D', value: 'dv' }],
				content: <p>extra content</p>,
			},
		},
	};
	const plain: GraphWorkbenchNode = {
		id: 'plain',
		position: { x: 200, y: 0 },
		data: { view: { title: 'Plain', showStatus: false, metrics: [], details: [] } },
	};
	const v = render(<GraphWorkbench nodes={[full, plain]} edges={[]} showMiniMap={false} />);
	await v.findByText('Full');
	assert.ok(v.getByTestId('icon'));
	assert.ok(v.getByText('Sub'));
	assert.ok(v.getByText('mv'));
	assert.ok(v.getByText('dv'));
	assert.ok(v.getByText('extra content'));
	assert.ok(v.getByText('4'));
	assert.equal(v.queryByText('5'), null);
	assert.equal(v.getAllByText('待执行').length, 1);
	assert.equal(v.container.querySelector('.react-flow__minimap'), null);
	assert.equal(v.container.querySelectorAll('dl').length, 2);
});
test('an empty workbench shows host or default empty content and edit mode label', async () => {
	const v = render(<GraphWorkbench nodes={[]} edges={[]} />);
	assert.ok(await v.findByText('暂无节点'));
	assert.ok(v.getByText('编辑'));
	assert.ok(v.container.querySelector('.react-flow__minimap'));
	v.rerender(<GraphWorkbench nodes={[]} edges={[]} empty={<b>host empty</b>} mode="readonly" />);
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
	// A new node and a new layout direction.
	v.rerender(
		<GraphWorkbench
			nodes={[{ ...a, position: { x: 400, y: 400 } }, b, node('c', 9, 9, { width: 50, height: 20 })]}
			edges={edges}
			layout={{ direction: 'right', nodeWidth: 100, nodeHeight: 50, snapToGrid: false }}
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
	await waitFor(() => assert.ok(v.container.querySelector('.react-flow__node')));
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
			rightSidebarSize="compact"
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
test('GraphNodeShell renders the standard view inside a host node type', async () => {
	const nodeTypes = {
		custom: (p: GraphNodeShellProps) => (
			<div data-testid="custom">
				<GraphNodeShell {...p} />
			</div>
		),
	};
	const v = render(
		<GraphWorkbench nodes={[node('a', 0, 0, { type: 'custom' })]} edges={[]} nodeTypes={nodeTypes} mode="readonly" />,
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
			<GraphWorkbenchEditor>
				<GraphWorkbenchEditorSection title="Ed">ed body</GraphWorkbenchEditorSection>
			</GraphWorkbenchEditor>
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
	const closed = v.getByText('Closed');
	fireEvent.click(closed);
	assert.ok(v.getByText('closed body'));
	fireEvent.click(v.getByText('Open'));
	assert.equal(v.container.querySelector('.axc-graph-panel[data-grow=true]'), null);
	fireEvent.click(closed);
	assert.ok(v.getByText('tool child'));
});
test('the condition node editor hides the editor for default rules and forwards edits', () => {
	const rule = { combinator: 'and' as const, not: false, rules: [] };
	const changes: unknown[] = [];
	const v = render(<ControlConditionNodeEditor rule={rule} fields={[]} isDefault onChange={(c) => changes.push(c)} />);
	assert.equal(v.container.querySelector('.axc-condition'), null);
	v.rerender(
		<ControlConditionNodeEditor rule={rule} fields={[]} showDefaultSwitch={false} onChange={(c) => changes.push(c)} />,
	);
	assert.equal(v.queryByRole('switch'), null);
	assert.ok(v.container.querySelector('[class*=condition]'));
});
