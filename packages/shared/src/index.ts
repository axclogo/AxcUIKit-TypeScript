/** Location of a problem inside a validated value. An empty path identifies the root. */
export type IssuePath = readonly (string | number)[];

/**
 * One language-neutral validation problem. Codes use camelCase and are stable within the owning package.
 * Hosts branch on `code`; user-facing text belongs to the package that defines the code.
 */
export interface Issue<Code extends string = string> {
	/** Machine-readable reason. Branch on it instead of parsing the error message. */
	code: Code;
	/** Object keys and array indexes leading from the validated root to the offending value; `[]` is the root. */
	path: IssuePath;
	/** Code-specific details such as the offending key or the expected type. Absent for codes without details. */
	params?: Readonly<Record<string, unknown>>;
	/** Optional host-provided display text. Package validators leave this unset and use their own localized messages. */
	message?: string;
}

/** Base error for package parsers and validators that report structured issues. */
export class UIKitError extends Error {
	/** Every problem found, in the order the validator reported them. */
	readonly issues: readonly Issue[];

	/** Creates an error with a language-neutral debug `message` and the structured `issues` behind it. */
	constructor(message: string, issues: readonly Issue[]) {
		super(message);
		this.name = 'UIKitError';
		this.issues = issues;
	}
}
