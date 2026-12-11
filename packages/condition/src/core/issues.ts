import { UIKitError, type Issue, type IssuePath } from '@axclogo/uikit/shared';
export type { IssuePath } from '@axclogo/uikit/shared';

/**
 * Stable, language-neutral reason for a validation failure. Hosts branch on `code`;
 * the Chinese text comes from `formatIssue`.
 */
export type ConditionIssueCode =
	| 'type'
	| 'unknownKey'
	| 'required'
	| 'empty'
	| 'duplicate'
	| 'combinator'
	| 'tooDeep'
	| 'negationDisabled'
	| 'unknownField'
	| 'unknownOperator'
	| 'fieldRefInvalid'
	| 'fieldRefRequired'
	| 'rangeLength'
	| 'rangeOrder'
	| 'option'
	| 'date'
	| 'datetime'
	| 'regex';

/** Expected JSON type reported by the `type` issue. */
export type ConditionExpectedType = 'object' | 'array' | 'string' | 'number' | 'boolean' | 'null';

/** Parameters carried by each issue code; codes not listed here carry none. */
export interface ConditionIssueParams {
	/** `expected` is the JSON type the value at `path` must have. */
	type: { expected: ConditionExpectedType };
	/** `key` is the object key the protocol does not define; `path` ends with it. */
	unknownKey: { key: string };
	/** `value` is the repeated list item, converted to a string. */
	duplicate: { value: string };
	/** `max` is the catalog's effective `maxLevels` that the group at `path` exceeds. */
	tooDeep: { max: number };
	/** `field` is the rule's field name, converted to a string, that is missing from the catalog or disabled. */
	unknownField: { field: string };
	/** `operator` is the rule's operator name, converted to a string, that the field does not offer. */
	unknownOperator: { operator: string };
	/** `value` is the string that matches no enabled option of the field. */
	option: { value: string };
}

/** One validation problem. Validators report every problem they can find, not just the first. */
export type ConditionIssue = {
	[C in ConditionIssueCode]: Issue<C> &
		(C extends keyof ConditionIssueParams ? { params: ConditionIssueParams[C] } : { params?: undefined });
}[ConditionIssueCode];

/** `['rules', 0, 'value']` → `$.rules[0].value`. Used in error messages and logs only. */
export function formatPath(path: IssuePath): string {
	return path.reduce<string>((text, key) => (typeof key === 'number' ? `${text}[${key}]` : `${text}.${key}`), '$');
}

/**
 * Thrown by condition parsers and the request builder when input is invalid.
 * `message` is a language-neutral debug summary and must not be shown to end users.
 */
export class ConditionValidationError extends UIKitError {
	/** Every problem found, in the order the validator reported them. */
	declare readonly issues: readonly ConditionIssue[];
	/** Creates the error with a debug message listing each issue as `path: code`. */
	constructor(issues: readonly ConditionIssue[]) {
		super(issues.map((issue) => `${formatPath(issue.path)}: ${issue.code}`).join('; '), issues);
		this.name = 'ConditionValidationError';
	}
}

/** Throws when `issues` is non-empty, otherwise returns `value` unchanged. */
export function ensureValid<T>(value: unknown, issues: ConditionIssue[]): T {
	if (issues.length) throw new ConditionValidationError(issues);
	return value as T;
}

/** Collects issues while a validator walks a value. */
export type Report = (issue: ConditionIssue) => void;

/** An issue list plus a `report` function that appends to it. */
export function collect(issues: ConditionIssue[] = []): [ConditionIssue[], Report] {
	return [issues, (issue) => void issues.push(issue)];
}

export const isObject = (value: unknown): value is Record<string, unknown> =>
	Boolean(value) && typeof value === 'object' && !Array.isArray(value);

/** Reports a `type` issue for non-objects and an `unknownKey` issue per extra key. */
export function checkObject(
	value: unknown,
	keys: readonly string[],
	path: IssuePath,
	report: Report,
): value is Record<string, unknown> {
	if (!isObject(value)) {
		report({ code: 'type', path, params: { expected: 'object' } });
		return false;
	}
	for (const key of Object.keys(value))
		if (!keys.includes(key)) report({ code: 'unknownKey', path: [...path, key], params: { key } });
	return true;
}

/** Reports `required` unless `value` is a string with at least one non-space character. */
export function checkText(value: unknown, path: IssuePath, report: Report): value is string {
	if (typeof value !== 'string') report({ code: 'type', path, params: { expected: 'string' } });
	else if (!value.trim()) report({ code: 'required', path });
	else return true;
	return false;
}

export const prefixIssues = (prefix: IssuePath, issues: ConditionIssue[]): ConditionIssue[] =>
	issues.map((issue) => ({ ...issue, path: [...prefix, ...issue.path] }) as ConditionIssue);
