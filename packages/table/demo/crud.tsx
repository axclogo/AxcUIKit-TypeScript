import { useRef, useState } from 'react';
import { Button, Form, Modal, Switch, Toast, Typography } from '@douyinfe/semi-ui';
import { IconDelete, IconEdit, IconPlus } from '@douyinfe/semi-icons';
import { DataCrudTable, type CrudFilter, type DataColumn, type TableKey } from '../src/index.js';
import '../src/styles.css';
const categories = ['设计', '开发', '质量'];
interface Doc {
	id: number;
	title: string;
	category: string;
	owner: string;
	score: number;
	enabled: boolean;
	due: string;
	note?: string;
}
const initial: Doc[] = [
	{ id: 1, title: '界面设计指南', category: '设计', owner: '林溪', score: 82, enabled: true, due: '2026-12-01' },
	{ id: 2, title: '组件命名约定', category: '开发', owner: '陈简', score: 95, enabled: true, due: '2026-12-08' },
	{ id: 3, title: '可访问性检查清单', category: '质量', owner: '沈月', score: 64, enabled: false, due: '2026-12-15' },
	{ id: 4, title: '颜色与对比度', category: '设计', owner: '林溪', score: 90, enabled: true, due: '2026-12-22' },
	{ id: 5, title: '键盘交互规范', category: '开发', owner: '沈月', score: 58, enabled: false, due: '2027-01-05' },
	{ id: 6, title: '发布前检查项', category: '质量', owner: '陈简', score: 71, enabled: true, due: '2027-01-12' },
];
const filters: CrudFilter[] = [
	{
		type: 'multiSelect',
		key: 'category',
		label: '分类',
		width: 190,
		options: categories.map((v) => ({ value: v, label: v })),
	},
	{ type: 'boolean', key: 'enabled', label: '启用', width: 120 },
	{ type: 'number', key: 'id', label: '编号', width: 120 },
	{ type: 'numberRange', key: 'score', label: '评分', width: 110 },
	{ type: 'text', key: 'owner', label: '负责人', width: 150 },
	{ type: 'dateRange', key: 'due', label: '截止', width: 240 },
];
interface Query {
	keyword: string;
	values: Record<string, unknown>;
}
function visible(row: Doc, { keyword, values }: Query) {
	const [min, max] = (values.score ?? []) as (number | undefined)[];
	const [from, to] = (values.due ?? []) as string[];
	const category = (values.category ?? []) as string[];
	return (
		row.title.includes(keyword) &&
		(!category.length || category.includes(row.category)) &&
		(values.enabled === undefined || row.enabled === values.enabled) &&
		(values.id === undefined || row.id === values.id) &&
		(min === undefined || row.score >= min) &&
		(max === undefined || row.score <= max) &&
		(values.owner === undefined || row.owner.includes(String(values.owner))) &&
		(!from || row.due >= from.slice(0, 10)) &&
		(!to || row.due <= to.slice(0, 10))
	);
}
const none: Query = { keyword: '', values: {} };
export function CrudExample() {
	const [rows, setRows] = useState(initial);
	const [editing, setEditing] = useState<Partial<Doc>>();
	const formApi = useRef<{ validate: () => Promise<Partial<Doc>> }>();
	const [keyword, setKeyword] = useState('');
	const [values, setValues] = useState<Record<string, unknown>>({});
	const [query, setQuery] = useState(none);
	const [page, setPage] = useState(1);
	const [size, setSize] = useState(3);
	const [keys, setKeys] = useState<readonly TableKey[]>([]);
	const filtered = rows.filter((r) => visible(r, query));
	const current = Math.min(page, Math.max(1, Math.ceil(filtered.length / size)));
	const start = (current - 1) * size;
	const reset = () => {
		setQuery(none);
		setPage(1);
	};
	const remove = (ids: readonly TableKey[]) => {
		setRows(rows.filter((r) => !ids.includes(r.id)));
		setKeys(keys.filter((key) => !ids.includes(key)));
		Toast.success('已删除 ' + ids.length + ' 条记录');
	};
	const toggle = (row: Doc, enabled: boolean) => {
		setRows(rows.map((r) => (r.id === row.id ? { ...r, enabled } : r)));
		Toast.success((enabled ? '已启用「' : '已停用「') + row.title + '」');
	};
	const columns: DataColumn<Doc>[] = [
		{ key: 'title', title: '标题', ellipsis: true, width: 200 },
		{ key: 'category', title: '分类', width: 80 },
		{ key: 'owner', title: '负责人', width: 90 },
		{ key: 'score', title: '评分', width: 70, align: 'right' },
		{ key: 'due', title: '截止日期', width: 120 },
		{ key: 'status', title: '状态', dataIndex: 'enabled', type: 'boolean', width: 80 },
		{
			key: 'enabled',
			title: '启用',
			width: 80,
			render: ({ row }) => (
				<Switch size="small" checked={row.enabled} aria-label={'启用 ' + row.title} onChange={(v) => toggle(row, v)} />
			),
		},
	];
	function save() {
		void formApi.current?.validate().then((d) => {
			const title = String(d.title).trim();
			if (editing?.id === undefined) {
				const id = Math.max(0, ...rows.map((r) => r.id)) + 1;
				setRows([{ ...(d as Doc), id, title }, ...rows]);
				setKeyword('');
				setValues({});
				reset();
				Toast.success('已新建「' + title + '」');
			} else {
				setRows(rows.map((r) => (r.id === editing.id ? { ...r, ...d, title } : r)));
				Toast.success('已保存「' + title + '」');
			}
			setEditing(undefined);
		});
	}
	const edit = (row: Doc) => setEditing(row);
	return (
		<>
			<DataCrudTable
				rowKey="id"
				columns={columns}
				rows={filtered.slice(start, start + size)}
				onActionError={(error) => {
					Toast.error(error instanceof Error ? error.message : String(error));
				}}
				primaryActions={
					<Button
						theme="solid"
						type="primary"
						size="small"
						icon={<IconPlus />}
						onClick={() => setEditing({ category: categories[0], enabled: true, score: 60 })}
					>
						新建文档
					</Button>
				}
				actions={[
					{ key: 'edit', label: '编辑', icon: <IconEdit />, iconOnly: true, onClick: edit },
					{
						key: 'delete',
						label: '删除',
						icon: <IconDelete />,
						iconOnly: true,
						type: 'danger',
						confirmTitle: '删除文档',
						confirm: (row) => '确定删除「' + row.title + '」吗？',
						onClick: (row) => remove([row.id]),
					},
				]}
				selection={{ selectedRowKeys: keys, onChange: setKeys }}
				batchActions={[
					{
						key: 'delete',
						label: '批量删除',
						type: 'danger',
						confirmTitle: '批量删除文档',
						confirm: ({ selectedCount }) => '确定删除选中的 ' + selectedCount + ' 条记录吗？',
						onClick: ({ selectedRowKeys }) => remove(selectedRowKeys),
					},
				]}
				keyword={keyword}
				onKeywordChange={setKeyword}
				searchPlaceholder="搜索标题"
				filters={filters}
				filterValues={values}
				onFilterValuesChange={setValues}
				onSearch={(text, next) => {
					setQuery({ keyword: text, values: next });
					setPage(1);
				}}
				onResetFilters={reset}
				onRefresh={async () => {
					await new Promise((resolve) => setTimeout(resolve, 500));
					Toast.success('已刷新');
				}}
				pagination={{
					currentPage: current,
					pageSize: size,
					pageSizeOpts: [3, 5],
					showSizeChanger: true,
					total: filtered.length,
					onPageChange: setPage,
					onPageSizeChange: (n) => {
						setSize(n);
						setPage(1);
					},
				}}
				dragSort={
					!query.keyword && !Object.keys(query.values).length
						? {
								onMove: ({ drag, nextIndex }) => {
									const next = rows.slice();
									next.splice(start + drag.rowIndex, 1);
									next.splice(start + nextIndex, 0, drag.row);
									setRows(next);
									Toast.info('已调整「' + drag.row.title + '」的位置');
								},
							}
						: undefined
				}
			/>
			<Modal
				visible={editing !== undefined}
				title={editing?.id === undefined ? '新建文档' : '编辑文档'}
				okText="确定"
				cancelText="取消"
				onOk={save}
				onCancel={() => setEditing(undefined)}
			>
				{editing && (
					<Form
						labelPosition="left"
						labelWidth={80}
						initValues={editing}
						getFormApi={(api) => {
							formApi.current = api;
						}}
					>
						<Form.Input field="title" label="标题" rules={[{ required: true, message: '请输入标题' }]} />
						<Form.Select
							field="category"
							label="分类"
							filter
							optionList={categories.map((v) => ({ value: v, label: v }))}
						/>
						<Form.Input field="owner" label="负责人" />
						<Form.InputNumber field="score" label="评分" min={0} max={100} />
						<Form.DatePicker field="due" label="截止日期" type="date" />
						<Form.Switch field="enabled" label="启用" />
						<Form.TextArea field="note" label="备注" rows={2} />
					</Form>
				)}
			</Modal>
			<Typography.Text type="tertiary">拖动行首的手柄可调整顺序（无搜索条件时）。</Typography.Text>
		</>
	);
}
