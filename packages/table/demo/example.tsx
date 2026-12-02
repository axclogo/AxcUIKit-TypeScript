import { useState } from 'react';
import { notify } from '@axclogo/uikit/feedback';
import '../../feedback/src/styles.css';
import { IconDelete, IconEdit } from '@douyinfe/semi-icons';
import {
	DataAnalysisTable,
	type AnalysisConfig,
	type DataColumn,
	type DataAnalysisField,
	type TableKey,
} from '../src/index.js';
import type { AxcConditionValue } from '@axclogo/uikit/condition';
import '../../list/src/styles.css';
import '../src/styles.css';
const records = [
	{
		id: 'D-1048',
		title: '界面设计指南：布局、间距与组件使用约定',
		category: '设计',
		owner: '林溪',
		status: '待复核',
		score: 82,
		archived: false,
		updated: '2026-11-26',
	},
	{
		id: 'D-1047',
		title: '组件命名约定',
		category: '开发',
		owner: '陈简',
		status: '已完成',
		score: 95,
		archived: true,
		updated: '2026-11-25',
	},
	{
		id: 'D-1046',
		title: '可访问性检查清单',
		category: '质量',
		owner: '沈月',
		status: '进行中',
		score: 64,
		archived: false,
		updated: '2026-11-24',
	},
	{
		id: 'D-1045',
		title: '颜色与对比度',
		category: '设计',
		owner: '林溪',
		status: '已完成',
		score: 90,
		archived: true,
		updated: '2026-11-23',
	},
	{
		id: 'D-1044',
		title: '发布前检查项',
		category: '质量',
		owner: '陈简',
		status: '待复核',
		score: 71,
		archived: false,
		updated: '2026-11-22',
	},
	{
		id: 'D-1043',
		title: '键盘交互规范',
		category: '开发',
		owner: '沈月',
		status: '进行中',
		score: 58,
		archived: false,
		updated: '2026-11-21',
	},
	{
		id: 'D-1042',
		title: '图标绘制规范',
		category: '设计',
		owner: '林溪',
		status: '已完成',
		score: 88,
		archived: true,
		updated: '2026-11-20',
	},
	{
		id: 'D-1041',
		title: '文档维护手册',
		category: '开发',
		owner: '陈简',
		status: '待复核',
		score: 76,
		archived: false,
		updated: '2026-11-19',
	},
];
type RecordRow = (typeof records)[number];
const columns = [
	{ key: 'title', title: '标题', width: 200, ellipsis: true },
	{ key: 'category', title: '分类', width: 80 },
	{ key: 'owner', title: '负责人', width: 90 },
	{ key: 'status', title: '状态', width: 90 },
	{ key: 'score', title: '评分', width: 70, align: 'right' },
	{ key: 'archived', title: '归档', width: 80, type: 'boolean' },
	{ key: 'updated', title: '更新时间', width: 120 },
	{ key: 'id', title: '编号', width: 90 },
] satisfies (DataColumn<RecordRow> & { key: keyof RecordRow; title: string })[];
const labels: Record<string, string> = Object.fromEntries(columns.map((c) => [c.key, c.title]));
/** Search scope groups; ungrouped searchable fields sit at the top level. */
const scopes: Record<string, string | undefined> = {
	title: undefined,
	id: undefined,
	category: '分类与人员',
	owner: '分类与人员',
};
const fields: DataAnalysisField[] = [
	{
		name: 'status',
		label: '状态',
		dataType: 'enum',
		colorable: true,
		conditionable: true,
		sortable: true,
		options: ['待复核', '已完成', '进行中'].map((value) => ({ value, label: value })),
		searchable: true,
		group: '分类与人员',
	},
	{ name: 'score', label: '评分', dataType: 'number', colorable: true, conditionable: true, sortable: true },
	{ name: 'archived', label: '归档', dataType: 'boolean', colorable: true, conditionable: true },
	...columns
		.filter((c) => !['status', 'score', 'archived'].includes(c.key))
		.map((c) => ({
			name: c.key,
			label: labels[c.key],
			dataType: 'string' as const,
			colorable: true,
			conditionable: true,
			sortable: true,
			searchable: true,
			group: scopes[c.key],
		})),
];
const initial: AnalysisConfig = {
	keyword: '',
	condition: null,
	sorters: [],
	columns: { visible: columns.map((c) => c.key), order: [], fixed: {}, widths: {} },
	rowHeight: 'compact',
	colorRules: [
		{
			id: 'review',
			name: '状态 等于 待复核 橙',
			condition: { combinator: 'and', not: false, rules: [{ field: 'status', operator: '=', value: '待复核' }] },
			color: 'orange',
		},
	],
};
/** The host evaluates filters; this sample covers the operators the demo fields offer. */
function matches(row: RecordRow, group: AxcConditionValue): boolean {
	const test = (node: AxcConditionValue['rules'][number]): boolean => {
		if ('rules' in node) return matches(row, node);
		const cell = row[node.field as keyof RecordRow];
		const value = node.value;
		const list = Array.isArray(value) ? value.map(String) : [];
		const text = String(cell);
		const target = String(value);
		const num = Number(cell);
		switch (node.operator) {
			case '=':
				return text === target;
			case '!=':
				return text !== target;
			case '>':
				return num > Number(value);
			case '>=':
				return num >= Number(value);
			case '<':
				return num < Number(value);
			case '<=':
				return num <= Number(value);
			case 'between':
				return list.length === 2 && num >= Number(list[0]) && num <= Number(list[1]);
			case 'contains':
				return text.includes(target);
			case 'doesNotContain':
				return !text.includes(target);
			case 'beginsWith':
				return text.startsWith(target);
			case 'endsWith':
				return text.endsWith(target);
			case 'in':
				return list.includes(text);
			case 'notIn':
				return !list.includes(text);
			case 'null':
				return text === '';
			default:
				return text !== '';
		}
	};
	const hit = group.combinator === 'and' ? group.rules.every(test) : group.rules.some(test);
	return group.not ? !hit : hit;
}
export function TableExample() {
	const [config, setConfig] = useState(initial);
	const [page, setPage] = useState(1);
	const [size, setSize] = useState(5);
	const [keys, setKeys] = useState<readonly TableKey[]>([]);
	const keyword = config.keyword.trim().toLowerCase();
	const sorter = config.sorters[0];
	const rows = records
		.filter(
			(row) =>
				(config.searchField ? [row[config.searchField as keyof RecordRow]] : Object.values(row)).some((value) =>
					String(value).toLowerCase().includes(keyword),
				) &&
				(!config.condition || matches(row, config.condition.query)),
		)
		.sort((a, b) => {
			if (!sorter) return 0;
			const x = a[sorter.field as keyof RecordRow];
			const y = b[sorter.field as keyof RecordRow];
			return (x < y ? -1 : x > y ? 1 : 0) * (sorter.direction === 'asc' ? 1 : -1);
		});
	const current = Math.min(page, Math.max(1, Math.ceil(rows.length / size)));
	return (
		<DataAnalysisTable
			title="文档目录"
			summary={'共 ' + records.length + ' 份文档，当前显示 ' + rows.length + ' 份'}
			rows={rows.slice((current - 1) * size, current * size)}
			columns={columns}
			fields={fields}
			rowKey="id"
			config={config}
			onConfigChange={(next) => {
				setConfig(next);
				setPage(1);
			}}
			searchPlaceholder="搜索文档"
			searchMode="submit"
			onSearch={(text, field) => {
				notify.info(text ? '在' + (field ? labels[field] : '全部字段') + '中搜索：' + text : '已清除关键词');
			}}
			onRefresh={async () => {
				await new Promise((resolve) => setTimeout(resolve, 600));
				notify.success('已刷新');
			}}
			onActionError={(error) => {
				notify.error(error instanceof Error ? error : String(error));
			}}
			selection={{ selectedRowKeys: keys, onChange: setKeys }}
			batchActions={[
				{
					key: 'archive',
					label: '批量归档',
					onClick: ({ selectedCount }) => {
						notify.success('已归档 ' + selectedCount + ' 份文档');
					},
				},
			]}
			actionOverflow={1}
			actions={[
				{
					key: 'edit',
					label: '编辑',
					icon: <IconEdit />,
					onClick: (row) => {
						notify.info('编辑 ' + row.id);
					},
				},
				{
					key: 'delete',
					label: '删除',
					icon: <IconDelete />,
					type: 'danger',
					confirmTitle: '删除文档',
					confirm: (row) => '确定删除「' + row.title + '」吗？',
					onClick: (row) => {
						notify.success('已删除 ' + row.id);
					},
				},
			]}
			pagination={{
				currentPage: current,
				pageSize: size,
				total: rows.length,
				pageSizeOpts: [5, 10],
				showSizeChanger: true,
				onPageChange: setPage,
				onPageSizeChange: (n) => {
					setSize(n);
					setPage(1);
				},
			}}
		/>
	);
}
