import type {
	AssistRequest,
	AssistResult,
	ConditionCatalog,
	ConditionValue,
	ConditionAssistRequestOptions,
} from './types.js';
import { closedObject, conditionSchema } from './condition-schema.js';
import { validateCondition } from './condition.js';
import { checkCatalog } from './catalog.js';
import { conditionAssistPrompt } from './locales/index.js';
import { checkObject, checkText, collect, ensureValid, prefixIssues } from './issues.js';

/**
 * Builds a request for generating a plain condition. The prompt is written in Chinese.
 * Throws `ConditionValidationError` (`required` at `model` / `requirement`) when either is blank.
 */
export function conditionAssistRequest({
	model,
	requirement,
	current,
	catalog,
}: ConditionAssistRequestOptions): AssistRequest {
	const [issues, report] = collect();
	checkText(model, ['model'], report);
	checkText(requirement, ['requirement'], report);
	ensureValid(null, issues);
	// Keep $defs at the document root so local $refs still resolve after nesting under `value`.
	const { $defs, $schema, ...body } = conditionSchema(catalog);
	return {
		model,
		response_schema: {
			...closedObject({ explanation: { type: 'string', pattern: '\\S' }, value: body }),
			$defs,
			$schema,
		},
		prompt: conditionAssistPrompt({
			fields: JSON.stringify(catalog.fields.filter((field) => !field.disabled)),
			maxLevels: checkCatalog(catalog),
			allowNot: catalog.allowNot !== false,
			current: JSON.stringify(current),
			requirement,
		}),
	};
}

/**
 * Reads a model's condition candidate without repairing it. Markdown fences, stringified JSON, extra
 * keys and wrong types throw `ConditionValidationError`. The candidate must be non-empty; issues in
 * `value` are prefixed with `value`. A broken catalog still throws `TypeError`.
 */
export function parseConditionResult(input: unknown, catalog: ConditionCatalog): AssistResult<ConditionValue> {
	const [issues, report] = collect();
	if (checkObject(input, ['explanation', 'value'], [], report)) {
		checkText(input.explanation, ['explanation'], report);
		issues.push(...prefixIssues(['value'], validateCondition(input.value, catalog)));
	}
	return ensureValid<AssistResult<ConditionValue>>(input, issues);
}
