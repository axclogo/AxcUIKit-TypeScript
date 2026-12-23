import { useEffect, useState, type ReactNode } from 'react';
import { Radio, RadioGroup, Tag, Typography } from '@douyinfe/semi-ui';
import { IconDesktop, IconMoon, IconSun } from '@douyinfe/semi-icons';
import { createRoot } from 'react-dom/client';
import { ConditionExample } from '../packages/condition/demo/example.js';
import { JsonExample } from '../packages/json-editor/demo/example.js';
import { GraphExample } from '../packages/graph/demo/example.js';
import { CrudExample } from '../packages/table/demo/crud.js';
import { TableExample } from '../packages/table/demo/example.js';
import { DrawerExample } from '../packages/drawer/demo/example.js';
import { CodeExample } from '../packages/code-editor/demo/example.js';
import { FeedbackExample } from '../packages/feedback/demo/example.js';
import { ListExample } from '../packages/list/demo/example.js';
import { DiffExample } from '../packages/diff/demo/example.js';
import { LogViewerExample } from '../packages/log-viewer/demo/example.js';
import { ChatExample } from '../packages/chat/demo/example.js';
import { ReportExample } from '../packages/report/demo/example.js';
import { setThemePreference, useThemePreference, type ThemePreference } from './theme.js';
// Like a host application, the gallery loads Semi's stylesheet once.
import '@douyinfe/semi-ui/dist/css/semi.min.css';
import './style.css';

const examples = {
	drawer: {
		name: 'Drawer',
		title: '详情抽屉',
		description: '打开详情，滚动长正文，或从详情继续查看历史版本。',
		component: DrawerExample,
		icon: 'M3 4h18v16H3zM12 4v16',
	},
	chat: {
		name: 'Chat',
		title: 'AI 对话',
		description:
			'模拟一段多 Agent 的流式对话：推理、并发工具调用（含一次失败）、工件、审批与提问卡片、排队消息和附件上传；切换线程查看草稿隔离与滚动恢复。',
		component: ChatExample,
		icon: 'M4 5h16v11H9l-5 4zM8 9h8M8 12h6',
	},
	diff: {
		name: 'Diff',
		title: '差异查看器',
		description: '在合并视图与分栏视图之间切换，对比两段文本或已解析的 unified diff，并查看截断与二进制提示。',
		component: DiffExample,
		icon: 'M12 3v18M5 8h4M7 6v4M15 16h4',
	},
	'log-viewer': {
		name: 'Log Viewer',
		title: '日志查看器',
		description: '实时追加带 ANSI 颜色的日志，往上翻后暂停跟随；切换自动换行，或载入十万行查看虚拟滚动。',
		component: LogViewerExample,
		icon: 'M4 5h16v14H4zM7 9l3 3-3 3M12 15h5',
	},
	list: {
		name: 'List',
		title: '虚拟列表与排序列表',
		description: '在五千条的列表里追加内容观察贴底跟随，往上翻后出现「回到底部」；拖动手柄或用上下方向键调整排序。',
		component: ListExample,
		icon: 'M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01',
	},
	feedback: {
		name: 'Feedback',
		title: '弹窗与提示',
		description:
			'打开三档宽度的弹窗、异步确认的成功与失败、每行一到三列的表单弹窗；点击提示按钮查看四类提示的样式和时长。',
		component: FeedbackExample,
		icon: 'M4 5h16v11H8l-4 4zM8 9h8M8 12h5',
	},
	'code-editor': {
		name: 'Code Editor',
		title: '代码编辑器',
		description: '切换语言并编辑文本。在 SQL 示例中输入 SELECT * FROM 后按 Ctrl+Space 可查看表名补全。',
		component: CodeExample,
		icon: 'm8 7-5 5 5 5m8-10 5 5-5 5m-3-14-3 18',
	},
	report: {
		name: 'Report',
		title: '策略执行报告',
		description: '按策略、If / Else if / Else、嵌套条件组和单条条件展示冻结报告；支持筛选、折叠与 JSON 导出。',
		component: ReportExample,
		icon: 'M5 3h14v18H5zM8 7h8M8 11h8M8 15h5',
	},
	condition: {
		name: 'Condition',
		title: '条件选择器',
		description: '固定条件直接组合规则；插件判断在前置、插件和后置条件中复用同一个条件编辑器。',
		component: ConditionExample,
		icon: 'M4 6h16M4 12h16M4 18h16M8 3v6M16 9v6M10 15v6',
	},
	'json-editor': {
		name: 'JSON Editor',
		title: 'JSON 编辑器',
		description: '在参数和 JSON 源码之间切换，编辑同一份数据。',
		component: JsonExample,
		icon: 'M9 4H7v5l-3 3 3 3v5h2M15 4h2v5l3 3-3 3v5h-2',
	},
	table: {
		name: 'Table',
		title: '分析表格',
		description: '打开「列设置」拖动字段、切换显隐；打开「填色规则」选择色块，查看命中行的变化。',
		component: TableExample,
		icon: 'M3 4h18v16H3zM3 9h18M9 9v11M3 14h18',
	},
	'table-crud': {
		name: 'Table · CRUD',
		title: '文档管理列表',
		description: '新建、编辑或删除文档，也可以跨页勾选后批量删除。示例数据仅保存在当前页面。',
		component: CrudExample,
		icon: 'M3 4h18v16H3zM3 9h18M9 9v11M3 14h18',
	},
	graph: {
		name: 'Graph',
		title: '图画布',
		description: '在关系图中搜索节点；切换到节点编辑器，拖动节点或从右侧连接点拉线到下一节点。',
		component: GraphExample,
		icon: 'M6 7l10 8M7 17l8-10M3 4h5v5H3zM15 3h5v5h-5zM15 15h5v5h-5zM3 15h5v5H3z',
	},
};
const themeChoices: { value: ThemePreference; label: string; icon: ReactNode }[] = [
	{ value: 'light', label: '浅色', icon: <IconSun aria-hidden /> },
	{ value: 'system', label: '跟随系统', icon: <IconDesktop aria-hidden /> },
	{ value: 'dark', label: '深色', icon: <IconMoon aria-hidden /> },
];
function ThemeSwitch() {
	const current = useThemePreference();
	return (
		<RadioGroup
			type="button"
			aria-label="颜色主题"
			style={{ flexShrink: 0 }}
			value={current}
			onChange={(event) => setThemePreference(event.target.value as ThemePreference)}
		>
			{themeChoices.map(({ value, label, icon }) => (
				// Semi Radio is named by its content, so the label is hidden text beside the decorative icon.
				<Radio key={value} value={value}>
					{icon}
					<span className="theme-label">{label}</span>
				</Radio>
			))}
		</RadioGroup>
	);
}
type Page = keyof typeof examples;
const pages: Page[] = [
	'chat',
	'condition',
	'report',
	'json-editor',
	'table',
	'table-crud',
	'graph',
	'drawer',
	'feedback',
	'list',
	'diff',
	'log-viewer',
	'code-editor',
];
function pageFromHash(): Page {
	const id = window.location.hash.slice(1);
	return pages.find((key) => key === id) ?? 'table';
}
function Gallery() {
	const [page, setPage] = useState(pageFromHash);
	useEffect(() => {
		const navigate = () => setPage(pageFromHash());
		window.addEventListener('hashchange', navigate);
		return () => window.removeEventListener('hashchange', navigate);
	}, []);
	const { component: Example, name, title, description } = examples[page];
	useEffect(() => {
		document.title = name + ' · AxcUIKit 组件示例';
	}, [name]);
	return (
		<div className="gallery">
			<aside className="gallery-sidebar">
				<div className="gallery-brand">
					<svg width="31" height="31" viewBox="0 0 32 32" fill="none" aria-hidden="true">
						<rect width="32" height="32" rx="9" fill="url(#brand)" />
						<defs>
							<linearGradient id="brand" x1="0" y1="0" x2="32" y2="32">
								<stop stopColor="#818cf8" />
								<stop offset="1" stopColor="#6366f1" />
							</linearGradient>
						</defs>
						<path d="m6 23 8-15h4l8 15h-5l-5-10-5 10z" fill="#fff" />
					</svg>
					AxcUIKit
				</div>
				<nav aria-label="组件示例">
					{pages.map((key) => (
						<a key={key} href={'#' + key} aria-current={key === page ? 'page' : undefined}>
							<svg
								viewBox="0 0 24 24"
								width="18"
								height="18"
								fill="none"
								stroke="currentColor"
								strokeWidth="1.6"
								strokeLinecap="round"
								strokeLinejoin="round"
								aria-hidden="true"
							>
								<path d={examples[key].icon} />
							</svg>
							{examples[key].name}
						</a>
					))}
				</nav>
			</aside>
			<main className="gallery-main">
				<header className="gallery-intro">
					<div className="gallery-intro-top">
						<Tag color="indigo">@axclogo/uikit/{page === 'table-crud' ? 'table' : page}</Tag>
						<ThemeSwitch />
					</div>
					<Typography.Title heading={2}>{title}</Typography.Title>
					<Typography.Paragraph type="tertiary">{description}</Typography.Paragraph>
				</header>
				<div className="gallery-preview" key={page}>
					<Example />
				</div>
			</main>
		</div>
	);
}
createRoot(document.getElementById('root')!).render(<Gallery />);
