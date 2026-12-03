# AxcUIKit-TypeScript

[English](./README.md) | 简体中文

[![CI](https://github.com/axclogo/AxcUIKit-TypeScript/actions/workflows/ci.yml/badge.svg)](https://github.com/axclogo/AxcUIKit-TypeScript/actions/workflows/ci.yml)

面向应用数据的 React / TypeScript 编辑组件集合。用于搭建查询筛选和条件树、配置 AI 判断规则，以及通过树形界面、参数表单和源码编辑任意 JSON 值。组件基于 [Semi UI](https://semi.design) 构建。应用提供 Semi 的样式与主题、业务逻辑与存储。

## 组件目录

| 模块                                                            | 功能                                                                                                                              | 导入                              |
| --------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- | --------------------------------- |
| [Condition](./packages/condition/README.zh-CN.md)               | 查询构建器与条件编辑器、严格校验、AI 辅助草稿，以及通过 `@axclogo/eval` 执行的样本模拟。                                          | `@axclogo/uikit/condition`        |
| [JSON Editor](./packages/json-editor/README.md)                 | 任意 JSON 根值、嵌套字段元数据、JSON Schema 转换、宿主文件控件、属性开关，以及可选的 CodeMirror 源码编辑器。                      | `@axclogo/uikit/json-editor`      |
| [Decision Plugins](./packages/decision-plugins/README.zh-CN.md) | 前置条件、五种预置插件、必选后置条件、JSONPath 输出映射与模拟。                                                                   | `@axclogo/uikit/decision-plugins` |
| [Table](./packages/table/README.md)                             | 平面、树形、分析与 CRUD 表格，支持排序、显隐和填色。                                                                              | `@axclogo/uikit/table`            |
| [Graph](./packages/graph/README.md)                             | 关系查看器（`/graph/relation`）与可编辑图工作台（`/graph/workbench`）。                                                           | `@axclogo/uikit/graph`            |
| [Drawer](./packages/drawer/README.md)                           | 基于 Semi SideSheet 的抽屉，支持尺寸档位、固定标题、关闭按钮与可选底栏。                                                          | `@axclogo/uikit/drawer`           |
| [Code Editor](./packages/code-editor/README.md)                 | 通用 CodeMirror 编辑器，语言扩展由开发者配置。                                                                                    | `@axclogo/uikit/code-editor`      |
| [Feedback](./packages/feedback/README.md)                       | 标准弹窗、每行 2–3 个字段的表单弹窗、`notify` 提示、复制按钮，以及通用的 `useAsyncAction` 与 `useImeSafeEnter`。                  | `@axclogo/uikit/feedback`         |
| [Chat](./packages/chat/README.md)                               | AI 对话线程：流式 Markdown、推理、工具调用分组、审批与提问、排队消息，以及支持输入法和附件的输入框；附带不依赖 React 的数据核心。 | `@axclogo/uikit/chat`             |
| [Diff](./packages/diff/README.md)                               | 只读的统一/并排差异查看器，附 unified diff 解析与行级差异计算。                                                                   | `@axclogo/uikit/diff`             |
| [Log Viewer](./packages/log-viewer/README.md)                   | 虚拟滚动的只读日志查看器，支持 ANSI 颜色、跟随、换行、复制与下载。                                                                | `@axclogo/uikit/log-viewer`       |
| [List](./packages/list/README.md)                               | 支持贴底跟随与按 key 恢复滚动的虚拟列表，以及可拖动、可键盘排序的列表。                                                           | `@axclogo/uikit/list`             |

## 安装

```sh
npm install @axclogo/uikit
```

要求 Node.js 22.18 或更新版本。React 18.3、React DOM 与 Semi UI（`@douyinfe/semi-ui`、`@douyinfe/semi-icons`
`^2.79.0`，以 2.79.0 开发和测试）是 peer dependency。Semi UI 2.79.0 无法在 React 19 上运行，因此组件只支持 React 18：

```sh
npm install @axclogo/uikit react@18 react-dom@18 @douyinfe/semi-ui@2.79.0 @douyinfe/semi-icons@2.79.0
```

应用全局引入一次 Semi 样式（`@douyinfe/semi-ui/dist/css/semi.min.css`），按需提供 Semi `LocaleProvider`，并通过
`body[theme-mode="dark"]` 切换深色。UIKit 不引入 Semi CSS、不覆盖 `.semi-*` 类，颜色全部取自 Semi token，因此组件跟随宿主主题。
组件文案为中文。

需要严格控制升级时请固定 npm 版本，例如 `npm install @axclogo/uikit@0.7.0`。包内自带 TypeScript 类型。
`@axclogo/uikit` 不提供根入口，必须使用下表中的显式子路径，避免未使用的编辑器或 CodeMirror 进入应用包。

| 用途                       | 导入路径                                |
| -------------------------- | --------------------------------------- |
| Condition React 组件与契约 | `@axclogo/uikit/condition`              |
| 无 React 的条件解析        | `@axclogo/uikit/condition/core`         |
| Condition 样式             | `@axclogo/uikit/condition/styles.css`   |
| JSON Editor React 组件     | `@axclogo/uikit/json-editor`            |
| 无 React 的 JSON 解析      | `@axclogo/uikit/json-editor/core`       |
| JSON Editor 样式           | `@axclogo/uikit/json-editor/styles.css` |
| 可选 CodeMirror 源码控件   | `@axclogo/uikit/json-editor/codemirror` |

只有测试尚未发布的提交时才从 Git 安装。必须固定 tag 或 commit，因为 Git 安装会执行仓库构建：

```sh
npm install github:axclogo/AxcUIKit-TypeScript#COMMIT_SHA
```

## 基本使用

Condition 使用受控状态。在应用入口或组件包中导入一次样式，并在持久化草稿前显式解析：

```tsx
import { useState } from 'react';
import { Button } from '@douyinfe/semi-ui';
import {
	AxcCondition,
	emptyCondition,
	parseCondition,
	type AxcConditionValue,
	type ConditionField,
} from '@axclogo/uikit/condition';
import '@axclogo/uikit/condition/styles.css';

const fields: ConditionField[] = [
	{ name: 'title', label: '标题' },
	{ name: 'price', label: '价格', dataType: 'number' },
];

export function FilterEditor({ onSave }: { onSave: (value: AxcConditionValue) => void }) {
	const [value, setValue] = useState(emptyCondition);
	return (
		<>
			<AxcCondition fields={fields} value={value} onChange={setValue} />
			<Button onClick={() => onSave(parseCondition(value, { fields }))}>保存</Button>
		</>
	);
}
```

JSON Editor 同样使用受控状态，并支持任意 JSON 根值：

```tsx
import { useState } from 'react';
import { JsonObjectEditor, type JsonContent } from '@axclogo/uikit/json-editor';
import '@axclogo/uikit/json-editor/styles.css';

export function SettingsEditor() {
	const [content, setContent] = useState<JsonContent>({ kind: 'value', value: { enabled: true } });
	return <JsonObjectEditor content={content} onChange={setContent} />;
}
```

JSON 编辑器只在首次显示源码模式时才懒加载 CodeMirror。
Condition 模拟器也不内置执行逻辑，应用必须显式传入兼容的 `@axclogo/eval` 函数。完整契约见上方组件文档。

## 共同设计原则

- 编辑器接收受控数据，通过回调传出值。数据存储、执行、联网和鉴权由宿主应用负责；可选模拟组件只调用应用传入的执行器函数。
- 核心模块独立于 React，负责解析、校验并提供可本地化的结构化错误。
- 控件均为 Semi UI 组件，只通过公开 props 定制。模块样式只用 Semi token 布局自身的类。
- 各模块维护自己的公开 API、测试和文档。数据契约见组件指南。

[仓库架构](./docs/architecture.md) · [发包流程](./docs/releasing.md) · [贡献规则](https://github.com/axclogo/AxcUIKit-TypeScript/blob/main/AGENTS.md) · [更新记录](./CHANGELOG.md)

## 开发

使用 Node.js 22.18 或更新版本。运行 `npm ci` 安装并构建，运行 `npm run verify` 检查格式、类型、架构边界、Lint、未使用代码、React 18 测试、公开 API 和打包体积。运行 `npm run dev` 可在 [localhost:5178](http://127.0.0.1:5178) 打开统一组件示例页。可直接进入 [Table 示例](http://127.0.0.1:5178/#table) 拖动列、切换显隐和设置行颜色，也可切换到 Condition、JSON Editor 和 Graph。

[MIT 许可证](./LICENSE)

## 表格与图

0.7.0 新增平面表、树表、分析表和 CRUD 表。组件从 `@axclogo/uikit/table` 导入，同时引入 `@axclogo/uikit/table/styles.css`。每张表都要提供稳定的 `rowKey`。使用分析表高级筛选时，还需引入 `@axclogo/uikit/condition/styles.css`。[表格用法和示例](./packages/table/README.md)

仅解析关系数据可使用 `@axclogo/uikit/graph/core`。关系图从 `@axclogo/uikit/graph/relation` 导入，需要安装 `@antv/g6@5.1.1`。工作台从 `@axclogo/uikit/graph/workbench` 导入，需要安装 `@xyflow/react@12.11.1` 和 `@dagrejs/dagre@3.1.4`，并引入 `@xyflow/react/dist/style.css`。每个入口只引用自己的图引擎，只用关系图时不需要装 React Flow 和 Dagre。`@axclogo/uikit/graph` 只有不依赖图引擎的工作区布局组件。都要引入 `@axclogo/uikit/graph/styles.css`。[图组件用法和示例](./packages/graph/README.md)

详情抽屉从 `@axclogo/uikit/drawer` 导入，并引入 `@axclogo/uikit/drawer/styles.css`。代码编辑器从 `@axclogo/uikit/code-editor` 导入，可按需加载 JSON、SQL 和 Markdown 语言扩展。[Drawer 示例](http://127.0.0.1:5178/#drawer) · [Code Editor 示例](http://127.0.0.1:5178/#code-editor)

插件示例直接运行已发布的 `@axclogo/eval` 0.4 web 构建（锁定版本的开发依赖）。运行 `npm run dev` 后打开 [Condition](http://127.0.0.1:5178/#condition) 并切换到「插件判断」，可操作五种预置插件及一个自定义插件。AI／小模型／已有脚本使用明确标注的本地演示回调；HTTP 和 JavaScript 使用真实浏览器执行。

## 0.8.0 宿主接入

图形画布按依赖拆分：从 `@axclogo/uikit/graph/relation` 导入 `RelationGraph`，从 `@axclogo/uikit/graph/workbench` 导入 `GraphWorkbench`。公共 `graph` 入口只保留无引擎依赖的布局组件和解析器，不提供兼容别名。RelationGraph 只需 G6，Workbench 需要 React Flow 和 Dagre；三者均为按子路径选择的可选 peer。

`Dialog` 支持 `closeOnly`/`closeText`；`notify.*` 支持一个 `{ action: { text, onClick } }` 按钮，保持原时长；`Drawer.subtitle` 在标题下显示描述。Chat 补齐外部草稿控制、输入栏插槽、占位文字和可访问名称、多选确认区域、输入法安全的 Esc 取消编辑、内容块标识、工具原名提示、发送者名称显示控制以及 CommonMark 引用链接。详见 [Chat 接入说明](packages/chat/README.md#host-integration-08) 和 [jsdom 测试辅助入口](packages/testing/README.md)。

验收命令：`npm run verify`、`npm run test:relation-build`（Vite 7、未安装 React Flow/Dagre）、`npm run test:composer-browser`（亮暗色悬停和聚焦截图）。通过 `npm install github:axclogo/AxcUIKit-TypeScript#<commit>` 固定远端完整 commit；Git 安装会执行 `prepare`，构建源码与声明文件。
