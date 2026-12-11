import { test, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { act, render, cleanup, fireEvent, waitFor, within } from '@testing-library/react';
import { Toast } from '@douyinfe/semi-ui';
import { DataCrudTable } from '../src/index.js';
afterEach(cleanup);
const props = { rowKey: 'id' as const, rows: [{ id: 1 }], columns: [{ key: 'id' }] };
const flag = { type: 'select' as const, key: 'flag', label: 'Flag', options: [{ label: 'Off', value: false }] };
function pending<T>() {
	let resolve!: (value: T) => void;
	let reject!: (reason: unknown) => void;
	const promise = new Promise<T>((yes, no) => {
		resolve = yes;
		reject = no;
	});
	return { promise, resolve, reject };
}
test('duplicate filter declarations fail visibly', () => {
	const f = { type: 'select' as const, key: 'tag', label: 'Tag', options: [{ label: 'First', value: 1 }] };
	assert.throws(() => render(<DataCrudTable {...props} filters={[f, f]} />), /Duplicate filter key/);
});
test('CRUD filter types are checked by TypeScript; action failures without a handler become error toasts', async () => {
	// @ts-expect-error Unsupported filter declaration.
	void (<DataCrudTable {...props} filters={[{ type: 'tree', key: 'x', label: 'X' }]} />);
	// @ts-expect-error Missing custom renderer.
	void (<DataCrudTable {...props} filters={[{ type: 'custom', key: 'x', label: 'X' }]} />);
	const shown: unknown[] = [];
	const original = Toast.error;
	Toast.error = (options) => {
		shown.push(typeof options === 'string' ? options : options.content);
		return '';
	};
	try {
		const view = render(
			<DataCrudTable
				{...props}
				actions={[{ key: 'go', label: 'Go', onClick: () => Promise.reject(new Error('失败了')) }]}
			/>,
		);
		fireEvent.click(view.getByRole('button', { name: 'Go' }));
		await waitFor(() => assert.deepEqual(shown, ['失败了']));
	} finally {
		Toast.error = original;
	}
});
test('search submits the trimmed keyword with the current filter values, and reset clears before notifying', () => {
	const events: unknown[] = [];
	const v = render(
		<DataCrudTable
			{...props}
			keyword="  word  "
			filters={[flag]}
			filterValues={{ flag: false, other: 2 }}
			onKeywordChange={(k) => events.push(k)}
			onFilterValuesChange={(f) => events.push(f)}
			onResetFilters={() => events.push('reset')}
			onSearch={(k, f) => events.push([k, f])}
		/>,
	);
	fireEvent.click(v.getByRole('button', { name: /搜索/ }));
	fireEvent.click(v.getByRole('button', { name: /重置/ }));
	assert.deepEqual(events, [['word', { flag: false, other: 2 }], '', {}, 'reset']);
});
test('Enter commits the search only after input composition finishes', () => {
	const searches: string[] = [];
	const v = render(<DataCrudTable {...props} keyword="标题" onSearch={(text) => searches.push(text)} />);
	const input = v.getByRole('textbox');
	fireEvent.compositionStart(input);
	fireEvent.keyDown(input, { key: 'Enter', charCode: 13, keyCode: 13, which: 13, isComposing: true });
	assert.deepEqual(searches, []);
	fireEvent.compositionEnd(input);
	fireEvent.keyDown(input, { key: 'Enter', charCode: 13, keyCode: 13, which: 13 });
	assert.deepEqual(searches, ['标题']);
});
test('text and number filters write their values and drop them when emptied', () => {
	const changes: unknown[] = [];
	const v = render(
		<DataCrudTable
			{...props}
			filters={[
				{ type: 'text', key: 'name', label: 'Name' },
				{ type: 'number', key: 'age', label: 'Age' },
			]}
			filterValues={{ name: 'x' }}
			onFilterValuesChange={(next) => changes.push(next)}
		/>,
	);
	fireEvent.change(v.getByRole('textbox', { name: 'Name' }), { target: { value: '' } });
	fireEvent.change(v.getByRole('spinbutton'), { target: { value: '3' } });
	assert.deepEqual(changes, [{}, { name: 'x', age: 3 }]);
});
test('custom filters render the host control with the current value', () => {
	const v = render(
		<DataCrudTable
			{...props}
			filters={[
				{ type: 'custom', key: 'mine', label: 'Mine', render: (value) => <i data-testid="mine">{String(value)}</i> },
			]}
			filterValues={{ mine: 7 }}
		/>,
	);
	assert.equal(v.getByTestId('mine').textContent, '7');
});
test('pending approval and mutation block repeat clicks on their own action and recover on failure', async () => {
	const mutation = pending<undefined>();
	const failure = Error('write failed');
	let writes = 0,
		reported: unknown;
	const v = render(
		<DataCrudTable
			{...props}
			rows={[{ id: 1 }, { id: 2 }]}
			onActionError={(e) => {
				reported = e;
			}}
			actions={[
				{
					key: 'remove',
					label: 'Delete',
					onClick: () => {
						writes++;
						return mutation.promise;
					},
				},
			]}
		/>,
	);
	const [first, second] = v.getAllByRole('button', { name: 'Delete' });
	fireEvent.click(first);
	assert.equal(first.hasAttribute('disabled'), true);
	assert.equal(second.hasAttribute('disabled'), false);
	fireEvent.click(first);
	assert.equal(writes, 1);
	await act(async () => mutation.reject(failure));
	assert.equal(reported, failure);
	assert.equal(first.hasAttribute('disabled'), false);
});
test('a confirmed action runs only after the user approves', async () => {
	let writes = 0;
	const v = render(
		<DataCrudTable
			{...props}
			onActionError={() => {}}
			actions={[{ key: 'remove', label: 'Delete', confirm: 'Delete this row?', onClick: () => void writes++ }]}
		/>,
	);
	fireEvent.click(v.getByRole('button', { name: 'Delete' }));
	assert.equal(writes, 0);
	await act(async () => {
		fireEvent.click(await v.findByRole('button', { name: '确定' }));
	});
	assert.equal(writes, 1);
});
test('batch actions receive the full selected keys, including keys outside the page', () => {
	let batch: unknown;
	const v = render(
		<DataCrudTable
			{...props}
			onActionError={() => {}}
			selection={{ selectedRowKeys: ['earlier', 1, 'earlier'] }}
			batchActions={[
				{
					key: 'take',
					label: 'Take',
					onClick: (ctx) => {
						batch = [ctx.selectedRowKeys, ctx.selectedRows, ctx.selectedCount];
					},
				},
			]}
		/>,
	);
	fireEvent.click(v.getByRole('button', { name: 'Take' }));
	assert.deepEqual(batch, [['earlier', 1], props.rows, 2]);
});
test('pagination shows the total and reports page changes', () => {
	let page = 0;
	const v = render(
		<DataCrudTable
			{...props}
			pagination={{ currentPage: 1, pageSize: 1, total: 3, onPageChange: (n) => (page = n) }}
		/>,
	);
	assert.ok(v.getByText('共 3 条'));
	fireEvent.click(v.getByRole('button', { name: /下一页|Next/i }));
	assert.equal(page, 2);
});
test('a failed refresh reports the original error and allows retry', async () => {
	const request = pending<undefined>();
	let tries = 0,
		reported: unknown;
	const failure = Error('read failed');
	const v = render(
		<DataCrudTable
			{...props}
			onActionError={(e) => {
				reported = e;
			}}
			onRefresh={() => {
				if (++tries === 1) return request.promise;
			}}
		/>,
	);
	// Semi's Tooltip wraps a disabled button, so query the button again after each state change.
	const refresh = () => v.getByRole('button', { name: '刷新' });
	fireEvent.click(refresh());
	assert.equal(refresh().hasAttribute('disabled'), true);
	fireEvent.click(refresh());
	assert.equal(tries, 1);
	await act(async () => request.reject(failure));
	assert.equal(reported, failure);
	assert.equal(refresh().hasAttribute('disabled'), false);
	fireEvent.click(refresh());
	assert.equal(tries, 2);
});
test('icon-only actions keep their label as accessible name, and require an icon', () => {
	const v = render(
		<DataCrudTable
			{...props}
			onActionError={() => {}}
			actions={[{ key: 'drop', label: 'Delete', icon: <svg data-testid="trash" />, iconOnly: true, onClick: () => {} }]}
		/>,
	);
	const button = v.getByRole('button', { name: 'Delete' });
	assert.equal(button.textContent, '');
	assert.ok(within(button).getByTestId('trash'));
	// Semi's square icon-only layout, which the action column width is estimated for.
	assert.ok(button.classList.contains('semi-button-with-icon-only'));
	v.unmount();
	// @ts-expect-error An icon-only action needs an icon.
	void (<DataCrudTable {...props} actions={[{ key: 'drop', label: 'Delete', iconOnly: true, onClick: () => {} }]} />);
});
test('actions beyond the overflow limit open from a more menu', () => {
	const v = render(
		<DataCrudTable
			{...props}
			onActionError={() => {}}
			actionOverflow={1}
			actions={[
				{ key: 'a', label: 'A', onClick: () => {} },
				{ key: 'b', label: 'B', onClick: () => {} },
			]}
		/>,
	);
	assert.ok(v.getByRole('button', { name: 'A' }));
	assert.equal(v.queryByRole('button', { name: 'B' }), null);
	assert.ok(v.getByRole('button', { name: '更多' }));
});
