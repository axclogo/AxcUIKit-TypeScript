/** Framework-free protocol entry: types, validation, JSON Schemas, prompts and Chinese messages. No React, DOM or network. */
export type { Issue } from '@axclogo/uikit/shared';
export { UIKitError } from '@axclogo/uikit/shared';
export type {
	ConditionSchema,
	ConditionDataType,
	ConditionValueShape,
	ConditionOption,
	ConditionOperator,
	ConditionField,
	ConditionFieldBase,
	ConditionRule,
	ConditionValue,
	ConditionCatalog,
	ModelOption,
	AssistRequest,
	AssistTransport,
	AssistResult,
	ConditionAssistRequestOptions,
} from './types.js';
export type {
	IssuePath,
	ConditionIssue,
	ConditionIssueCode,
	ConditionIssueParams,
	ConditionExpectedType,
} from './issues.js';
export { ConditionValidationError, formatPath } from './issues.js';
export { formatIssue, operators } from './locales/index.js';
export type { ConditionOptions } from './condition.js';
export { emptyCondition, validateCondition, parseCondition } from './condition.js';
export { conditionSchema } from './condition-schema.js';
export type {
	ConditionEvidence,
	ConditionEvidenceInput,
	ConditionFieldsExecutor,
	ConditionGroupTrace,
	ConditionRuleTrace,
	ConditionSample,
	ConditionSimulation,
	ConditionSimulationExecutor,
	ConditionSkippedTrace,
	ConditionTrace,
	DecisiveRule,
} from './simulation.js';
export { operatorsFor } from './operators.js';
export { conditionCatalogForEval } from './eval.js';
export { conditionAssistRequest, parseConditionResult } from './assist.js';
