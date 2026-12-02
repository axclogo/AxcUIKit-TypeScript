import type { AxcAssistRequest, AxcAssistResult, AxcConditionCatalog, AxcConditionValue } from './types.js';
import { closedObject, conditionSchema } from './condition-schema.js';
import { validateCondition } from './condition.js';
import { checkCatalog } from './catalog.js';
import { conditionAssistPrompt } from './locales/index.js';
import { checkObject, checkText, collect, ensureValid, prefixIssues } from './issues.js';

/**
 * Request for generating a plain condition. The prompt is written in Chinese.
 * Throws `AxcValidationError` (`required` at `model` / `requirement`) when either is blank.
 */
export function conditionAssistRequest(
	model: string,
	requirement: string,
	current: AxcConditionValue,
	catalog: AxcConditionCatalog,
): AxcAssistRequest {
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
 * Reads a model's condition candidate. Nothing is repaired: Markdown fences, stringified JSON,
 * extra keys or wrong types all throw `AxcValidationError`. The candidate must be non-empty.
 * Issues inside `value` are prefixed with `value`.
 */
export function parseConditionResult(input: unknown, catalog: AxcConditionCatalog): AxcAssistResult<AxcConditionValue> {
	const [issues, report] = collect();
	if (checkObject(input, ['explanation', 'value'], [], report)) {
		checkText(input.explanation, ['explanation'], report);
		issues.push(...prefixIssues(['value'], validateCondition(input.value, catalog)));
	}
	return ensureValid(input, issues);
}
