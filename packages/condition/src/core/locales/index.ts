import type { Issue } from '@axclogo/uikit/shared';
import type { ConditionExpectedType, ConditionIssueCode, ConditionIssueParams } from '../issues.js';
/** Inputs available to the assist prompt template. JSON values are pre-serialized. */
export interface AssistPromptContext {
	/** JSON of the enabled field catalog. */
	fields: string;
	maxLevels: number;
	allowNot: boolean;
	/** JSON of the current value the user may want to modify. */
	current: string;
	requirement: string;
}
/** Labels for built-in operators by name. `array.<name>` takes precedence for `array` fields. */
export const operators: Record<string, string> = {
	'=': '等于',
	'!=': '不等于',
	'>': '大于',
	'>=': '大于等于',
	'<': '小于',
	'<=': '小于等于',
	between: '介于',
	notBetween: '不介于',
	contains: '包含',
	doesNotContain: '不包含',
	beginsWith: '开头为',
	endsWith: '结尾为',
	regex: '正则匹配',
	notRegex: '正则不匹配',
	in: '属于',
	notIn: '不属于',
	null: '为空',
	notNull: '不为空',
	isZero: '为零',
	isNotZero: '非零',
	containsAny: '包含任一',
	containsAll: '包含全部',
	hasAny: '包含任一',
	hasAll: '包含全部',
	hasNone: '不包含任一',
	'array.contains': '任一项包含',
	'array.doesNotContain': '所有项都不包含',
	'array.containsAny': '任一项包含任一词',
	'array.containsAll': '任一项包含全部词',
};
const types: Record<ConditionExpectedType, string> = {
	object: '对象',
	array: '列表',
	string: '文本',
	number: '数字',
	boolean: '布尔值',
	null: '空值',
};
/** Message per issue code. Every code in `protocol/issue-codes.json` has one. */
const issues: {
	[C in ConditionIssueCode]: (
		params: C extends keyof ConditionIssueParams ? ConditionIssueParams[C] : undefined,
	) => string;
} = {
	type: ({ expected }) => `必须是${types[expected]}`,
	unknownKey: ({ key }) => `未知属性“${key}”`,
	required: () => '必填',
	empty: () => '至少添加一项',
	duplicate: ({ value }) => `“${value}”重复`,
	combinator: () => '必须是“且”或“或”',
	tooDeep: ({ max }) => `条件组最多嵌套 ${max} 层`,
	negationDisabled: () => '此处不支持条件组取反',
	unknownField: ({ field }) => `字段“${field}”不存在或已停用`,
	unknownOperator: ({ operator }) => `该字段不支持操作符“${operator}”`,
	fieldRefInvalid: () => '请选择类型相同且可用的字段',
	fieldRefRequired: () => '该字段只能与其他字段比较',
	rangeLength: () => '范围需要两个边界值',
	rangeOrder: () => '下限不能大于上限',
	option: ({ value }) => `“${value}”不是可用选项`,
	date: () => '请输入有效日期（YYYY-MM-DD）',
	datetime: () => '请输入带时区的有效时间',
	regex: () => '不是有效的正则表达式',
};
const parameterizedIssues = new Set<ConditionIssueCode>([
	'type',
	'unknownKey',
	'duplicate',
	'tooDeep',
	'unknownField',
	'unknownOperator',
	'option',
]);
/** Renders a host message, a built-in Chinese message, or the stable code for an unknown or incomplete host issue. */
export function formatIssue(issue: Issue): string {
	if (issue.message?.trim()) return issue.message;
	if (!Object.hasOwn(issues, issue.code)) return issue.code;
	if (parameterizedIssues.has(issue.code as ConditionIssueCode) && issue.params === undefined) return issue.code;
	const render = issues[issue.code as ConditionIssueCode] as (params: unknown) => string;
	return render(issue.params);
}
/**
 * The four ways a group combines its children; each pairs a `combinator` with `not`. `short` is the two-character
 * form written vertically on the editor's group bracket; menus and tooltips use the full `label`.
 */
export const GROUP_LOGIC = [
	{ combinator: 'and', not: false, label: '全部满足', short: '全部' },
	{ combinator: 'or', not: false, label: '任一满足', short: '任一' },
	{ combinator: 'and', not: true, label: '不全满足', short: '不全' },
	{ combinator: 'or', not: true, label: '都不满足', short: '都不' },
] as const;
/** Wording of a group's logic, such as `全部满足` for `and` without `not`. */
export const groupLogicLabel = (combinator: 'and' | 'or', not: boolean): string =>
	GROUP_LOGIC.find((item) => item.combinator === combinator && item.not === not)!.label;
/** Every other user-visible string of the components. */
export const ui = {
	listSeparator: '；',
	combinator: '条件组逻辑',
	addRule: '添加条件',
	addGroup: '添加条件组',
	removeRule: '删除条件',
	removeGroup: '删除条件组',
	field: '条件字段',
	operator: '条件操作符',
	valueSource: '值来源',
	fixedValue: '固定值',
	fieldReference: '引用字段',
	referencedField: '比较字段',
	unknownField: (name: string) => `无效字段：${name}`,
	unknownOperator: (name: string) => `无效操作：${name}`,
	invalidLogic: '无效',
	unknownLogic: (combinator: unknown, not: unknown) => `无效组逻辑：${JSON.stringify({ combinator, not })}`,
	value: (field: string) => `${field}条件值`,
	rangeFrom: '下限',
	rangeTo: '上限',
	yes: '是',
	no: '否',
	choose: '请选择',
	tagPlaceholder: '输入后回车，可逐行粘贴',
	assistCondition: 'AI 辅助生成条件',
	assistClose: '收起 AI 辅助',
	assistModel: '辅助生成模型',
	chooseModel: '请选择模型',
	requirement: 'AI 辅助需求',
	requirementPlaceholder: '描述筛选目标，或说明如何修改当前配置',
	generate: '生成候选',
	cancel: '取消等待',
	assistHint: '生成结果先预览，应用后仍需由宿主保存。',
	generating: '正在生成候选配置…',
	assistFailed: (message: string) => `生成失败：${message}`,
	assistInvalid: '模型返回的候选不符合协议，请重试或更换模型。',
	candidate: '候选配置（尚未应用）',
	apply: '应用候选',
	discard: '放弃候选',
	simulationSample: '模拟数据',
	chooseSample: '请选择一条数据',
	unknownSample: (id: string) => `无效模拟数据：${id}`,
	runSimulation: '模拟执行',
	simulationMatched: '条件通过',
	simulationNotMatched: '条件未通过',
	simulationFailed: (message: string) => `模拟执行失败：${message}`,
	simulationDecisiveRules: '决定结果的条件',
	simulationNoDecisiveRules: '无需执行具体条件即可确定结果',
	simulationTrace: '执行轨迹',
	simulationGroup: '条件组',
	simulationPassed: '通过',
	simulationBlocked: '拦截',
	simulationSkippedAnd: '前面的“且”条件已拦截，未执行',
	simulationSkippedOr: '前面的“或”条件已通过，未执行',
	simulationShortCircuit: (position: number) => `在第 ${position} 个子条件处停止`,
	simulationLeftValue: '左值',
	simulationRightValue: '右值',
	simulationEmptyValue: '空值',
	simulationRawResult: '取反前',
	simulationFinalResult: '取反后',
	simulationValue: (label: string, value: string) => `${label}：${value}`,
	simulationNegationResult: (raw: string, final: string) => `取反前：${raw} · 取反后：${final}`,
};
/** Prompt for generating a plain condition. */
export const conditionAssistPrompt = (c: AssistPromptContext): string =>
	[
		'根据用户需求生成配置，仅返回符合 JSON Schema 的 JSON 对象，不要 Markdown 代码围栏。',
		'字段、操作符和值必须来自目录；无法表达需求时如实说明，不得伪造字段或用近似条件冒充等价条件。',
		'explanation 用中文说明实际逻辑及局限。',
		'只生成普通条件树，不生成 SQL、CEL、节点 ID 或运行时 AI 判断。',
		`字段目录：${c.fields}`,
		`最大组层数：${c.maxLevels}`,
		c.allowNot ? '' : '不支持条件组取反，not 必须为 false。',
		`当前配置：${c.current}`,
		`用户需求：${c.requirement}`,
	]
		.filter(Boolean)
		.join('\n');
