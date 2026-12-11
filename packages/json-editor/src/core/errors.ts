import { UIKitError } from '@axclogo/uikit/shared';
import type { JsonIssue } from './types.js';

/** Reports malformed JSON source or values outside finite JSON data. */
export class JsonValidationError extends UIKitError {
	/** Every issue found during parsing, with the JSON editor's stable code union. */
	declare readonly issues: readonly JsonIssue[];
	/** Creates an error with every issue found during parsing. */
	constructor(issues: readonly JsonIssue[]) {
		super(issues[0]?.code ?? 'invalidJson', issues);
		this.name = 'JsonValidationError';
	}
}

/** Reports invalid editor configuration with machine-readable issue paths. */
export class JsonConfigurationError extends UIKitError {
	/** Every configuration issue found before rendering, with the JSON editor's stable code union. */
	declare readonly issues: readonly JsonIssue[];
	/** Creates an error with every configuration issue found before rendering. */
	constructor(issues: readonly JsonIssue[]) {
		super(issues.map((issue) => `${issue.code} at ${JSON.stringify(issue.path)}`).join('; '), issues);
		this.name = 'JsonConfigurationError';
	}
}
