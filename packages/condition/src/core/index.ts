/** Framework-free protocol entry: types, validation, JSON Schemas, prompts and Chinese messages. No React, DOM or network. */
export type {
	AxcSchema,
	ConditionDataType,
	ConditionValueShape,
	ConditionOption,
	ConditionOperator,
	ConditionField,
	ConditionFieldBase,
	AxcRule,
	AxcConditionValue,
	AxcConditionCatalog,
	AxcModelOption,
	AxcAssistRequest,
	AxcAssistTransport,
	AxcAssistResult,
} from './types.js';
export type { AxcPath, AxcIssue, AxcIssueCode, AxcIssueParams, AxcExpectedType } from './issues.js';
export { AxcValidationError, formatPath } from './issues.js';
export { formatIssue } from './locales/index.js';
export type { AxcConditionOptions } from './condition.js';
export { emptyCondition, validateCondition, parseCondition } from './condition.js';
export { conditionSchema } from './condition-schema.js';
export type {
	AxcConditionEvidence,
	AxcConditionGroupTrace,
	AxcConditionRuleTrace,
	AxcConditionSample,
	AxcConditionSimulation,
	AxcConditionSimulationExecutor,
	AxcConditionSkippedTrace,
	AxcConditionTrace,
	AxcDecisiveRule,
} from './simulation.js';
export { operatorsFor, evaluationCatalog } from './operators.js';
export { conditionAssistRequest, parseConditionResult } from './assist.js';
