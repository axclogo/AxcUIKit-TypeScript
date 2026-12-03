import { test, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { render, cleanup, fireEvent } from '@testing-library/react';
import { RelationGraph } from '../src/relation.js';
import { relationGraphToG6Layout } from '../src/relation/g6-adapter.js';
afterEach(cleanup);
test('invalid input is visible in the canvas and an empty dataset uses host empty content', () => {
	const v = render(<RelationGraph data="{}" selected={null} />);
	assert.match(v.getByRole('alert').textContent ?? '', /JSON array/);
	v.rerender(<RelationGraph data={[]} selected={null} empty="Nothing here" />);
	assert.ok(v.getByText('Nothing here'));
	assert.throws(() => v.rerender(<RelationGraph data={[]} selected={null} zoomRange={[2, 1]} />), /zoomRange/);
});
test('layout maps both axes and preserves force parameters', () => {
	assert.equal(relationGraphToG6Layout({ type: 'dagre', direction: 'TB' }).type, 'antv-dagre');
	assert.equal(relationGraphToG6Layout({ type: 'force', iterations: 12 }).type, 'd3-force');
});
test('searching for an unknown node reports no match and a known node selects it', () => {
	const selections: unknown[] = [];
	const data = [{ id: 'a', name: '设计指南', related_id: null, relation_type: null }];
	const v = render(<RelationGraph data={data} selected={null} onSelectionChange={(s) => selections.push(s)} />);
	const search = v.getByRole('textbox', { name: '查找节点' });
	fireEvent.change(search, { target: { value: '不存在' } });
	fireEvent.keyDown(search, { key: 'Enter', code: 'Enter', keyCode: 13, charCode: 13 });
	assert.ok(v.getByText('未找到节点').closest('[role=status]'));
	fireEvent.change(search, { target: { value: '设计' } });
	assert.equal(v.queryByText('未找到节点'), null);
	fireEvent.keyDown(search, { key: 'Enter', code: 'Enter', keyCode: 13, charCode: 13 });
	assert.deepEqual(selections, [{ id: 'a', type: 'node' }]);
});
