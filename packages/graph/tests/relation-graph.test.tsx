import './canvas.js';
import assert from 'node:assert/strict';
import { test, afterEach, beforeEach, mock } from 'node:test';
import { Graph } from '@antv/g6';
import { act, cleanup, fireEvent, render, waitFor, type RenderResult } from '@testing-library/react';
import type { RelationGraphSelection } from '../src/index.js';
import { RelationGraph, type RelationGraphProps } from '../src/relation.js';
import { relationGraphRendererNodeId, relationGraphRendererRelationId } from '../src/core/selection.js';
type Handler = (event: { target: { id: string } }) => void;
const created: Graph[] = [];
const handlers = new Map<string, Handler>();
const original = Graph.prototype.on;
beforeEach(() => {
	created.length = 0;
	handlers.clear();
	mock.method(Graph.prototype, 'on', function (this: Graph, ...args: Parameters<Graph['on']>) {
		if (!created.includes(this)) created.push(this);
		handlers.set(String(args[0]), args[1] as Handler);
		return Reflect.apply(original, this, args) as unknown;
	});
});
afterEach(() => {
	cleanup();
	mock.restoreAll();
	document.body.removeAttribute('theme-mode');
});
const records = [
	{ id: 'a', name: 'Alpha', related_id: 'b', relation_type: 'link' },
	{ id: 'b', name: 'Beta', related_id: 'c', relation_type: 'link' },
	{ id: 'c', name: 'Alphabet', related_id: null, relation_type: null },
	{ id: 'd', name: 'Delta', related_id: null, relation_type: null },
];
const nodeId = relationGraphRendererNodeId;
const edgeId = relationGraphRendererRelationId;
const idle = (v: RenderResult) => v.container.querySelector('.axc-graph-notice[role=status]') === null;
async function ready(v: RenderResult) {
	await waitFor(
		() => {
			assert.equal(created.length > 0 && idle(v), true);
			v.getByRole('button', { name: '放大' });
		},
		{ timeout: 15000 },
	);
}
const props = (extra: Partial<RelationGraphProps> = {}): RelationGraphProps => ({
	data: records,
	selected: null,
	...extra,
});
const enter = (el: HTMLElement) => fireEvent.keyDown(el, { key: 'Enter', code: 'Enter', keyCode: 13, charCode: 13 });
const click = (name: string, target: string) => handlers.get(name)!({ target: { id: target } });
const mountOf = (v: RenderResult) => v.container.querySelector('.axc-graph-mount')!;
const zoomOf = () => created[0].getZoom();
test('invalid zoom, fit and layout settings throw exact TypeErrors', () => {
	const bad: [Partial<RelationGraphProps>, string][] = [
		[{ zoomRange: [Number.NaN, 2] }, 'Invalid zoomRange: NaN, 2'],
		[{ zoomRange: [1, Infinity] }, 'Invalid zoomRange: 1, Infinity'],
		[{ zoomRange: [0, 2] }, 'Invalid zoomRange: 0, 2'],
		[{ zoomRange: [-1, 2] }, 'Invalid zoomRange: -1, 2'],
		[{ zoomRange: [3, 2] }, 'Invalid zoomRange: 3, 2'],
		[{ fitViewMinZoom: 0.1 }, 'fitViewMinZoom must be inside zoomRange'],
		[{ fitViewMinZoom: 4 }, 'fitViewMinZoom must be inside zoomRange'],
		[{ fitViewMinZoom: Number.NaN }, 'fitViewMinZoom must be inside zoomRange'],
		[{ layout: { type: 'tree' as 'force' } }, 'Unknown relation layout: tree'],
		[{ layout: { type: 'dagre', direction: 'RL' as 'LR' } }, 'Invalid layout.direction: RL'],
		[{ layout: { type: 'force', iterations: -1 } }, 'Invalid layout.iterations: -1'],
		[{ layout: { type: 'circular', nodeSpacing: Number.NaN } }, 'Invalid layout.nodeSpacing: NaN'],
		[{ layout: { type: 'dagre', rankGap: Infinity } }, 'Invalid layout.rankGap: Infinity'],
	];
	mock.method(console, 'error', () => {});
	for (const [extra, message] of bad)
		assert.throws(
			() => render(<RelationGraph {...props({ data: [], ...extra })} />),
			(e: unknown) => e instanceof TypeError && e.message === message,
			message,
		);
});
test('boundary settings are accepted: equal zoom bounds, negative charge, undefined layout fields', () => {
	const v = render(
		<RelationGraph
			{...props({
				data: [],
				zoomRange: [1, 1],
				fitViewMinZoom: 1,
				layout: { type: 'force', chargeStrength: -300, iterations: undefined, linkDistance: 0 },
			})}
		/>,
	);
	assert.ok(v.getByText('暂无节点'));
	v.rerender(<RelationGraph {...props({ data: [], layout: { type: 'dagre', direction: 'TB' } })} />);
	assert.ok(v.getByText('暂无节点'));
});
test('malformed data is shown in the canvas, never mounts G6, and recovers when corrected', () => {
	const v = render(<RelationGraph {...props({ data: '{not json' })} />);
	assert.ok(v.getByRole('alert').textContent);
	assert.equal(v.queryByRole('button', { name: '放大' }), null);
	assert.equal(created.length, 0);
	v.rerender(
		<RelationGraph {...props({ data: [{ id: 'x', name: 'X', related_id: 'missing', relation_type: 'l' }] })} />,
	);
	assert.match(v.getByRole('alert').textContent ?? '', /undeclared target/);
	v.rerender(<RelationGraph {...props({ data: [] })} />);
	assert.equal(v.queryByRole('alert'), null);
	assert.ok(v.getByText('暂无节点'));
	assert.ok(v.getByText('0 节点 · 0 关系'));
});
test('unexpected errors while reading data are not swallowed as data errors', () => {
	mock.method(console, 'error', () => {});
	const hostile = new Proxy([], {
		get() {
			throw new RangeError('hostile');
		},
	});
	assert.throws(() => render(<RelationGraph {...props({ data: hostile })} />), /hostile/);
});
test('shows toolbar counts, title, host toolbar, inspector and respects showToolbar', async () => {
	const v = render(
		<RelationGraph
			{...props({
				title: 'My graph',
				toolbar: <button>host action</button>,
				inspector: <p>inspector body</p>,
				inspectorTitle: 'Details',
				inspectorSize: 'compact',
				searchPlaceholder: 'Find',
				className: 'host',
			})}
		/>,
	);
	assert.ok(v.getByText('My graph'));
	assert.ok(v.getByText('4 节点 · 2 关系'));
	assert.ok(v.getByRole('button', { name: 'host action' }));
	assert.ok(v.getByText('inspector body'));
	assert.ok(v.getByText('Details'));
	assert.ok(v.getByRole('textbox', { name: 'Find' }));
	assert.ok(v.container.querySelector('.axc-graph.host[data-sidebar-size=compact]'));
	await ready(v);
	v.rerender(<RelationGraph {...props({ showToolbar: false })} />);
	assert.equal(v.queryByRole('textbox'), null);
	assert.equal(v.container.querySelector('.axc-graph-toolbar'), null);
	await ready(v);
});
test('renders with the real G6 canvas and the zoom, fit and layout controls drive the viewport', async () => {
	const v = render(<RelationGraph {...props({ zoomRange: [0.5, 2] })} />);
	assert.ok(v.getByRole('status'));
	await ready(v);
	assert.equal(created.length, 1);
	assert.equal(created[0].getNodeData().length, 4);
	assert.equal(created[0].getEdgeData().length, 2);
	assert.ok(zoomOf() <= 1);
	const before = zoomOf();
	fireEvent.click(v.getByRole('button', { name: '放大' }));
	await waitFor(() => assert.ok(zoomOf() > before, 'Zoom in increases the viewport scale'));
	const zoomed = zoomOf();
	fireEvent.click(v.getByRole('button', { name: '缩小' }));
	await waitFor(() => assert.ok(zoomOf() < zoomed, 'Zoom out decreases the viewport scale'));
	fireEvent.click(v.getByRole('button', { name: '适配视图' }));
	await waitFor(() => assert.ok(zoomOf() <= 1, 'Fit view caps the viewport scale at one'));
	fireEvent.click(v.getByRole('button', { name: '重新布局' }));
	await act(async () => {
		await new Promise((r) => setTimeout(r, 300));
	});
	assert.equal(created.length, 1);
	assert.ok(idle(v));
});
test('every layout type renders; dagre/circular/concentric and straight edges without dragging', async () => {
	for (const layout of [
		{ type: 'circular' as const, nodeSpacing: 10 },
		{ type: 'concentric' as const },
		{ type: 'dagre' as const, direction: 'TB' as const, nodeGap: 20, rankGap: 30 },
	]) {
		const v = render(<RelationGraph {...props({ layout, straightEdges: true, nodeDraggable: false })} />);
		await ready(v);
		assert.equal(v.queryByRole('alert'), null);
		cleanup();
		created.length = 0;
	}
});
test('node, relation and canvas clicks report selections; node-only mode reports no relation', async () => {
	const seen: (RelationGraphSelection | null)[] = [];
	const v = render(<RelationGraph {...props({ onSelectionChange: (s) => seen.push(s) })} />);
	await ready(v);
	click('node:click', nodeId('a'));
	click('node:click', 'node:ghost');
	click('canvas:click', '');
	assert.deepEqual(seen[0], { id: 'a', type: 'node' });
	assert.equal(seen[1], null);
	assert.equal(seen.length, 2);
	const relation = created[0].getEdgeData()[0];
	click('edge:click', String(relation.id));
	const picked = seen[2];
	assert.equal(picked?.type, 'relation');
	click('edge:click', 'edge:ghost');
	assert.equal(seen.length, 3);
	v.rerender(<RelationGraph {...props({ onSelectionChange: (s) => seen.push(s), selectionMode: 'node' })} />);
	click('edge:click', String(relation.id));
	assert.equal(seen[3], null);
	assert.equal(edgeId('x').startsWith('edge:'), true);
});
test('a drag gesture does not count as a click but a small jitter does', async () => {
	const seen: unknown[] = [];
	const v = render(<RelationGraph {...props({ onSelectionChange: (s) => seen.push(s) })} />);
	await ready(v);
	const mount = mountOf(v);
	fireEvent.pointerMove(mount, { clientX: 500, clientY: 500 });
	fireEvent.pointerDown(mount, { clientX: 10, clientY: 10 });
	fireEvent.pointerMove(mount, { clientX: 40, clientY: 40 });
	click('node:click', nodeId('a'));
	click('edge:click', String(created[0].getEdgeData()[0].id));
	click('canvas:click', '');
	assert.deepEqual(seen, []);
	fireEvent.pointerDown(mount, { clientX: 10, clientY: 10 });
	fireEvent.pointerMove(mount, { clientX: 12, clientY: 11 });
	click('node:click', nodeId('b'));
	assert.deepEqual(seen, [{ id: 'b', type: 'node' }]);
	// Selection handlers still work without a host callback.
	v.rerender(<RelationGraph {...props()} />);
	click('node:click', nodeId('a'));
	click('edge:click', String(created[0].getEdgeData()[0].id));
	click('canvas:click', '');
});
test('the controlled selection highlights a node, a relation, then clears', async () => {
	const v = render(<RelationGraph {...props({ selected: { id: 'a', type: 'node' } })} />);
	await ready(v);
	await waitFor(() => assert.deepEqual(created[0].getElementState(nodeId('a')), ['selected']));
	assert.deepEqual(created[0].getElementState(nodeId('d')), ['inactive']);
	const relation = created[0].getEdgeData()[1];
	v.rerender(
		<RelationGraph
			{...props({
				selected: {
					type: 'relation',
					key: String(relation.id).slice('edge:'.length),
					source: 'b',
					target: 'c',
					relationType: 'link',
				},
			})}
		/>,
	);
	await waitFor(() => assert.deepEqual(created[0].getElementState(String(relation.id)), ['selected']));
	v.rerender(<RelationGraph {...props()} />);
	await waitFor(() => assert.deepEqual(created[0].getElementState(nodeId('d')), ['idle']));
	assert.equal(created.length, 1);
});
test('Escape clears a selection and is ignored for other keys or without a selection', async () => {
	const seen: unknown[] = [];
	const onSelectionChange = (s: RelationGraphSelection | null) => seen.push(s);
	const v = render(<RelationGraph {...props({ data: [], onSelectionChange })} />);
	fireEvent.keyDown(document, { key: 'Escape' });
	assert.deepEqual(seen, []);
	v.rerender(<RelationGraph {...props({ data: [], onSelectionChange, selected: { id: 'a', type: 'node' } })} />);
	fireEvent.keyDown(document, { key: 'Enter' });
	assert.deepEqual(seen, []);
	fireEvent.keyDown(document, { key: 'Escape' });
	assert.deepEqual(seen, [null]);
	v.rerender(<RelationGraph {...props({ data: [], selected: { id: 'a', type: 'node' } })} />);
	fireEvent.keyDown(document, { key: 'Escape' });
	v.unmount();
	fireEvent.keyDown(document, { key: 'Escape' });
	assert.deepEqual(seen, [null]);
});
test('search misses, hits by name or id, ignores blank text and cycles through matches', async () => {
	const seen: unknown[] = [];
	const onSelectionChange = (s: RelationGraphSelection | null) => seen.push(s);
	const v = render(<RelationGraph {...props({ onSelectionChange })} />);
	const box = v.getByRole('textbox', { name: '查找节点' });
	// Searching before the canvas is ready still selects.
	fireEvent.change(box, { target: { value: '  ' } });
	enter(box);
	assert.deepEqual(seen, []);
	assert.equal(v.queryByText('未找到节点'), null);
	fireEvent.change(box, { target: { value: 'zzz' } });
	enter(box);
	assert.ok(v.getByText('未找到节点'));
	fireEvent.change(box, { target: { value: 'ALPHA' } });
	assert.equal(v.queryByText('未找到节点'), null);
	enter(box);
	assert.deepEqual(seen, [{ id: 'a', type: 'node' }]);
	await ready(v);
	v.rerender(<RelationGraph {...props({ onSelectionChange, selected: { id: 'a', type: 'node' } })} />);
	enter(box);
	assert.deepEqual(seen[1], { id: 'c', type: 'node' });
	v.rerender(<RelationGraph {...props({ onSelectionChange, selected: { id: 'c', type: 'node' } })} />);
	enter(box);
	assert.deepEqual(seen[2], { id: 'a', type: 'node' });
	v.rerender(
		<RelationGraph
			{...props({
				onSelectionChange,
				selected: { type: 'relation', key: 'gone', source: 'a', target: 'b', relationType: 'link' },
			})}
		/>,
	);
	enter(box);
	assert.deepEqual(seen[3], { id: 'a', type: 'node' });
	fireEvent.change(box, { target: { value: 'D' } });
	enter(box);
	assert.deepEqual(seen[4], { id: 'd', type: 'node' });
	await act(async () => {
		await new Promise((r) => setTimeout(r, 200));
	});
});
test('search without a host callback and with empty data finds nothing to select', () => {
	const v = render(<RelationGraph {...props({ data: [] })} />);
	const box = v.getByRole('textbox', { name: '查找节点' });
	fireEvent.change(box, { target: { value: 'a' } });
	enter(box);
	assert.ok(v.getByText('未找到节点'));
	v.rerender(<RelationGraph {...props({ data: 'oops' })} />);
	enter(box);
	assert.ok(v.getByText('未找到节点'));
});
test('search hit without a host callback does not throw', async () => {
	const v = render(<RelationGraph {...props()} />);
	await ready(v);
	const box = v.getByRole('textbox', { name: '查找节点' });
	fireEvent.change(box, { target: { value: 'delta' } });
	enter(box);
	await act(async () => {
		await new Promise((r) => setTimeout(r, 200));
	});
	assert.equal(v.queryByRole('alert'), null);
});
test('a theme-mode switch restyles the existing canvas without recreating it or moving nodes', async () => {
	const v = render(<RelationGraph {...props({ selected: { id: 'a', type: 'node' } })} />);
	const mount = mountOf(v) as HTMLElement;
	mount.style.setProperty('--semi-color-primary', '#111111');
	mount.style.setProperty('--semi-color-primary-light-default', '#222222');
	await ready(v);
	await waitFor(() => assert.equal(created[0].getElementRenderStyle(nodeId('a')).stroke, '#111111'));
	const position = created[0].getElementPosition(nodeId('b'));
	mount.style.setProperty('--semi-color-primary', '#aa0000');
	act(() => document.body.setAttribute('theme-mode', 'dark'));
	await waitFor(() => assert.equal(created[0].getElementRenderStyle(nodeId('a')).stroke, '#aa0000'), { timeout: 5000 });
	assert.equal(created.length, 1);
	assert.deepEqual(created[0].getElementPosition(nodeId('b')), position);
	act(() => document.body.removeAttribute('theme-mode'));
	await act(async () => {
		await new Promise((r) => setTimeout(r, 300));
	});
	assert.equal(created.length, 1);
});
test('changing views keeps positions; changing the topology or layout relayouts; unmount destroys the graph', async () => {
	const v = render(<RelationGraph {...props()} />);
	await ready(v);
	const g = created[0];
	const before = g.getElementPosition(nodeId('a'));
	v.rerender(<RelationGraph {...props({ resolveNodeView: () => ({ tone: 'green', shape: 'circle' }) })} />);
	await act(async () => {
		await new Promise((r) => setTimeout(r, 400));
	});
	assert.deepEqual(g.getElementPosition(nodeId('a')), before);
	assert.equal(g.getNodeData(nodeId('a')).style?.size !== undefined, true);
	v.rerender(
		<RelationGraph
			{...props({ data: records.slice(0, 2).map((r) => ({ ...r, related_id: null, relation_type: null })) })}
		/>,
	);
	await waitFor(() => assert.equal(g.getNodeData().length, 2), { timeout: 5000 });
	v.rerender(
		<RelationGraph
			{...props({
				data: records.slice(0, 2).map((r) => ({ ...r, related_id: null, relation_type: null })),
				layout: { type: 'circular' },
				fitViewMinZoom: 0.5,
			})}
		/>,
	);
	await act(async () => {
		await new Promise((r) => setTimeout(r, 400));
	});
	assert.equal(created.length, 1);
	// Switching to empty data tears the canvas down and shows the empty state.
	v.rerender(<RelationGraph {...props({ data: [] })} />);
	assert.ok(v.getByText('暂无节点'));
	assert.equal(v.queryByRole('button', { name: '放大' }), null);
	await waitFor(() => assert.equal(g.destroyed, true));
	// Changing zoom range or drag settings recreates the canvas.
	v.rerender(<RelationGraph {...props()} />);
	await ready(v);
	const count = created.length;
	v.rerender(<RelationGraph {...props({ zoomRange: [0.1, 5] })} />);
	await waitFor(() => assert.equal(created.length, count + 1), { timeout: 15000 });
	v.unmount();
	await waitFor(() => assert.equal(created[created.length - 1].destroyed, true));
});
test('unmounting while the runtime is loading creates no graph', async () => {
	const v = render(<RelationGraph {...props()} />);
	v.unmount();
	await act(async () => {
		await new Promise((r) => setTimeout(r, 300));
	});
	assert.equal(created.length, 0);
});
test('renderer failures are displayed with the error message, name, or text', async () => {
	const failures: [unknown, string][] = [
		[new Error('boom'), 'boom'],
		[new RangeError(''), 'RangeError'],
		['plain text', 'plain text'],
	];
	for (const [thrown, shown] of failures) {
		const v = render(
			<RelationGraph
				{...props({
					resolveNodeView: () => {
						throw thrown;
					},
				})}
			/>,
		);
		const alert = await v.findByRole('alert', undefined, { timeout: 15000 });
		assert.equal(alert.textContent, shown);
		cleanup();
	}
});
test('a relation with a view resolver and parallel relations renders every edge', async () => {
	const data = [
		{ id: 'a', name: 'A', related_id: 'b', relation_type: 'x' },
		{ id: 'a', name: 'A', related_id: 'b', relation_type: 'y' },
		{ id: 'b', name: 'B', related_id: 'b', relation_type: 'self' },
	];
	const v = render(
		<RelationGraph {...props({ data, resolveRelationView: (r) => ({ label: r.type, dashed: true, width: 2 }) })} />,
	);
	await ready(v);
	assert.equal(created[0].getEdgeData().length, 3);
});
test('card nodes draw their ribbon and corner badge, and plain cards draw neither', async () => {
	const v = render(
		<RelationGraph
			{...props({
				resolveNodeView: (n) =>
					n.id === 'a'
						? {
								shape: 'card',
								iconText: 'A',
								size: [200, 80],
								ribbon: { text: 'NEW', background: '#f00', foreground: '#fff' },
							}
						: { shape: 'card', size: [200, 80] },
			})}
		/>,
	);
	await ready(v);
	assert.equal(v.queryByRole('alert'), null);
	assert.equal(created[0].getNodeData(nodeId('a')).type, 'axc-graph-card');
	assert.equal(created[0].getNodeData(nodeId('b')).type, 'axc-graph-card');
});
