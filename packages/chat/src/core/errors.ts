import { UIKitError, type IssuePath } from '@axclogo/uikit/shared';
import type { ChatIssue } from './types.js';

/** Why `applyChatEvent` rejected an event. */
export type ChatEventErrorCode = 'unknownMessage' | 'unknownPart' | 'invalidDelta';

/** Formats a structured issue path for language-neutral debug messages. */
function formatPath(path: IssuePath): string {
	return path.reduce<string>((text, key) => (typeof key === 'number' ? `${text}[${key}]` : `${text}.${key}`), '$');
}

/** An event that does not fit the current messages. It is a host bug, so it is thrown. */
export class ChatEventError extends UIKitError {
	/** Why the event was rejected; also the code of the single entry in `issues`. */
	readonly code: ChatEventErrorCode;

	/** Creates an event error whose `issues` contains the supplied code and location. */
	constructor(
		code: ChatEventErrorCode,
		message: string,
		path: IssuePath = [],
		params?: Readonly<Record<string, unknown>>,
	) {
		super(message, [{ code, path, params }]);
		this.name = 'ChatEventError';
		this.code = code;
	}
}

/** Invalid external chat data. `issues` contains every validation problem in document order. */
export class ChatValidationError extends UIKitError {
	/** Every validation problem, in document order. */
	declare readonly issues: readonly ChatIssue[];

	/** Creates the error with a debug message listing each issue as `path: code`. */
	constructor(issues: readonly ChatIssue[]) {
		super(issues.map((issue) => `${formatPath(issue.path)}: ${issue.code}`).join('; '), issues);
		this.name = 'ChatValidationError';
	}
}
