import assert from 'node:assert/strict';
import test from 'node:test';
import { relationGraphRendererNodeId } from '../src/core/selection.js';
import { fitRelationGraphView } from '../src/relation/g6-options.js';
import {
	RELATION_GRAPH_CARD_NODE_TYPE,
	relationGraphToG6Data,
	relationGraphToG6Layout,
	type RelationGraphTheme,
} from '../src/relation/g6-adapter.js';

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

test('keeps record IDs outside G6 global element ID namespace', () => {
	const data = relationGraphToG6Data(
		{
			nodes: [
				{ id: 'same', name: 'Node', data: {} },
				{ id: 'target', name: 'Target', data: {} },
			],
			relations: [{ key: 'same', source: 'same', target: 'target', type: 'link', data: {} }],
		},
		{ theme },
	);
	assert.equal(data.nodes?.[0]?.id, 'node:same');
	assert.equal(data.edges?.[0]?.id, 'edge:same');
	assert.equal(data.edges?.[0]?.source, relationGraphRendererNodeId('same'));
	assert.equal(new Set([...(data.nodes || []), ...(data.edges || [])].map((item) => item.id)).size, 3);
});

test('applies view resolvers without changing topology data', () => {
	const data = relationGraphToG6Data(
		{
			nodes: [
				{ id: 'first', name: 'A', data: {} },
				{ id: 'second', name: 'B', data: {} },
			],
			relations: [{ key: 'edge', source: 'first', target: 'second', type: 'link', data: {} }],
		},
		{
			theme,
			resolveNodeView: (node) => ({ shape: node.id === 'first' ? 'rect' : 'circle', tone: 'success' }),
			resolveRelationView: () => ({
				color: '#db2777',
				dashed: true,
				directed: false,
				label: 'Edge label',
				tone: 'warning',
			}),
		},
	);
	assert.equal(data.nodes?.[0]?.type, 'rect');
	assert.equal(data.nodes?.[0]?.style?.cursor, 'pointer');
	assert.equal(data.edges?.[0]?.style?.labelText, 'Edge label');
	assert.deepEqual(data.edges?.[0]?.style?.lineDash, [6, 5]);
	assert.equal(data.edges?.[0]?.style?.endArrow, false);
	assert.equal(data.edges?.[0]?.style?.stroke, '#db2777');
});

test('renders left-aligned card labels with a ribbon', () => {
	const data = relationGraphToG6Data(
		{
			nodes: [{ id: 'item', name: 'Title', data: {} }],
			relations: [],
		},
		{
			theme,
			resolveNodeView: () => ({
				shape: 'card',
				size: [280, 104],
				labelAlign: 'left',
				iconText: 'X',

				ribbon: { text: 'Group', background: '#E63946', foreground: '#FFFFFF' },
			}),
		},
	);
	const style = data.nodes?.[0]?.style;
	assert.equal(data.nodes?.[0]?.type, RELATION_GRAPH_CARD_NODE_TYPE);
	assert.equal(style?.labelTextAlign, 'left');
	assert.equal(style?.labelOffsetX, -122);
	assert.equal((style as Record<string, unknown>)?.ribbonText, 'Group');
	assert.equal((style as Record<string, unknown>)?.ribbonBackground, '#E63946');
	assert.equal((style as Record<string, unknown>)?.ribbonForeground, '#FFFFFF');
	assert.equal((style as Record<string, unknown>)?.cornerText, 'X');
});

test('keeps directed edges by default and applies extended theme tones', () => {
	const data = relationGraphToG6Data(
		{
			nodes: [
				{ id: 'source', name: 'Source', data: {} },
				{ id: 'target', name: 'Target', data: {} },
			],
			relations: [{ key: 'relation', source: 'source', target: 'target', type: 'link', data: {} }],
		},
		{
			theme,
			resolveNodeView: (node) => ({ tone: node.id === 'source' ? 'info' : 'neutral' }),
		},
	);
	assert.equal(data.nodes?.[0]?.style?.stroke, '#1677ff');
	assert.equal(data.nodes?.[1]?.style?.stroke, '#6b7078');
	assert.equal(data.edges?.[0]?.style?.endArrow, true);
});

test('renders optional record colors and centered labels', () => {
	const data = relationGraphToG6Data(
		{
			nodes: [
				{ id: 'first', name: 'ABCDEFGHIJ', color: '#2563EB', data: {} },
				{ id: 'default', name: 'Default', data: {} },
			],
			relations: [],
		},
		{ theme, resolveNodeView: () => ({ labelPlacement: 'center' }) },
	);
	assert.equal(data.nodes?.[0]?.style?.fill, '#2563EB');
	assert.equal(data.nodes?.[0]?.style?.stroke, '#2563EB');
	assert.equal(data.nodes?.[0]?.style?.labelPlacement, 'center');
	assert.equal(data.nodes?.[0]?.style?.labelText, 'ABCDE\nFGHIJ');
	assert.equal(data.nodes?.[0]?.style?.labelMaxLines, 2);
	assert.equal(data.nodes?.[0]?.style?.labelWordWrap, true);
	assert.equal(data.nodes?.[1]?.style?.stroke, '#1677ff');
});

test('bottom labels stay centered below the node instead of overlapping it', () => {
	const data = relationGraphToG6Data({ nodes: [{ id: 'a', name: 'Below', data: {} }], relations: [] }, { theme });
	const style = data.nodes?.[0]?.style;
	assert.equal(style?.labelPlacement, 'bottom');
	assert.equal(style?.labelTextAlign, 'center');
	assert.equal(style?.labelTextBaseline, 'top');
});
test('keeps the complete centered node label across all wrapped lines', () => {
	const name = 'A long label with emoji 🌳 across multiple lines';
	const data = relationGraphToG6Data(
		{
			nodes: [{ id: 'long-name', name, data: {} }],
			relations: [],
		},
		{ theme, resolveNodeView: () => ({ labelPlacement: 'center' }) },
	);
	const label = String(data.nodes?.[0]?.style?.labelText);
	assert.equal(label.replaceAll('\n', ''), name);
	assert.equal(data.nodes?.[0]?.style?.labelMaxLines, label.split('\n').length);
	assert.ok(Number(data.nodes?.[0]?.style?.size) > 76);
});

test('limits relation labels to a single ellipsized line within the edge', () => {
	const data = relationGraphToG6Data(
		{
			nodes: [
				{ id: 'source', name: 'Source', data: {} },
				{ id: 'target', name: 'Target', data: {} },
			],
			relations: [
				{
					key: 'long-edge',
					source: 'source',
					target: 'target',
					type: 'A long relation label that exceeds the available edge width',
					data: {},
				},
			],
		},
		{ theme },
	);
	assert.equal(data.edges?.[0]?.type, 'line');
	assert.equal(data.edges?.[0]?.style?.labelWordWrap, true);
	assert.equal(data.edges?.[0]?.style?.labelMaxWidth, '60%');
	assert.equal(data.edges?.[0]?.style?.labelMaxLines, 1);
	assert.equal(data.edges?.[0]?.style?.labelTextOverflow, 'ellipsis');
});

test('uses repeated size-aware collisions for force layouts', () => {
	const layout = relationGraphToG6Layout({
		type: 'force',
		chargeStrength: -720,
		nodeSpacing: 108,
	});
	assert.deepEqual((layout as { manyBody?: unknown }).manyBody, { strength: -720 });
	assert.equal(layout.preventOverlap, true);
	assert.equal(layout.nodeSpacing, 108);
	assert.equal(layout.collideStrength, 1);
	assert.equal(layout.collideIterations, 4);
});

test('uses the width of tuple-sized nodes for centered labels', () => {
	const data = relationGraphToG6Data(
		{
			nodes: [{ id: 'first', name: 'A', data: {} }],
			relations: [],
		},
		{ theme, resolveNodeView: () => ({ labelPlacement: 'center', size: [120, 80] }) },
	);
	assert.equal(data.nodes?.[0]?.style?.labelMaxWidth, 102);
});

test('applies host visual geometry and font sizes', () => {
	const data = relationGraphToG6Data(
		{
			nodes: [{ id: 'a', name: 'A', data: {} }],
			relations: [{ key: 'e', source: 'a', target: 'a', type: 'link', data: {} }],
		},
		{
			theme,
			visual: { cardSize: [320, 96], nodeFontSize: 15, relationFontSize: 13 },
			resolveNodeView: () => ({ shape: 'card' }),
		},
	);
	assert.deepEqual(data.nodes?.[0]?.style?.size, [320, 96]);
	assert.equal(data.nodes?.[0]?.style?.labelFontSize, 15);
	assert.equal(data.edges?.[0]?.style?.labelFontSize, 13);
});

test('renders card nodes with configurable content lines and a corner badge', () => {
	const data = relationGraphToG6Data(
		{
			nodes: [{ id: 'item', name: 'Title', data: {} }],
			relations: [],
		},
		{
			theme,
			resolveNodeView: () => ({
				shape: 'card',
				subtitle: 'First line\nSecond line\nThird line',
				labelMaxLines: 4,
				iconText: 'X',
				tone: 'warning',
				highlight: true,
				size: [280, 104],
			}),
		},
	);
	const style = data.nodes?.[0]?.style;
	assert.equal(data.nodes?.[0]?.type, RELATION_GRAPH_CARD_NODE_TYPE);
	assert.deepEqual(style?.size, [280, 104]);
	assert.equal(style?.fill, '#fff');
	assert.equal(style?.stroke, '#ff8800');
	assert.equal(style?.labelText, 'Title\nFirst line\nSecond line\nThird line');
	assert.equal(style?.labelMaxLines, 4);
	assert.equal(style?.labelMaxWidth, 256);
	assert.equal((style as Record<string, unknown>)?.cornerText, 'X');
	assert.equal(style?.halo, true);
});
test('visual.cardRadius sets the card corner radius and a node view style overrides it', () => {
	const model = {
		nodes: [
			{ id: 'plain', name: 'Plain', data: {} },
			{ id: 'styled', name: 'Styled', data: {} },
		],
		relations: [],
	};
	const data = relationGraphToG6Data(model, {
		theme,
		visual: { cardRadius: 0 },
		resolveNodeView: (node) =>
			node.id === 'plain' ? { shape: 'card' } : { shape: 'card', style: { radius: 20, stroke: '#abcdef' } },
	});
	const [plain, styled] = data.nodes;
	assert.equal(plain.style?.radius, 0);
	assert.deepEqual(plain.style?.size, [220, 64]);
	assert.equal(styled.style?.radius, 20);
	assert.equal(styled.style?.stroke, '#abcdef');
	assert.equal(styled.style?.fill, '#fff');
	assert.equal(styled.style?.labelText, 'Styled');
	assert.equal(
		relationGraphToG6Data(model, { theme, visual: { cardRadius: 14 }, resolveNodeView: () => ({ shape: 'card' }) })
			.nodes[1].style?.radius,
		14,
	);
});

test('host G6 styles are merged last over computed node and relation styles', () => {
	const data = relationGraphToG6Data(
		{
			nodes: [
				{ id: 'source', name: 'Source', data: {} },
				{ id: 'target', name: 'Target', data: {} },
			],
			relations: [{ key: 'link', source: 'source', target: 'target', type: 'link', data: {} }],
		},
		{
			theme,
			resolveNodeView: (node) =>
				node.id === 'source'
					? { tone: 'success', style: { lineWidth: 6, labelFill: '#123456', shadowBlur: 4 } }
					: undefined,
			resolveRelationView: () => ({
				dashed: true,
				style: { lineDash: [2, 2], endArrow: false, labelText: 'override' },
			}),
		},
	);
	const [source, target] = data.nodes;
	assert.equal(source.style?.lineWidth, 6);
	assert.equal(source.style?.labelFill, '#123456');
	assert.equal(source.style?.shadowBlur, 4);
	assert.equal(source.style?.fill, '#e8f8f2');
	assert.equal(source.style?.stroke, '#00a870');
	assert.equal(target.style?.lineWidth, 2);
	const edge = data.edges[0].style;
	assert.deepEqual(edge?.lineDash, [2, 2]);
	assert.equal(edge?.endArrow, false);
	assert.equal(edge?.labelText, 'override');
	assert.equal(edge?.stroke, '#6b7078');
});

test('fitting keeps small graphs at natural size and large graphs above the minimum zoom', async () => {
	const zoomTo: number[] = [];
	const viewport = (fitted: number): Parameters<typeof fitRelationGraphView>[0] => {
		let zoom = 1;
		return {
			fitView: async () => {
				zoom = fitted;
			},
			getZoom: () => zoom,
			zoomTo: async (next: number) => {
				zoomTo.push(next);
				zoom = next;
			},
		};
	};
	await fitRelationGraphView(viewport(2.4));
	await fitRelationGraphView(viewport(0.8), 0.5);
	await fitRelationGraphView(viewport(0.2), 0.5);
	assert.deepEqual(zoomTo, [1, 0.5]);
});
