# AxcUIKit-TypeScript

[English](./README.md) | 简体中文

[![CI](https://github.com/axclogo/AxcUIKit-TypeScript/actions/workflows/ci.yml/badge.svg)](https://github.com/axclogo/AxcUIKit-TypeScript/actions/workflows/ci.yml)

面向应用数据的 React / TypeScript 编辑组件集合。用于搭建查询筛选和条件树、配置 AI 判断规则，以及通过树形界面、参数表单和源码编辑任意 JSON 值。组件基于 [Semi UI](https://semi.design) 构建。应用提供 Semi 的样式与主题、业务逻辑与存储。

## 组件目录

| 模块                                                            | 功能                                                                                                         | 导入                              |
| --------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ | --------------------------------- |
| [Shared](./packages/shared/README.md)                           | 解析器与校验器共用的语言无关结构化错误类型。                                                                 | `@axclogo/uikit/shared`           |
| [Condition](./packages/condition/README.zh-CN.md)               | 查询构建器与条件编辑器、严格校验、AI 辅助草稿，以及通过 `@axclogo/eval` 执行的样本模拟。                     | `@axclogo/uikit/condition`        |
| [JSON Editor](./packages/json-editor/README.md)                 | 任意 JSON 根值、嵌套字段元数据、JSON Schema 转换、宿主文件控件、属性开关，以及可选的 CodeMirror 源码编辑器。 | `@axclogo/uikit/json-editor`      |
| [Decision Plugins](./packages/decision-plugins/README.zh-CN.md) | 前置条件、五种预置插件、必选后置条件、JSONPath 输出映射与模拟。                                              | `@axclogo/uikit/decision-plugins` |
| [Execution Reports](./packages/report/README.md)                | 只读策略、条件与插件执行报告，支持分支层级、筛选、折叠和 JSON 导出。                                         | `@axclogo/uikit/report`           |
| [Table](./packages/table/README.md)                             | 平面、树形、分析与 CRUD 表格，支持排序、显隐和填色。                                                         | `@axclogo/uikit/table`            |
| [Graph](./packages/graph/README.md)                             | 关系查看器（`/graph/relation`）与可编辑图工作台（`/graph/workbench`）。                                      | `@axclogo/uikit/graph`            |
| [Drawer](./packages/drawer/README.md)                           | 基于 Semi SideSheet 的抽屉，支持尺寸档位、固定标题、关闭按钮与可选底栏。                                     | `@axclogo/uikit/drawer`           |

| [Overlay](./packages/overlay/README.md) | Drawer、Dialog 与自定义浮层共享的顶层 Esc 仲裁、逻辑嵌套深度和焦点归还。 | `@axclogo/uikit/overlay` |
| [Code Editor](./packages/code-editor/README.md) | 通用 CodeMirror 编辑器，语言扩展由开发者配置。 | `@axclogo/uikit/code-editor` |
| [Feedback](./packages/feedback/README.md) | 标准弹窗、每行 2–3 个字段的表单弹窗、`notify` 提示、复制按钮，以及通用的 `useAsyncAction` 与 `useImeSafeEnter`。 | `@axclogo/uikit/feedback` |
| [Chat](./packages/chat/README.md) | AI 对话线程：流式 Markdown、推理、工具调用分组、审批与提问、排队消息，以及支持输入法和附件的输入框；附带不依赖 React 的数据核心。 | `@axclogo/uikit/chat` |
| [Diff](./packages/diff/README.md) | 只读的统一/并排差异查看器，附 unified diff 解析与行级差异计算。 | `@axclogo/uikit/diff` |
| [Log Viewer](./packages/log-viewer/README.md) | 虚拟滚动的只读日志查看器，支持 ANSI 颜色、跟随、换行、复制与下载。 | `@axclogo/uikit/log-viewer` |
| [List](./packages/list/README.md) | 支持贴底跟随与按 key 恢复滚动的虚拟列表，以及可拖动、可键盘排序的列表。 | `@axclogo/uikit/list` |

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

需要严格控制升级时请固定 npm 版本，例如 `npm install @axclogo/uikit@0.8.0`。包内自带 TypeScript 类型。
`@axclogo/uikit` 不提供根入口，必须使用下表中的显式子路径，避免未使用的编辑器或 CodeMirror 进入应用包。

| 用途                       | 导入路径                                     |
| -------------------------- | -------------------------------------------- |
| 共享结构化错误             | `@axclogo/uikit/shared`                      |
| Condition React 组件与契约 | `@axclogo/uikit/condition`                   |
| 无 React 的条件解析        | `@axclogo/uikit/condition/core`              |
| Condition 样式             | `@axclogo/uikit/condition/styles.css`        |
| JSON Editor React 组件     | `@axclogo/uikit/json-editor`                 |
| 无 React 的 JSON 解析      | `@axclogo/uikit/json-editor/core`            |
| JSON Editor 样式           | `@axclogo/uikit/json-editor/styles.css`      |
| 可选 CodeMirror 源码控件   | `@axclogo/uikit/json-editor/codemirror`      |
| 表格组件与契约             | `@axclogo/uikit/table`                       |
| 无 React 的表格工具        | `@axclogo/uikit/table/core`                  |
| 表格样式                   | `@axclogo/uikit/table/styles.css`            |
| 无图引擎的工作区与解析器   | `@axclogo/uikit/graph`                       |
| 无 React 的关系解析器      | `@axclogo/uikit/graph/core`                  |
| G6 关系图                  | `@axclogo/uikit/graph/relation`              |
| React Flow 图工作台        | `@axclogo/uikit/graph/workbench`             |
| 图样式                     | `@axclogo/uikit/graph/styles.css`            |
| 浮层 Esc 与焦点仲裁        | `@axclogo/uikit/overlay`                     |
| 抽屉                       | `@axclogo/uikit/drawer`                      |
| 抽屉样式                   | `@axclogo/uikit/drawer/styles.css`           |
| 代码编辑器                 | `@axclogo/uikit/code-editor`                 |
| 代码编辑器样式             | `@axclogo/uikit/code-editor/styles.css`      |
| 弹窗、表单、提示与复制     | `@axclogo/uikit/feedback`                    |
| Feedback 样式              | `@axclogo/uikit/feedback/styles.css`         |
| 决策插件                   | `@axclogo/uikit/decision-plugins`            |
| 决策插件样式               | `@axclogo/uikit/decision-plugins/styles.css` |
| 策略、条件与插件报告       | `@axclogo/uikit/report`                      |
| 报告样式                   | `@axclogo/uikit/report/styles.css`           |
| 虚拟与可排序列表           | `@axclogo/uikit/list`                        |
| 列表样式                   | `@axclogo/uikit/list/styles.css`             |
| 差异查看器与解析器         | `@axclogo/uikit/diff`                        |
| 无 React 的差异解析器      | `@axclogo/uikit/diff/core`                   |
| 差异样式                   | `@axclogo/uikit/diff/styles.css`             |
| 日志查看器与解析器         | `@axclogo/uikit/log-viewer`                  |
| 无 React 的日志解析器      | `@axclogo/uikit/log-viewer/core`             |
| 日志样式                   | `@axclogo/uikit/log-viewer/styles.css`       |
| 对话线程、输入框与队列     | `@axclogo/uikit/chat`                        |
| 无 React 的对话协议        | `@axclogo/uikit/chat/core`                   |
| Chat Markdown 渲染器       | `@axclogo/uikit/chat/markdown`               |
| Chat 样式                  | `@axclogo/uikit/chat/styles.css`             |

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
	ConditionEditor,
	emptyCondition,
	parseCondition,
	type ConditionValue,
	type ConditionField,
} from '@axclogo/uikit/condition';
import '@axclogo/uikit/condition/styles.css';

const fields: ConditionField[] = [
	{ name: 'title', label: '标题' },
	{ name: 'price', label: '价格', dataType: 'number' },
];

export function FilterEditor({ onSave }: { onSave: (value: ConditionValue) => void }) {
	const [value, setValue] = useState(emptyCondition);
	return (
		<>
			<ConditionEditor fields={fields} value={value} onChange={setValue} />
			<Button onClick={() => onSave(parseCondition(value, { fields }))}>保存</Button>
		</>
	);
}
```

JSON Editor 同样使用受控状态，并支持任意 JSON 根值：

```tsx
import { useState } from 'react';
import { JsonEditor, type JsonContent } from '@axclogo/uikit/json-editor';
import '@axclogo/uikit/json-editor/styles.css';

export function SettingsEditor() {
	const [content, setContent] = useState<JsonContent>({ kind: 'value', value: { enabled: true } });
	return <JsonEditor content={content} onChange={setContent} />;
}
```

JSON 编辑器只在首次显示源码模式时才懒加载 CodeMirror。
Condition 模拟器也不内置执行逻辑，应用必须显式传入兼容的 `@axclogo/eval` 函数。完整契约见上方组件文档。

## 共同设计原则

- 编辑器接收受控数据，通过回调传出值。数据存储、执行、联网和鉴权由宿主应用负责；可选模拟组件只调用应用传入的执行器函数。
- 核心模块独立于 React，负责解析、校验并提供可本地化的结构化错误。
- 控件均为 Semi UI 组件，只通过公开 props 定制。组件外观由 UIKit 负责，宿主只能通过少量公开样式变量和 Semi 主题做小范围调整。
- 各模块维护自己的公开 API、测试和文档。数据契约见组件指南。

[仓库架构](./docs/architecture.md) · [发包流程](./docs/releasing.md) · [贡献规则](https://github.com/axclogo/AxcUIKit-TypeScript/blob/main/AGENTS.md) · [更新记录](./CHANGELOG.md)

## 宿主定制

组件的设计由 UIKit 负责。宿主只能做下面几类小调整，不支持整体改造：

- **主题。** 颜色、字体和深色模式跟随宿主的 Semi 主题（`body[theme-mode="dark"]`）。
- **样式变量。** 每个组件只开放一小组 `--axc-<组件>-*` 变量，例如 `--axc-table-radius`、`--axc-table-header-compact-height`、`--axc-chat-user-bubble-background`、`--axc-graph-node-width`，覆盖外框圆角、边框色、背景色、强调色和少数关键尺寸。可以设在组件、任意祖先或 `:root` 上。完整清单见 [`scripts/style-contract.mjs`](./scripts/style-contract.mjs) 和各组件文档的 "Style variables" 一节。包内类名和其余样式值属于内部实现，任何版本都可能变化，覆盖它们不受支持。
- **属性。** 渲染组件的根节点接受 `className`、`style` 和原生 HTML 属性，并转发 ref（或 `CodeEditorHandle` 这类类型化句柄），用于布局和集成。包装组件透传底层公开 props：`tableProps`（Semi Table）、Dialog（Semi Modal）、Drawer（Semi SideSheet）、`FormDialog.formProps`（Semi Form 布局）、GraphWorkbench（React Flow），以及 RelationGraph 视图的 G6 `style`。Dialog 和 Drawer 沿用 Semi：`className` 在浮层外层，`style` 在面板上。

```css
.reports-page {
	--axc-table-radius: 4px;
	--axc-table-header-compact-height: 32px;
}
```

类型化的 props 按原样信任：非法组合由 TypeScript 拒绝，组件不在运行时重复校验，也不为误用兜底。只有解析入口处的未知数据（`parseCondition`、`parseJsonValue`、`parseChatMessages`、关系图数据、unified diff）才做校验。

## 开发

使用 Node.js 22.18 或更新版本。运行 `npm ci` 安装并构建，运行 `npm run verify` 检查格式、类型、架构边界、Lint、未使用代码、React 18 测试、公开 API 和打包体积。执行 `npx playwright install chromium` 后，`npm run test:browser` 在真实浏览器中检查输入框、图画布和宿主样式变量。运行 `npm run dev` 可在 [localhost:5178](http://127.0.0.1:5178) 打开统一组件示例页。可直接进入 [Table 示例](http://127.0.0.1:5178/#table) 拖动列、切换显隐和设置行颜色，也可切换到 Condition、JSON Editor 和 Graph。

[MIT 许可证](./LICENSE)

## 表格与图

0.7.0 新增平面表、树表、分析表和 CRUD 表。组件从 `@axclogo/uikit/table` 导入，同时引入 `@axclogo/uikit/table/styles.css`。每张表都要提供稳定的 `rowKey`。使用分析表高级筛选时，还需引入 `@axclogo/uikit/condition/styles.css`。[表格用法和示例](./packages/table/README.md)

仅解析关系数据可使用 `@axclogo/uikit/graph/core`。关系图从 `@axclogo/uikit/graph/relation` 导入，需要安装 `@antv/g6@^5.1.1`。工作台从 `@axclogo/uikit/graph/workbench` 导入，需要安装 `@xyflow/react@12.11.1` 和 `@dagrejs/dagre@3.1.4`，并引入 `@xyflow/react/dist/style.css`。每个入口只引用自己的图引擎，只用关系图时不需要装 React Flow 和 Dagre。`@axclogo/uikit/graph` 只有不依赖图引擎的工作区布局组件。都要引入 `@axclogo/uikit/graph/styles.css`。[图组件用法和示例](./packages/graph/README.md)

详情抽屉从 `@axclogo/uikit/drawer` 导入，并引入 `@axclogo/uikit/drawer/styles.css`。代码编辑器从 `@axclogo/uikit/code-editor` 导入，可按需加载 JSON、SQL 和 Markdown 语言扩展。[Drawer 示例](http://127.0.0.1:5178/#drawer) · [Code Editor 示例](http://127.0.0.1:5178/#code-editor)

插件示例直接运行已发布的 `@axclogo/eval` 0.6.0 web 包。`@axclogo/eval`（`^0.6.0`）是可选 peer：Condition、Decision Plugins 和 Report 引用了它的类型，使用这些入口时需要安装。运行 `npm run dev` 后打开 [Condition](http://127.0.0.1:5178/#condition) 并切换到「插件判断」，可操作五种预置插件及一个自定义插件。AI／小模型／已有脚本使用明确标注的本地演示回调；HTTP 和 JavaScript 使用真实浏览器执行。

完整聊天草稿、带会话及版本检查的替换与排队消息取回见 [Chat 接入契约](./packages/chat/README.md#complete-drafts-and-asynchronous-queue-recall)。Semi 2.79 开发模式 StrictMode 的 Portal 限制及已验证的显隐方式见 [Feedback 文档](./packages/feedback/README.md#react-18-strictmode-and-semi-279-portals)。

宿主接入检查覆盖命名多选聊天提示、输入栏名称/占位文字、发送者名称显示控制和文档级 Markdown 引用解析。对应验收命令为 `npm run verify`、`npm run test:relation-build` 与 `npm run test:composer-browser`。仅用于 DOM 测试环境的几何辅助保留在仓库测试目录，不随生产包发布。
