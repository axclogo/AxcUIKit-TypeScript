import { useEffect, useState, type ReactNode } from 'react';
import { Radio, RadioGroup, Tag, Typography } from '@douyinfe/semi-ui';
import { IconDesktop, IconMoon, IconSun } from '@douyinfe/semi-icons';
import { createRoot } from 'react-dom/client';
import { ConditionExample } from '../packages/condition/demo/example.js';
import { JsonExample } from '../packages/json-editor/demo/example.js';
import { GraphExample } from '../packages/graph/demo/example.js';
import { CrudExample } from '../packages/table/demo/crud.js';
import { TableExample } from '../packages/table/demo/example.js';
import { setThemePreference, useThemePreference, type ThemePreference } from './theme.js';
// Like a host application, the gallery loads Semi's stylesheet once.
import '@douyinfe/semi-ui/dist/css/semi.min.css';
import './style.css';

import { DrawerExample } from '../packages/drawer/demo/example.js';
import { CodeExample } from '../packages/code-editor/demo/example.js';
import { FeedbackExample } from '../packages/feedback/demo/example.js';

const examples = {
	drawer: {
		name: 'Drawer',
		title: '详情抽屉',
		description: '打开详情，滚动长正文，或从详情继续查看历史版本。',
		component: DrawerExample,
		icon: 'M3 4h18v16H3zM12 4v16',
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
	{ value: 'light', label: '浅色', icon: <IconSun /> },
	{ value: 'system', label: '跟随系统', icon: <IconDesktop /> },
	{ value: 'dark', label: '深色', icon: <IconMoon /> },
];
function ThemeSwitch() {
	const current = useThemePreference();
	return (
		<RadioGroup
			type="button"
			aria-label="颜色主题"
			value={current}
			onChange={(event) => setThemePreference(event.target.value as ThemePreference)}
		>
			{themeChoices.map(({ value, label, icon }) => (
				<Radio key={value} value={value} aria-label={label}>
					{icon}
				</Radio>
			))}
		</RadioGroup>
	);
}
type Page = keyof typeof examples;
const pages: Page[] = ['condition', 'json-editor', 'table', 'table-crud', 'graph', 'drawer', 'feedback', 'code-editor'];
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
