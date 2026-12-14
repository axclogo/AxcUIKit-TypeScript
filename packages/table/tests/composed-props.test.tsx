import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';
import { useState } from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { DataCrudTable, DataTreeTable } from '../src/index.js';
afterEach(cleanup);
/** React's warnings about props that reached a DOM element while `run` renders. */
function domPropWarnings(run: () => void) {
	const warnings: string[] = [];
	const original = console.error;
	console.error = (...args: unknown[]) => {
		const message = args.map(String).join(' ');
		if (
			/Unknown event handler property|does not recognize the .* prop on a DOM element|Invalid value for prop/.test(
				message,
			)
		)
			warnings.push(message);
		else original(...args);
	};
	try {
		run();
	} finally {
		console.error = original;
	}
	return warnings;
}
test('composed CRUD props stay at the component boundary while search, filters and toolbar work', () => {
	const searches: string[] = [];
	function Host() {
		const [keyword, setKeyword] = useState('');
		return (
			<DataCrudTable
				id="docs"
				data-testid="crud-root"
				aria-label="文档列表"
				frameProps={{ className: 'host-frame' }}
				rowKey="id"
				rows={[{ id: 1, title: '甲' }]}
				columns={[{ key: 'title', title: '标题' }]}
				keyword={keyword}
				onKeywordChange={setKeyword}
				searchPlaceholder="搜索标题"
				searchText="查找"
				onSearch={(value) => searches.push(value)}
				onRefresh={() => {}}
				filters={[{ type: 'text', key: 'owner', label: '负责人' }]}
				filterValues={{}}
				onFilterValuesChange={() => {}}
				onResetFilters={() => {}}
				toolbarStart={<button>导入</button>}
				toolbarEnd={<button>导出</button>}
				notice={<p>示例提示</p>}
				title="文档"
				summary="共 1 份"
				batchActions={[]}
				pagination={{ currentPage: 1, pageSize: 10, total: 1, onPageChange: () => {} }}
			/>
		);
	}
	const warnings = domPropWarnings(() => render(<Host />));
	assert.deepEqual(warnings, []);
	// Native attributes and frame props apply once, to the composed root.
	assert.equal(document.querySelectorAll('#docs').length, 1);
	assert.equal(screen.getAllByTestId('crud-root').length, 1);
	assert.equal(document.querySelectorAll('.host-frame').length, 1);
	assert.ok(screen.getByTestId('crud-root').classList.contains('axc-table-crud'));
	for (const element of document.querySelectorAll('*'))
		for (const name of ['keyword', 'searchplaceholder', 'toolbarstart', 'onkeywordchange'])
			assert.equal(element.hasAttribute(name), false, `${name} reached <${element.tagName.toLowerCase()}>`);
	// The composed controls still work.
	const search = screen.getByRole('textbox', { name: '关键词' });
	assert.equal(search.getAttribute('placeholder'), '搜索标题');
	fireEvent.change(search, { target: { value: '甲' } });
	fireEvent.click(screen.getByRole('button', { name: /查找/ }));
	assert.deepEqual(searches, ['甲']);
	assert.ok(screen.getByRole('button', { name: '导入' }));
	assert.ok(screen.getByRole('button', { name: '导出' }));
	assert.ok(screen.getByRole('textbox', { name: '负责人' }));
	assert.ok(screen.getByText('示例提示'));
});
test('composed tree props stay at the component boundary while expansion works', () => {
	type Node = { id: number; children?: Node[] };
	const warnings = domPropWarnings(() =>
		render(
			<DataTreeTable<Node>
				id="tree"
				frameProps={{ className: 'host-tree-frame' }}
				nodes={[{ id: 1, children: [{ id: 2 }] }]}
				rowKey="id"
				childrenKey="children"
				columns={[{ key: 'id', title: '编号' }]}
				defaultExpandAll
				indentSize={20}
				expandOnRowClick
				batchActions={[]}
				onExpandedRowKeysChange={() => {}}
			/>,
		),
	);
	assert.deepEqual(warnings, []);
	assert.equal(document.querySelectorAll('#tree').length, 1);
	assert.equal(document.querySelectorAll('.host-tree-frame').length, 1);
	assert.ok(screen.getByRole('gridcell', { name: '2' }));
});
