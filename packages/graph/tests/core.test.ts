import assert from 'node:assert/strict';
import test from 'node:test';
import { UIKitError } from '@axclogo/uikit/shared';
import { normalizeRelationGraph, RelationGraphDataError, relationGraphRelationKey } from '../src/core/index.js';
import { relationGraphElementStates } from '../src/core/selection.js';
test('relation identity includes direction, boundary lengths and relation type', () => {
	const key = relationGraphRelationKey('a', 'bc', 'x');
	assert.equal(key, 'relation:1:a2:bc1:x');
	for (const [a, b, t] of [
		['ab', 'c', 'x'],
		['bc', 'a', 'x'],
		['a', 'bc', 'y'],
	]) {
		assert.notEqual(relationGraphRelationKey(a, b, t), key);
	}
});

test('malformed records and tables report the failing path', () => {
	const row = { id: 'a', name: 'Alpha', related_id: null, relation_type: null };
	const cols = Object.keys(row);
	const fixtures: [unknown, (string | number)[]][] = [
		['[', []],
		[null, []],
		[{ columns: cols, rows: [], extra: true }, []],
		[{ columns: 0, rows: [] }, []],
		[{ columns: cols, rows: 3 }, []],
		[[null], ['rows', 0]],
		[[{ ...row, id: Infinity }], ['rows', 0, 'id']],
		[[{ ...row, name: ' ' }], ['rows', 0, 'name']],
		[[{ ...row, color: 'red' }], ['rows', 0, 'color']],
		[[{ ...row, relation_type: 'edge' }], ['rows', 0, 'relation_type']],
		[{ columns: [...cols, 'id'], rows: [] }, ['columns']],
		[{ columns: [...cols, 3], rows: [] }, ['columns']],
		[{ columns: [...cols, ''], rows: [] }, ['columns']],
		[{ columns: ['id', 'name', 'relation_type'], rows: [] }, ['columns']],
		[{ columns: cols, rows: [0] }, ['rows', 0]],
		[{ columns: cols, rows: [[]] }, ['rows', 0]],
		[[{ ...row, id: null }], ['rows', 0, 'id']],
		[[{ ...row, name: 1 }], ['rows', 0, 'name']],
		[[{ ...row, related_id: 'b', relation_type: null }], ['rows', 0, 'relation_type']],
		[[{ ...row, related_id: null, relation_type: 'link' }], ['rows', 0, 'relation_type']],
		[
			[row, { ...row, name: 'Other' }],
			['rows', 1],
		],
		[
			[
				{ ...row, color: '#ffffff' },
				{ ...row, color: '#000000' },
			],
			['rows', 1],
		],
	];
	for (const [input, path] of fixtures)
		assert.throws(
			() => normalizeRelationGraph(input),
			(e) =>
				e instanceof RelationGraphDataError &&
				e instanceof UIKitError &&
				e.path === e.issues[0].path &&
				e.path.length === path.length &&
				e.path.every((part, index) => part === path[index]) &&
				typeof e.code === 'string' &&
				Array.isArray(e.path),
		);
	const node = (id: string) => ({ ...row, id });
	const edge = (id: string, related_id: string, relation_type: string) => ({ ...row, id, related_id, relation_type });
	const model = normalizeRelationGraph([
		node('c'),
		{ ...node('a'), color: '#ffffff' },
		node('a'),
		edge('a', 'b', 'y'),
		edge('a', 'b', 'x'),
		edge('a', 'a', 'z'),
		edge('b', 'c', 'y'),
	]);
	assert.equal(model.nodes.find((node) => node.id === 'a')?.color, '#ffffff');
	assert.deepEqual(
		model.relations.map((e) => [e.source, e.target, e.type]),
		[
			['a', 'b', 'y'],
			['a', 'b', 'x'],
			['a', 'a', 'z'],
			['b', 'c', 'y'],
		],
	);
	const states = relationGraphElementStates(model, { type: 'node', id: 'c' });
	assert.deepEqual(states['edge:' + model.relations[0].key], ['inactive']);
	assert.deepEqual(states['node:b'], ['active']);
	assert.deepEqual(
		relationGraphElementStates(model, { type: 'relation', key: 'gone', source: 'a', target: 'b', relationType: 'x' })[
			'node:a'
		],
		['inactive'],
	);
});
test('unexpected JSON parser failures are not converted into data issues', () => {
	const original = JSON.parse;
	JSON.parse = () => {
		throw new RangeError('parser failed');
	};
	try {
		assert.throws(() => normalizeRelationGraph('[]'), /parser failed/);
	} finally {
		JSON.parse = original;
	}
});

test('additional SQL columns keep their values and declaration order on nodes and relations', () => {
	const model = normalizeRelationGraph({
		columns: ['owner', 'relation_type', 'name', 'weight', 'related_id', 'id'],
		rows: [
			['Ada', 'cites', 'Source', 0, 'b', 'a'],
			['Grace', null, 'Target', 2, null, 'b'],
		],
	});
	assert.deepEqual(
		model.nodes.map((node) => node.id),
		['a', 'b'],
	);
	assert.deepEqual(model.nodes[0].data, { owner: 'Ada', weight: 0 });
	assert.deepEqual(model.relations[0].data, { owner: 'Ada', weight: 0 });
	assert.deepEqual(model.relations[0].source, 'a');
	assert.deepEqual(model.relations[0].target, 'b');
	assert.throws(
		() => normalizeRelationGraph([{ id: 'a', name: 'A', related_id: 'gone', relation_type: 'link' }]),
		(error: unknown) =>
			error instanceof RelationGraphDataError &&
			error.code === 'undeclaredTarget' &&
			error.params?.target === 'gone' &&
			error.path.join('.') === 'rows.0.related_id',
	);
});

test('ids, names and relation types are kept exactly as provided', () => {
	const model = normalizeRelationGraph([
		{ id: ' a ', name: ' Alpha ', related_id: null, relation_type: null },
		{ id: 'a', name: 'Plain', related_id: ' a ', relation_type: ' cites ' },
	]);
	assert.deepEqual(
		model.nodes.map((n) => [n.id, n.name]),
		[
			[' a ', ' Alpha '],
			['a', 'Plain'],
		],
	);
	assert.deepEqual(
		model.relations.map((r) => [r.source, r.target, r.type]),
		[['a', ' a ', ' cites ']],
	);
});
