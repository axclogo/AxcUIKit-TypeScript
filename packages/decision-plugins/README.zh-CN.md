# 决策插件

[English](README.md)

基于 Semi UI 的受控 React 编辑器：可选前置条件、一个选中的插件、必填后置条件。界面为中文。入口为 `@axclogo/uikit/decision-plugins`；普通条件编辑仍可通过 `@axclogo/uikit/condition` 独立使用。

## 安装与接入

```sh
npm install @axclogo/uikit @axclogo/eval react react-dom @douyinfe/semi-ui@2.79.0 @douyinfe/semi-icons@2.79.0
```

需要 React 18。宿主应用负责引入 Semi 的主题。内嵌的代码和 JSON 视图随 `document.body` 的 `theme-mode` 属性切换明暗。

Eval 版本须包含 `pluginInput`、`validatePlugin`、`projectPluginOutputs`、`evaluatePlugin` 四个导出。Eval 由应用显式安装；其 npm 入口需要支持 WebAssembly 的浏览器打包器，无需单独调用初始化函数。

```tsx
import { useMemo, useState } from 'react';
import * as evaluator from '@axclogo/eval';
import {
	PluginDecisionEditor,
	builtinDecisionPlugins,
	newPluginPlan,
	type PluginPlan,
} from '@axclogo/uikit/decision-plugins';
import '@axclogo/uikit/condition/styles.css';
import '@axclogo/uikit/json-editor/styles.css';
import '@axclogo/uikit/decision-plugins/styles.css';

const catalog = {
	fields: [{ name: 'minimum', label: '最低分', dataType: 'number' as const }],
};

export function RuleEditor() {
	const plugins = useMemo(() => builtinDecisionPlugins().filter((plugin) => plugin.id === 'javascript'), []);
	const [plan, setPlan] = useState<PluginPlan>(() => {
		const draft = newPluginPlan(plugins[0]);
		return {
			...draft,
			config: { code: 'return { score: input.minimum + 1 };' },
			inputs: { minimum: 'minimum' },
			outputs: [{ key: 'score', path: '$.score', type: 'number' }],
			postcondition: {
				combinator: 'and',
				not: false,
				rules: [{ field: 'plugin.score', operator: '>=', valueSource: 'field', value: 'minimum' }],
			},
		};
	});
	return (
		<PluginDecisionEditor
			value={plan}
			onChange={setPlan}
			catalog={catalog}
			evaluator={evaluator}
			plugins={plugins}
			samples={[{ id: 'one', label: '样本', record: { minimum: 80 } }]}
		/>
	);
}
```

`newPluginPlan` 创建包含空后置条件的草稿，执行、保存前须补全。传入 `onSave` 后显示保存操作，保存前会校验完整规则。
运行时辅助函数均为公开导出：`indexDecisionPlugins`、`newPluginPlan`、`isIdentifier`、`recordInputs`、
`pluginConditionFields`、`createPluginEvaluator`、`runPluginDecision`、`runPluginReport`、`requiredText`、`validateHttp`、`httpRequest` 和 `javascript`。不传 `onSave` 时编辑器不显示自己的保存按钮，由宿主页面统一保存。

### 仅配置模式

宿主后端负责执行全部插件时，传入 `allowExecution={false}`。编辑器不显示直接测试、样本选择、样例输出和决策模拟入口，
会取消正在执行的请求，并且任何交互都不会调用 `plugin.execute`。插件配置、输出映射、前置/后置条件及正常校验仍可编辑。
此模式可不传 `samples`，`requireTest` 也不阻止保存。不传该选项时保持原有实时行为。

```tsx
<PluginDecisionEditor
	value={plan}
	onChange={setPlan}
	catalog={catalog}
	evaluator={evaluator}
	plugins={plugins}
	allowExecution={false}
	onSave={saveOnHostPage}
/>
```

### 宿主附加问题

`additionalIssues` 接收共享 `Issue` 结构，路径相对完整 `PluginPlan`。例如
`['precondition', 'rules', 0, 'field']` 和 `['postcondition', 'rules', 0, 'value']` 会标记对应条件控件。
其他计划路径（包括已不存在的路径）显示在计划标记处。问题不会修改计划；传入 `message` 可提供显示文案，否则条件问题码使用
UIKit 中文文案，其他问题码直接显示代码。宿主清除问题前，保存和执行操作保持禁用。

## 五种预置插件与职责边界

`builtinDecisionPlugins({ ai, model, script })` 返回五个插件描述。开发者将要开放的插件传给编辑器；开放入口不代表已经接通执行能力。

| ID           | 配置                                        | 执行方式                                                   |
| ------------ | ------------------------------------------- | ---------------------------------------------------------- |
| `ai`         | `id`、`version`、`prompt`                   | 宿主 `ai.invoke` 返回 AI 原始文本字符串。                  |
| `model`      | `id`、`version`                             | 宿主 `model.invoke` 返回 JSON。                            |
| `javascript` | `code`                                      | 浏览器 Worker 执行异步 JavaScript 函数体，入参为 `input`。 |
| `http`       | `method`、`url`、`query`、`headers`、`body` | 浏览器 `fetch` 发请求，读取 JSON 返回值。                  |
| `script`     | `id`、`version`                             | 宿主 `script.invoke` 执行已有脚本并返回 JSON。             |

资源服务的结构相同：

```tsx
import { Button } from '@douyinfe/semi-ui';
import type { ResourceService } from '@axclogo/uikit/decision-plugins';

const service: ResourceService = {
	resources: [{ id: 'classifier', version: '1', label: '分类器' }],
	actions: (
		<Button size="small" onClick={openUploadDialog}>
			上传模型
		</Button>
	),
	invoke: (resource, { config, input, signal }) => invokeHostModel(resource, config, input, signal),
};
```

`openUploadDialog`、`invokeHostModel` 是应用自己的函数。上传、加载、权限、密钥、模型运行时、脚本存储和远端协议均由宿主负责。UIKit 提供类型化回调，将所选资源的 ID 和版本保存在规则中；目录内每个 ID 与版本组合须唯一。

上传成功后，宿主获取新目录，用更新后的 `resources` 重新创建插件描述。预置编辑器保持原有控件实例和配置；资源被移除或版本下线时，保留原选择并提示用户重新选择，不自动替换。`actions` 可放宿主自己的上传、管理按钮，目录缺失或为空时仍可展示。服务和目录未变化时，应保持插件描述引用稳定，避免无关的父组件渲染使正在执行的操作失效。

缺少目录显示“未接入资源目录”，缺少调用函数显示“未接入执行接口”，空目录显示“暂无可选资源”。这三种状态有明确区别。调用失败直接报告，不替换模型、不编造结果、不自动选择默认资源。

## 入参、JSONPath 与后置条件

插件直接读取原始记录。编辑器把每个未禁用、名称为 ASCII 标识符的目录字段按原名传给插件，因此输出和保存的规则中 `inputs` 为 `{ minimum: 'minimum', ... }`，插件代码用 `input.minimum` 读取。没有单独的入参映射步骤，插件卡片会列出可用的 `input.*` 名称。其他名称的字段不传给插件，但前置和后置条件仍可使用。不经编辑器构建规则的宿主需自行设置 `inputs`。

假设插件返回 `{ data: { score: 92 } }`，配置 `{ key: 'score', path: '$.data.score', type: 'number' }`，后置条件便可选择 `plugin.score`。它既能比较固定值，也能通过 `valueSource: 'field'` 比较原始字段，例如 `plugin.score >= minimum`。

路径支持根 `$`、点号连接的 ASCII 标识符和非负数组下标，例如 `$.items[0].score`。每条路径只取一个值，不支持通配符、过滤表达式和递归查找。输出类型为字符串、有限数字或布尔值；路径不存在、结果为 null、类型错误均明确报错。输出名须为唯一标识符。整个 `plugin.*` 命名空间保留给插件输出，原始字段名不能以 `plugin.` 开头。

AI 始终提供 `plugin.text`，内容为原始回答。如果完整回答可解析为 JSON，声明的输出路径从解析结果中取值；解析失败则不产生这些映射输出，仍可用原文做关键词等条件判断。不会猜测片段或自动剥离 Markdown 代码围栏。已成功解析的 JSON 必须满足声明的输出映射。AI 的 `text` 输出名保留给原文。

前置条件可选；前置未通过时跳过插件调用。所有插件，包括 AI，均必须配置至少一条有效后置规则。只选择插件不会自动判定命中。

## HTTP 测试与 JavaScript 执行

HTTP 支持 GET、POST、PUT、PATCH、DELETE。查询参数和请求头每行格式为 `{ key, source: 'literal' | 'input', value }`；`value` 是固定文本或入参名。JSON 请求体中可以用完整值 `{ "$input": "参数名" }` 插入有类型的入参，包括嵌套对象、数组。`body` 为空表示不发送请求体，只显示“添加”；添加后以 `{}` 打开 JSON 编辑器（`JsonEditor`，按需加载，宿主还需引入 `@axclogo/uikit/json-editor/styles.css`），移除后 `body` 重新为空。参数树的修改以两空格缩进的 JSON 文本保存；源码模式按输入原样保存，无效文本也保留，编辑器会标出错误，校验时拒绝。GET 不接受请求体。请求遵循浏览器 CORS、CSP 限制；不要把密钥保存在规则配置中。

HTTP 保存前必须成功点击一次“测试插件”。测试会使用所选样本直接调用插件，下方只读 JSON 编辑区展示返回结果，再下方定义输出路径并预览提取值。查询参数、请求头和插件输出都是与 JSON 编辑器参数树相同布局的表格：表头为列名和添加按钮，每行末尾是移除按钮。插件输出每行依次为输出名、类型、JSONPath。这个操作不执行前置、后置条件。修改请求配置、输入映射、样本或接入服务后须重新测试。非 2xx、网络错误、无效 JSON 都会报错。“使用样例输出”的模拟判断不能替代真实 HTTP 测试。

“模拟判断”会执行前后置条件，并实际调用插件，或使用用户明确选择的样例输出。结果展示跳过、命中或未命中及条件轨迹。AI 样例输出须填 JSON 字符串，例如 `"需要复核"`。

JavaScript 填写函数体，例如 `return { score: input.minimum + 1 };`，支持 `await`。不包含编译器、转译器、包解析器或其他语言运行时。每次调用使用独立 Worker，结束、取消时终止，超过五秒报超时。结果必须为有限值组成的普通 JSON；undefined、自定义对象、循环引用会报错。Worker 用于避免阻塞界面，不是安全沙箱；仅对可信代码开启，并按需配置允许 Worker 的 CSP。其他执行环境通过自定义插件接入。

## 自定义插件与可选 AI 辅助

`DecisionPlugin` 定义 `id`、`label`、`initialConfig`、`renderEditor`、`validate`、`execute`。ID 非空且唯一。`validate` 对错误配置抛错，`execute` 返回 JSON 或拒绝调用。接入未就绪时通过 `unavailable` 提供原因；`requireTest` 可启用与 HTTP 相同的测试后保存要求。

`renderEditor(props)` 是渲染回调，不是 React 组件：返回稳定组件元素，在该组件内部使用 hooks。`props` 包含 `config`、`onChange`、`inputs`、`outputs`，以及可选的 `assist`。控件请使用 Semi（`size="small"`），以保持与内置编辑器一致的紧凑布局。仅持久化 JSON 配置；临时编辑状态、执行函数、凭据不放入规则。

`assist` 使用 Condition 入口的 `AssistTransport`，不传则关闭辅助功能。`models` 目录和 `generate(request, signal)` 均由宿主提供；`generate` 返回符合请求 schema 的已解析 JSON。这个辅助编写接口与返回原始文本的 AI 判断插件执行接口分开。

辅助功能可生成前置条件、后置条件、AI 提示词和 JavaScript 源码。自定义插件也可使用 `PluginTextAssist`，传入 `assist`、`context`、`value`、`target`、`onApply`。文本草稿格式为 `{ explanation: string, value: string }`，用户审核并明确采用后才写回配置。辅助生成不自动执行代码，也不代替条件判断。

## 运行与留证

`JsonValue` 与 `JsonObject` 直接使用 `@axclogo/uikit/json-editor` 的类型；配置、输入与输出统一为 JSON 对象，
不维护第二套 JSON 类型。`createPluginEvaluator(module)` 把完整 `@axclogo/eval` 包适配为类型化执行器；
`indexDecisionPlugins` 创建注册表。`runPluginDecision` 与 `runPluginReport` 都接受 `plan`、`catalog`、`record`、
`plugins`、`evaluator`、`signal` 和可选 `onEvidence`；前者保留 simulation 前后置轨迹，编辑器使用后者并在同一组
两阶段调用后返回 `PluginReport`。运行时与编辑器把公开字段 `options` 映射为 Eval 要求的 `values`，公开目录保持
不变。`evaluator.conditionFields` 与 `evaluator.pluginFields` 返回条件及插件两阶段需要的原始记录字段。操作符与
`@axclogo/eval/operators.json` 一致。Eval 本身不发 HTTP 请求、不执行模型或脚本。计划中的 `plugin` 不在注册表里时
无法运行：运行时抛出 `TypeError`，编辑器保留原 id 作为禁用选项并显示「插件未开放」，直到用户选择已注册的插件。

编辑器同样接受 `onEvidence`。快照包含本次规则与判断结果，宿主自行决定是否保存。失败结果和错误保持可见；留证回调抛错不会被静默吞掉。持久化 `PluginPlan`，不要把临时测试结果、请求 ID 或 UI 状态写进协议。详细协议和结构化校验错误请查阅配套 AxcEval API 文档。

运行编排回调会在每条快照加入 `resultSource: "plugin" | "sample"`，外部保存时可明确区分实际执行和样例模拟。
证据结果状态为 `succeeded` 或 `failed`，插件回复状态为 `ok` 或 `failed`；`reportPlugin` 证据带有
`input.operation: "report"`。编辑器接受 `renderReport(report)` 渲染富报告，未传时显示只读报告 JSON。编辑器与
`PluginTextAssist` 都转发根元素 `ref`、合并 `className`/`style`，并把原生 HTML 属性传给根元素。
