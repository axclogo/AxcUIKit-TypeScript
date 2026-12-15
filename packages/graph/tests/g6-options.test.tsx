import './canvas.js';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Graph } from '@antv/g6';
import { normalizeRelationGraph } from '../src/core/index.js';
import { relationGraphRendererNodeId, relationGraphRendererRelationId } from '../src/core/selection.js';
import { relationGraphToG6Data, type RelationGraphTheme } from '../src/relation/g6-adapter.js';
import {
	applyRelationGraphSelection,
	createRelationGraphOptions,
	fitRelationGraphView,
	readTheme,
} from '../src/relation/g6-options.js';
import { loadRuntime } from '../src/relation/g6-runtime.js';
const theme: RelationGraphTheme = {
	background: '#fff',
	border: '#ddd',
	primary: '#1677ff',
	primarySoft: '#e8f3ff',
	text: '#111',
	textMuted: '#666',
	tones: {
		primary: { fill: '#e8f3ff', stroke: '#1677ff' },
		info: { fill: '#e8f3ff', stroke: '#1677ff' },
		success: { fill: '#e8f8f2', stroke: '#00a870' },
		warning: { fill: '#fff3e0', stroke: '#ff8800' },
		danger: { fill: '#fff0f0', stroke: '#f93920' },
		neutral: { fill: '#eef0f2', stroke: '#6b7078' },
	},
};
const model = normalizeRelationGraph([
	{ id: 'a', name: 'A', related_id: 'b', relation_type: 'link' },
	{ id: 'b', name: 'B', related_id: null, relation_type: null },
	{ id: 'c', name: 'C', related_id: null, relation_type: null },
]);
async function build(options: { nodeDraggable?: boolean; straightEdges?: boolean } = {}) {
	const container = document.createElement('div');
	document.body.append(container);
	const graph = new Graph({
		...createRelationGraphOptions({
			container,
			minZoom: 0.5,
			maxZoom: 2,
			nodeDraggable: options.nodeDraggable ?? true,
			straightEdges: options.straightEdges ?? false,
			theme,
		}),
		data: relationGraphToG6Data(model, { theme }),
	});
	await graph.render();
	return { container, graph };
}
const nodeId = relationGraphRendererNodeId;
const edgeId = relationGraphRendererRelationId;
test('readTheme maps Semi variables to canvas colors, collapsing whitespace', () => {
	const el = document.createElement('div');
	document.body.append(el);
	const vars: Record<string, string> = {
		'color-bg-0': ' #fff ',
		'color-border': '#ddd',
		'color-primary': '#1677ff',
		'color-primary-light-default': '#e8f3ff',
		'color-text-0': '#111',
		'color-text-2': '#666',
		'color-success': '#0a0',
		'color-info-light-default': '#eef7ff',
		'color-info': '#1677ff',
	};
	for (const [k, v] of Object.entries(vars)) el.style.setProperty('--semi-' + k, v);
	const t = readTheme(el);
	assert.equal(t.background, '#fff');
	assert.equal(t.primary, '#1677ff');
	assert.equal(t.primarySoft, '#e8f3ff');
	assert.equal(t.textMuted, '#666');
	assert.equal(t.tones.success.stroke, '#0a0');
	assert.equal(t.tones.info.fill, '#eef7ff');
	assert.equal(t.tones.info.stroke, '#1677ff');
	assert.equal(t.tones.primary.fill, '#e8f3ff');
	el.remove();
});
test('options: dragging and parallel-edge bundling follow the flags', () => {
	const container = document.createElement('div');
	const base = { container, minZoom: 0.5, maxZoom: 2, theme };
	const on = createRelationGraphOptions({ ...base, nodeDraggable: true, straightEdges: false });
	assert.deepEqual(on.zoomRange, [0.5, 2]);
	assert.equal(on.behaviors?.length, 3);
	assert.equal(on.transforms?.length, 1);
	const off = createRelationGraphOptions({ ...base, nodeDraggable: false, straightEdges: true });
	assert.deepEqual(off.behaviors, ['drag-canvas', 'zoom-canvas']);
	assert.deepEqual(off.transforms, []);
});
test('selecting a node highlights it, its neighbours and relation, and dims the rest', async () => {
	const { graph, container } = await build();
	await applyRelationGraphSelection(graph, model, { id: 'a', type: 'node' });
	assert.deepEqual(graph.getElementState(nodeId('a')), ['selected']);
	assert.deepEqual(graph.getElementState(nodeId('b')), ['active']);
	assert.deepEqual(graph.getElementState(nodeId('c')), ['inactive']);
	assert.deepEqual(graph.getElementState(edgeId(model.relations[0].key)), ['active']);
	assert.equal(graph.getElementRenderStyle(nodeId('a')).stroke, theme.primary);
	assert.equal(graph.getElementRenderStyle(nodeId('c')).fillOpacity, 0.4);
	await applyRelationGraphSelection(graph, model, null);
	assert.deepEqual(graph.getElementState(nodeId('c')), ['idle']);
	assert.equal(graph.getElementRenderStyle(nodeId('c')).fillOpacity, 1);
	graph.destroy();
	container.remove();
});
test('selecting a relation raises its width and dims unrelated nodes and edges', async () => {
	const { graph, container } = await build();
	const relation = model.relations[0];
	await applyRelationGraphSelection(graph, model, {
		type: 'relation',
		key: relation.key,
		source: relation.source,
		target: relation.target,
		relationType: relation.type,
	});
	assert.deepEqual(graph.getElementState(edgeId(relation.key)), ['selected']);
	assert.ok(Number(graph.getElementRenderStyle(edgeId(relation.key)).lineWidth) >= 3);
	assert.deepEqual(graph.getElementState(nodeId('c')), ['inactive']);
	assert.deepEqual(graph.getElementState(nodeId('a')), ['active']);
	graph.destroy();
	container.remove();
});
test('selecting a relation that no longer exists dims everything', async () => {
	const { graph, container } = await build();
	await applyRelationGraphSelection(graph, model, {
		type: 'relation',
		key: 'gone',
		source: 'a',
		target: 'b',
		relationType: 'x',
	});
	assert.deepEqual(graph.getElementState(nodeId('a')), ['inactive']);
	assert.deepEqual(graph.getElementState(edgeId(model.relations[0].key)), ['inactive']);
	graph.destroy();
	container.remove();
});
test('straight edges and read-only dragging build a renderable graph', async () => {
	const { graph, container } = await build({ nodeDraggable: false, straightEdges: true });
	assert.equal(graph.getNodeData().length, 3);
	graph.destroy();
	container.remove();
});
test('fitting a graph without a minimum zoom only caps enlargement', async () => {
	const calls: number[] = [];
	let zoom = 0.1;
	await fitRelationGraphView({
		fitView: async () => {},
		getZoom: () => zoom,
		zoomTo: async (z: number) => {
			calls.push(z);
			zoom = z;
		},
	});
	assert.deepEqual(calls, []);
});
test('viewport animation uses the host duration whatever the system motion setting', async () => {
	const descriptor = Object.getOwnPropertyDescriptor(globalThis, 'matchMedia');
	Object.defineProperty(globalThis, 'matchMedia', { configurable: true, value: () => ({ matches: true }) });
	const durations: unknown[] = [];
	const graph = {
		fitView: async (_options: unknown, animation: unknown) => void durations.push(animation),
		getZoom: () => 1,
		zoomTo: async () => {},
	};
	try {
		await fitRelationGraphView(graph);
		await fitRelationGraphView(graph, undefined, 320);
		await fitRelationGraphView(graph, undefined, 0);
	} finally {
		if (descriptor) Object.defineProperty(globalThis, 'matchMedia', descriptor);
		else Reflect.deleteProperty(globalThis, 'matchMedia');
	}
	assert.deepEqual(durations, [{ duration: 180 }, { duration: 320 }, { duration: 0 }]);
});
test('the runtime registers the card node once and reuses it', async () => {
	const first = await loadRuntime();
	const second = await loadRuntime();
	assert.equal(first.version, '5.1.1');
	assert.equal(first.getExtension(first.ExtensionCategory.NODE, 'axc-graph-card') !== undefined, true);
	assert.equal(first, second);
});
