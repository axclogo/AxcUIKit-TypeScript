import assert from 'node:assert/strict';
import { test, afterEach } from 'node:test';
import { cleanup, render, fireEvent } from '@testing-library/react';
import { Button, Space } from '@douyinfe/semi-ui';
import { GraphNodeEditor, GraphWorkbench } from '../src/workbench.js';

afterEach(cleanup);

test('generic node editor composes host content and emits the original value with default state', () => {
	let change: unknown;
	const editor = (isDefault: boolean) => (
		<GraphNodeEditor
			value="draft"
			isDefault={isDefault}
			showDefaultSwitch
			onChange={(value) => {
				change = value;
			}}
			renderEditor={(value, onChange) => (
				<input aria-label="Host editor" value={value} onChange={(event) => onChange(event.target.value)} />
			)}
		/>
	);
	const v = render(editor(true));
	assert.equal(v.queryByRole('textbox', { name: 'Host editor' }), null);
	fireEvent.click(v.getByRole('switch', { name: '默认节点' }));
	assert.deepEqual(change, { value: 'draft', isDefault: false });
	v.rerender(editor(false));
	assert.ok(v.getByRole('textbox', { name: 'Host editor' }));
});

test('the node editor puts host className, style and native attributes on its root section', () => {
	const v = render(
		<GraphNodeEditor
			value="draft"
			title="Rule"
			className="host"
			style={{ width: 240 }}
			data-testid="editor"
			aria-label="Rule editor"
			onChange={() => {}}
			renderEditor={(value) => <span>{value}</span>}
		/>,
	);
	const root = v.getByTestId('editor');
	assert.equal(root, v.container.firstElementChild);
	assert.equal(root.tagName, 'SECTION');
	assert.equal(root.className, 'axc-graph-section host');
	assert.equal(root.style.width, '240px');
	assert.equal(v.getByRole('region', { name: 'Rule editor' }), root);
	assert.ok(v.getByText('Rule') && v.getByText('draft'));
});

test('sidebar commands are host Semi buttons placed in a workbench sidebar', async () => {
	const clicked: string[] = [];
	const v = render(
		<GraphWorkbench
			nodes={[{ id: 'a', position: { x: 0, y: 0 }, data: { view: { title: 'Alpha' } } }]}
			edges={[]}
			palettePlacement="right"
			palette={
				<Space vertical align="start">
					<Button size="small" onClick={() => clicked.push('add')}>
						Add item
					</Button>
					<Button size="small" disabled onClick={() => clicked.push('remove')}>
						Remove item
					</Button>
				</Space>
			}
		/>,
	);
	await v.findByText('Alpha');
	const sidebar = v.container.querySelector('.axc-graph-main > aside:last-child')!;
	assert.ok(sidebar.contains(v.getByRole('button', { name: 'Add item' })));
	fireEvent.click(v.getByRole('button', { name: 'Add item' }));
	fireEvent.click(v.getByRole('button', { name: 'Remove item' }));
	assert.deepEqual(clicked, ['add']);
});

test('readonly locks explicit node editing flags while preserving inspection', async () => {
	const nodes = [
		{ id: 'a', position: { x: 0, y: 0 }, draggable: true, connectable: true, data: { view: { title: 'Alpha' } } },
	];
	let inspected = '';
	const props = {
		nodes,
		edges: [],
		onNodeClick: (_event: unknown, node: { id: string }) => {
			inspected = node.id;
		},
	};
	const view = render(<GraphWorkbench {...props} readOnly />);
	const node = (await view.findByText('Alpha')).closest('.react-flow__node')!;
	const handles = () => [...node.querySelectorAll('.react-flow__handle')];
	assert.equal(node.classList.contains('draggable'), false);
	// Edges are anchored on handles, so read-only keeps both as hidden anchors that cannot connect.
	assert.equal(handles().length, 2);
	for (const handle of handles()) {
		assert.equal(handle.classList.contains('connectable'), false);
		assert.ok(handle.classList.contains('axc-graph-anchor'));
	}
	fireEvent.click(node);
	assert.equal(inspected, 'a');
	view.rerender(<GraphWorkbench {...props} />);
	assert.ok(node.classList.contains('draggable'));
	assert.equal(handles().length, 2);
	for (const handle of handles()) {
		assert.ok(handle.classList.contains('connectable'));
		assert.equal(handle.classList.contains('axc-graph-anchor'), false);
	}
});

test('invalid topology stops the canvas and corrected input restores it', async () => {
	const node = { id: 'a', position: { x: 0, y: 0 }, data: { view: { title: 'Alpha' } } };
	const edge = { id: 'loop', source: 'a', target: 'a' };
	const v = render(<GraphWorkbench nodes={[node, node]} edges={[]} />);
	assert.equal((await v.findByRole('alert')).textContent, '节点 ID 重复：a。');
	assert.equal(v.container.querySelector('.react-flow'), null);
	v.rerender(<GraphWorkbench nodes={[node]} edges={[edge, edge]} layout={{}} />);
	assert.equal(v.getByRole('alert').textContent, '关系 ID 重复：loop。');
	v.rerender(<GraphWorkbench nodes={[node]} edges={[{ ...edge, target: 'missing' }]} />);
	assert.equal(v.getByRole('alert').textContent, '关系 loop 的端点不存在。');
	assert.equal(v.container.querySelector('.react-flow'), null);
	v.rerender(<GraphWorkbench nodes={[node]} edges={[edge]} />);
	assert.ok(await v.findByText('Alpha'));
	assert.equal(v.queryByRole('alert'), null);
});
