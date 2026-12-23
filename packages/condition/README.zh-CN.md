# 条件编辑器

[English](./README.md) | 简体中文

[AxcUIKit-TypeScript](../../README.zh-CN.md)

轻量的 **React 条件构建器 / 查询构建器 / 筛选器（query builder / filter builder）**，适用于这样的应用：
由用户（或大模型）定义 AND/OR 规则，以 JSON 保存，在你自己的后端执行。

## 解决的问题

| 痛点                                                                                                                                 | Axc 的做法                                                                                                                                                                        |
| ------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **保存的筛选条件到运行时才出错。** 构建器会给数字字段存 `"1"`、留下空组、引用不存在的字段、写出 `2023-02-30`，直到后端执行时才发现。 | 同一个解析器（`parseCondition`）按字段目录校验每条规则：不做类型猜测，日期必须真实存在，时间必须带时区，范围必须有序，正则必须能编译。保存前调用即可。                            |
| **用大模型“一句话生成筛选条件”不可靠。** 模型会编造字段、把数字写成字符串、用 Markdown 包裹 JSON，或用近似条件冒充原需求。           | 每次请求都附带按字段目录生成的 JSON Schema（用于结构化输出）。返回结果经过同一个解析器，连同模型的解释先预览，只有点“应用”才写回；取消或过期的请求会被丢弃。                      |
| **错误只是一段没法处理的文字。** 只能拿到第一条，也不知道属于哪一行。                                                                | 校验返回**全部**问题，每条都是 `{ code, path, params }`。编辑器把对应控件标红，并在悬停或聚焦时用提示框说明，不增加行高。代码按 `code` 判断，`formatIssue(issue)` 给出中文文案。  |
| **构建器自带一套 UI。** 输入框和下拉与你的设计系统不一致。                                                                           | 直接基于 [Semi UI](https://semi.design) 2.79.0（`Select`、`Input`、`Cascader`、`TagInput`、`DatePicker`、`Checkbox`、`Tooltip` 等），自动跟随 Semi 主题与深色模式，无需额外属性。 |
| **入口依赖重。**                                                                                                                     | Condition 入口约 10 KB gzip（Semi、React、React DOM 为 peer，不打包）；样式不足 1 KB gzip，只负责行布局。                                                                         |
| **AI 判断成本高，又难和规则配合。** 希望先用规则筛掉不需要送给模型的数据，再对模型的输出套规则。                                     | 插件判断（[`@axclogo/uikit/decision-plugins`](../decision-plugins/README.zh-CN.md)）复用 `ConditionEditor`：AI 或其他插件之前可选前置条件，之后用后置条件判断插件输出。           |
| **复杂条件保存前难以验证。** 用户需要选择一条真实数据，确认最终结果由哪个条件决定、哪些条件因短路没有执行。                          | `ConditionSimulator` 把所选数据交给 `@axclogo/eval`，展示决定性条件及完整短路轨迹。UIKit 不重复实现求值、不保存证据，也不隐藏执行器错误。                                         |

Axc 负责编辑和校验，不自行实现规则执行、调用模型或存储数据。浏览器模拟由 `ConditionSimulator` 调用应用传入的
`@axclogo/eval`；生产执行和持久化仍由宿主负责。零依赖协议层位于 `@axclogo/uikit/condition/core`，也可在 Node.js 中使用。

| 浅色                                                                                                                           | 深色                                                                                                                                        |
| ------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------- |
| ![条件编辑器](https://raw.githubusercontent.com/axclogo/AxcUIKit-TypeScript/main/packages/condition/docs/images/condition.png) | ![条件编辑器（深色）](https://raw.githubusercontent.com/axclogo/AxcUIKit-TypeScript/main/packages/condition/docs/images/condition-dark.png) |

问题标在所属控件上（缺少输入时行首有红色 `*`），并在提示框中说明。AI 候选先预览，再决定是否应用。

## 目录

- [安装](#安装)
- [快速上手](#快速上手)
- [四个组件](#四个组件)
- [API 参考](#api-参考)
- [错误](#错误)
- [界面](#界面)
- [条件协议](#条件协议)
- [AI 辅助协议](#ai-辅助协议)
- [常见问题](#常见问题)
- [开发](#开发)

## 安装

```sh
npm install @axclogo/uikit
```

React 18、`@douyinfe/semi-ui` 和 `@douyinfe/semi-icons`（`^2.79.0`，以 2.79.0 开发和测试）是 peer dependency；Semi UI 2.79.0 不支持 React 19。

```sh
npm install react@18 react-dom@18 @douyinfe/semi-ui@2.79.0 @douyinfe/semi-icons@2.79.0
```

Semi 自己的样式随它的 ES 构建一起加载，本包不需要再导入额外的 Semi CSS。React 组件从 `@axclogo/uikit/condition` 导入，无 React 的解析器从
`@axclogo/uikit/condition/core` 导入，样式从 `@axclogo/uikit/condition/styles.css` 导入。包不提供根入口。
需要控制升级时请固定精确 npm 版本。

安装和开发需要 Node.js 22.18+。浏览器运行时代码目标为 ES2022。

## 快速上手

```tsx
import { useState } from 'react';
import { Button } from '@douyinfe/semi-ui';
import { ConditionEditor, emptyCondition, parseCondition, type ConditionField } from '@axclogo/uikit/condition';
import '@axclogo/uikit/condition/styles.css';

const fields: ConditionField[] = [
	{ name: 'title', label: '标题' },
	{ name: 'price', label: '价格', dataType: 'number' },
];

export function Filter() {
	const [value, setValue] = useState(emptyCondition);
	return (
		<>
			<ConditionEditor fields={fields} value={value} onChange={setValue} />
			<Button onClick={() => save(parseCondition(value, { fields }))}>保存</Button>
		</>
	);
}
```

`onChange` 可能给出未完成的草稿。编辑器会把问题标在对应控件上。`parseCondition` 返回原始带类型值，
或抛出 `ConditionValidationError`；模型候选解析与请求构建也抛出同一 `UIKitError` 子类，不保留联合结果路径。

## 四个组件

| 组件                 | 用途                           | 外部工作                                  |
| -------------------- | ------------------------------ | ----------------------------------------- |
| `ConditionEditor`    | 编辑条件树                     | 无                                        |
| `ConditionAssist`    | 通过 AI 辅助编辑条件树         | 点击生成时调用宿主模型                    |
| `ConditionSimulator` | 选择一条数据并展示真实执行轨迹 | 点击模拟时调用传入的 `@axclogo/eval` 函数 |

### ConditionEditor

```tsx
<ConditionEditor fields={fields} value={value} onChange={setValue} maxLevels={3} allowNot={false} />
```

### ConditionAssist

```tsx
const assist: AssistTransport = {
	models: [{ id: 'model-a', label: '模型 A', provider: '供应商' }],
	// 调用你的模型，返回模型给出的、已解析的 JSON 对象。
	generate: (request, signal) => myModelClient.json(request, { signal }),
};

<ConditionAssist fields={fields} value={value} onChange={setValue} assist={assist} />;
```

候选先预览（可继续编辑），只有点击“应用”才会调用 `onChange`。

### ConditionSimulator

从 npm 安装官方 `@axclogo/eval` 包，将其真实 WebAssembly 导出函数直接传入。UIKit 本身不依赖执行器，未使用
模拟组件的应用不会加载 WASM。

```sh
npm install @axclogo/eval
```

```tsx
import { simulateCondition } from '@axclogo/eval';
import { ConditionSimulator } from '@axclogo/uikit/condition';

const [sampleId, setSampleId] = useState<string | null>('order-42');

<ConditionSimulator
	fields={fields}
	value={value}
	samples={[{ id: 'order-42', label: '订单 #42', record: order }]}
	selectedSampleId={sampleId}
	onSelectedSampleIdChange={setSampleId}
	simulate={simulateCondition}
	onEvidence={keepSnapshots ? saveSnapshot : undefined}
/>;
```

结果包含最终是否通过、决定结果的条件、组逻辑（全部满足 / 任一满足 / 不全满足 / 都不满足）、短路位置及未执行节点。条件、字段目录、执行器或所选数据
发生变化后，旧结果立即隐藏，不会冒充当前结果。条件或数据不合法时保持为 Eval 错误：组件显示错误，并通过
`onError` 原样传出。证据回调为可选项，UIKit 不保留快照；证据结果状态为 `succeeded` 或 `failed`，插件回复状态为 `ok` 或 `failed`。

## API 参考

全部导出见 [React 接口参考](./api/index.api.md)和[核心接口参考](./api/core.api.md)。公开名称不再带 `Axc` 前缀：
`ConditionEditor`、`ConditionAssist`、`ConditionSimulator`、`ConditionValue`、`ConditionRule`、
`ConditionIssue`、`ConditionIssueCode`、`ConditionIssueParams`、`ConditionExpectedType`、
`ConditionValidationError` 和 `AssistAction`。路径直接使用共享 `IssuePath`，错误继承共享 `Issue`。

### 组件属性

两个编辑组件都接受目录属性，以及必填的 `value`、`onChange` 和可选的 `disabled`、`readOnly`；只读视图必须显式
传入 `readOnly`。四个组件都转发根元素 `ref`、合并 `className` 与 `style`，并把原生 HTML 属性传给根元素。
模拟组件使用独立的受控数据选择与执行契约。

| 属性         | 类型                               | 说明                                                                                         |
| ------------ | ---------------------------------- | -------------------------------------------------------------------------------------------- |
| `fields`     | `ConditionField[]`                 | 可筛选的字段。name 必须唯一。                                                                |
| `maxLevels`  | `number`（默认 `5`）               | 最大组层数，包含根组。                                                                       |
| `allowNot`   | `boolean`（默认 `true`）           | 为 `false` 时隐藏“不全满足”和“都不满足”，并拒绝 `not: true`（编辑器、parser、Schema 一致）。 |
| `value`      | `ConditionValue`                   | 受控值，请不可变地更新。                                                                     |
| `onChange`   | `(value) => void`                  | 必填；只读视图请使用 `readOnly`。                                                            |
| `disabled`   | `boolean`                          | 保留布局，禁用所有控件。                                                                     |
| `readOnly`   | `boolean`                          | 禁用所有控件，并隐藏增删按钮和辅助入口。                                                     |
| `allowEmpty` | `boolean`（仅 `ConditionEditor*`） | 允许空根组；子组始终不能为空；AI 候选始终必须非空。                                          |
| `assist`     | `AssistTransport`（仅 `*Assist`）  | 辅助模型目录和 `generate` 回调。                                                             |

`ConditionSimulator` 另外接收 `samples`、受控的 `selectedSampleId` /
`onSelectedSampleIdChange`，并通过 `simulate` 接收 `simulateCondition`。可选的 `onResult`、`onError`、
`onEvidence` 会原样传出执行器结果。样本 id 必须非空且唯一；配置有歧义时抛 `TypeError`，不会猜选某条数据。

### `ConditionField`

```ts
type ConditionField = {
	name: string; // 唯一键，按原样使用（点号不是路径）
	label: string;
	dataType?: 'string' | 'number' | 'boolean' | 'date' | 'datetime' | 'enum' | 'array' | 'object'; // 默认 'string'
	description?: string;
	disabled?: boolean; // 显示但不可选；使用它的规则无效
	operators?: ConditionOperator[]; // 替换内置操作符
	options?: ConditionOption[]; // 仅限 'string' | 'enum' | 'array'
	valueSources?: Array<'value' | 'field'>; // 默认 ['value']
};
```

`options` 的选项值是字符串，所以只能用于字符串类型。在 `number`、`boolean`、`date`、`datetime`
或 `object` 上声明会产生 TypeScript 类型错误，运行时抛 `TypeError`。

### 核心函数（`@axclogo/uikit/condition` 与 `@axclogo/uikit/condition/core`）

| 函数                                                               | 用途                                                               |
| ------------------------------------------------------------------ | ------------------------------------------------------------------ |
| `emptyCondition()`                                                 | `{ combinator: 'and', not: false, rules: [] }`，草稿。             |
| `validateCondition(value, catalog, { allowEmpty }?)`               | 返回全部 `ConditionIssue`；`[]` 表示合法。                         |
| `parseCondition(value, catalog, { allowEmpty }?)`                  | 合法时返回原始带类型值，否则抛出 `ConditionValidationError`。      |
| `conditionSchema(catalog)`                                         | 供模型输出使用的 JSON Schema 2020-12；结果仍需 parse。             |
| `operatorsFor(field)`                                              | 编辑器、Schema、parser 共用的字段操作符。                          |
| `conditionAssistRequest({ model, requirement, current, catalog })` | 生成 `{ model, prompt, response_schema }`。                        |
| `parseConditionResult(input, catalog)`                             | 返回 `{ explanation, value }`，或抛出 `ConditionValidationError`。 |
| `formatIssue(issue)` / `formatPath(path)`                          | 中文问题文案 / `$.rules[0].value`。                                |

仅 React 入口导出：四个组件、`AssistAction` 及其属性类型。`conditionCatalogForEval(catalog)` 是显式的
Eval 边界适配器，把公开字段 `options` 映射为 Eval 的 `values`，不修改公开目录；`ConditionSimulator`
会自动执行该适配。`ConditionFieldsExecutor` 对应 Eval 的 `conditionFields(condition, catalog, allowEmpty)`，
按深度优先首次引用顺序返回字段及引用目标名，与短路无关。

## 错误

校验不会在第一个问题处停下。每条问题包含：

```ts
type ConditionIssue = { code: ConditionIssueCode; path: Array<string | number>; params?: object };
// 例：{ code: 'type', path: ['rules', 0, 'value'], params: { expected: 'number' } }
```

`parse*` 函数和请求构造函数抛出带 `issues` 数组的 `ConditionValidationError`。它的 `message`
（`$.rules[0].value: type`）只用于日志。请根据 `code` 判断，用 `formatIssue(issue)` 展示。

| Code               | 参数       | 含义                                                                        |
| ------------------ | ---------- | --------------------------------------------------------------------------- |
| `type`             | `expected` | JSON 类型错误（`object`、`array`、`string`、`number`、`boolean`、`null`）。 |
| `unknownKey`       | `key`      | 协议之外的属性。                                                            |
| `required`         |            | 缺少值或文本为空白。                                                        |
| `empty`            |            | 空组或空列表。                                                              |
| `duplicate`        | `value`    | 列表项重复。                                                                |
| `combinator`       |            | 不是 `and` / `or`。                                                         |
| `tooDeep`          | `max`      | 超过 `maxLevels`。                                                          |
| `negationDisabled` |            | `allowNot` 为 false 时出现 `not: true`。                                    |
| `unknownField`     | `field`    | 字段不存在或已停用。                                                        |
| `unknownOperator`  | `operator` | 该字段不提供此操作符。                                                      |
| `fieldRefInvalid`  |            | 不允许字段引用，或目标字段不存在 / 类型不同。                               |
| `fieldRefRequired` |            | 该字段只接受字段引用。                                                      |
| `rangeLength`      |            | 范围需要两个值。                                                            |
| `rangeOrder`       |            | 下限大于上限。                                                              |
| `option`           | `value`    | 不是可用选项。                                                              |
| `date`             |            | 不是真实存在的 `YYYY-MM-DD` 日期。                                          |
| `datetime`         |            | 不是带秒和时区偏移的 ISO 时间。                                             |
| `regex`            |            | 无法编译为 JavaScript `RegExp`。                                            |

配置错误（字段名重复、在数字字段上声明 `options`、`maxLevels: 0`）属于编程错误，
会抛出 `TypeError`，渲染时也一样。

## 界面

界面只有中文，没有语言选项。所有控件都是 Semi UI 控件，没有可替换的适配层。

| 部分                                                                                        | Semi 控件                                                                                  |
| ------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| 字段、操作符                                                                                | `Select`（字段列表可输入过滤）                                                             |
| 文本                                                                                        | `Input`                                                                                    |
| 数字                                                                                        | `Input`（`inputMode="decimal"`）；保留输入中的草稿，不是数字的文本保持为文本，由校验报告   |
| 词列表                                                                                      | `TagInput`（回车添加；多行粘贴按行添加；空白和重复项被丢弃）                               |
| 选项列表                                                                                    | `Select`（多选）                                                                           |
| 日期、日期时间                                                                              | `DatePicker`（日期时间显示本地时间，保存为 UTC ISO 字符串）                                |
| 条件组逻辑                                                                                  | `Select`（small）：全部满足、任一满足、不全满足、都不满足；`allowNot={false}` 时隐藏后两项 |
| 删除                                                                                        | 带 `IconDelete` 的 `Button`                                                                |
| 一条规则占一行：字段、操作符、可选的值来源、值、删除，全部 `size="small"`。校验不会增加行： |

- 缺少值时，行首显示红色 `*`。
- 有问题的控件变红（`validateStatus="error"`），悬停或聚焦时在提示框中显示原因。
- 整个组的问题（如空组）以红色 `*` 显示在该组规则下方的操作行里。
  每个组左侧是蓝色括号，组逻辑以两个字竖排显示在括号中间（全部 / 任一 / 不全 / 都不），下拉菜单和悬停提示显示全称，每条规则和子组都挂在括号上。空组只占一行：组逻辑、红色 `*` 和添加按钮。嵌套组是虚线框，底部放添加条件、添加条件组和删除，取反不改变颜色。达到 `maxLevels` 后隐藏“添加条件组”。
  请导入 `@axclogo/uikit/condition/styles.css`。它只包含布局（间距、宽度、边框）并使用 Semi 的 CSS 变量，Semi 的浅色和深色主题自动生效。

## 条件协议

```json
{
	"combinator": "or",
	"not": false,
	"rules": [
		{ "field": "title", "operator": "contains", "value": "alpha" },
		{ "field": "price", "operator": "between", "value": [10, 20] },
		{ "combinator": "and", "not": true, "rules": [{ "field": "status", "operator": "null", "value": null }] }
	]
}
```

- 组只有 `combinator`、`not`、`rules`。规则只有 `field`、`operator`、`value`，以及可选的 `valueSource: "field"`。没有其他属性，也没有节点 ID。
- 值保持原类型：数字是 number，布尔是 boolean，其余为字符串。不做任何类型猜测。
- 操作符值形态：`none` → `null`；`scalar` → 单值；`list` → 非空、不重复数组；`range` → `[下限, 上限]` 且下限 ≤ 上限。
- `date` 为 `YYYY-MM-DD`。`datetime` 为带秒和 `Z` 或 `±HH:mm` 的 ISO 时间。编辑器按本地时间显示，存储为 UTC。
- 声明了 `options` 的 `array` 字段是选项集合（`hasAny`、`hasAll`、`hasNone`）；未声明时是文本列表（`contains`、`doesNotContain`、`containsAny`、`containsAll`）。
- `object` 字段只提供 `null` 和 `notNull`。
- 只有字段的 `valueSources` 包含 `'field'` 时，规则才能与另一字段比较；目标字段必须可用且 `dataType` 相同。
- 自定义操作符声明 `name`、`valueShape`，可选 `label`。Axc 校验值形态，执行语义由你实现。

| `dataType`          | 内置操作符                                                                                                                                |
| ------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| `string`            | `=` `!=` `contains` `doesNotContain` `beginsWith` `endsWith` `regex` `notRegex` `in` `notIn` `containsAny` `containsAll` `null` `notNull` |
| `number`            | `=` `!=` `>` `>=` `<` `<=` `between` `notBetween` `isZero` `isNotZero` `null` `notNull`                                                   |
| `date`、`datetime`  | `=` `!=` `>` `>=` `<` `<=` `between` `notBetween` `null` `notNull`                                                                        |
| `boolean`           | `=` `!=` `null` `notNull`                                                                                                                 |
| `enum`              | `=` `!=` `in` `notIn` `null` `notNull`                                                                                                    |
| `array` + `options` | `hasAny` `hasAll` `hasNone` `null` `notNull`                                                                                              |
| `array`             | `contains` `doesNotContain` `containsAny` `containsAll` `null` `notNull`                                                                  |
| `object`            | `null` `notNull`                                                                                                                          |

此表与完整 AxcEval 0.5 源码包的 `@axclogo/eval/operators.json`（求值器冻结的操作符协议）一致，测试会逐项比对。Eval 要求 `values`；只在该外部依赖边界把 `options` 映射为 `values`。

`conditionSchema(catalog)` 与 parser 由同一张操作符表生成。它无法表达范围顺序、正则语法、日历有效性和时区偏移，
所以符合 Schema 的输出仍须经过 `parseCondition`。

## AI 辅助协议

```ts
interface AssistTransport {
	models: ModelOption[]; // { id, label, provider? }；id 对 Axc 不透明
	generate(request: AssistRequest, signal: AbortSignal): Promise<unknown>;
}
interface AssistRequest {
	model: string;
	prompt: string;
	response_schema: object; // { explanation: string, value: … } 的 JSON Schema
}
```

- `generate` 必须返回已解析的 JSON，而不是文本或 HTTP 响应包。Axc 不去除 Markdown 围栏、不解包字符串、不修复字段、不自动重试。
- 不合法的答复会显示具体问题，且无法应用：

- Promise 被 reject 时显示你的错误信息。
- 点击“取消等待”、被编辑的值发生变化、编辑器被禁用或组件卸载时，都会 abort `signal` 并忽略迟到的结果。供应商是否真的停止计算（及计费）由你决定。
- 在不同记录之间切换时，请为组件设置按记录区分的 `key`，避免草稿串到另一条记录。

## 常见问题

**为什么要自己调用 `parseCondition`？** 编辑器需要保存草稿（例如还没填值的规则）。是否保存由你决定，所以校验是显式的。

**`regex` 安全吗？** Axc 只检查正则能否编译为 JavaScript `RegExp`，无法发现灾难性回溯（ReDoS）。若在服务端执行用户提供的正则，请使用线性时间引擎（如 RE2）、设置超时，或通过 `field.operators` 去掉正则操作符。

**协议为什么没有节点 ID？** ID 会把编辑器状态带进存储数据和模型提示词。编辑器在内部维护稳定的 React key，删除一行不会把它的状态交给相邻行。

**原来的“多词编辑”模式去哪了？** 它会隐式合并同组同字段的 `contains` 规则，宿主也无法控制。需要一次录入多个词时，使用内置的 `containsAny`（包含任一）和 `containsAll`（包含全部）列表操作符：值是词列表，按不区分大小写的子串匹配。数组字段的对应标签为“任一项包含任一词”“任一项包含全部词”。

**支持服务端渲染吗？** 支持。组件渲染不依赖浏览器 API；AI 辅助只在事件处理中运行。

**不用 React 能用吗？** 使用 `@axclogo/uikit/condition/core`：类型、校验、Schema、提示词和中文文案，零依赖。

**支持哪些 React 版本？** 只支持 React 18，因为 Semi UI 2.79.0 无法在 React 19 上运行。

## 开发

```sh
npm ci            # 同时通过 `prepare` 构建 dist/
npm run verify    # CI 运行的全部检查；每条规则及其检查见 AGENTS.md
npm run check     # TypeScript + 边界规则 + ESLint + knip
npm run api       # 有意修改公共 API 后，更新 packages/condition/api/ 下的接口参考
npm test          # 全部测试（React 18）
npm run build     # dist/：ESM、CSS 与 .d.ts
npm run format    # Prettier
npm run dev       # 演示地址 http://127.0.0.1:5178/#condition
npm run demo:build # 构建一次，之后可直接双击打开 packages/condition/demo/index.html
```

```text
src/core/         协议：类型、操作符、校验、Schema、提示词、中文文案在 locales/（零依赖）
src/internal/     组件共用的编辑器辅助代码
src/components/   三个公开组件
tests/            node:test + Testing Library + happy-dom
```

许可证：MIT。
