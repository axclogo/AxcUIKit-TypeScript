import { Toast } from '@douyinfe/semi-ui';
import { text } from './core/locales/index.js';
/** Toast durations in seconds. */
const duration = { success: 2, info: 3, warning: 4, error: 5 } as const;
/**
 * Standard operation-result toasts on Semi Toast.
 *
 * Wording convention: state the result in the past tense without trailing punctuation,
 * as in the table and form demos.
 */
export const notify = {
	/** Show a success message for 2 seconds. */
	success(message: string): void {
		Toast.success({ content: message, duration: duration.success });
	},
	/** Show an informational message for 3 seconds. */
	info(message: string): void {
		Toast.info({ content: message, duration: duration.info });
	},
	/** Show a warning for 4 seconds. */
	warning(message: string): void {
		Toast.warning({ content: message, duration: duration.warning });
	},
	/**
	 * Show an error for 5 seconds with a close button.
	 * An `Error` contributes its `message`; an empty message falls back to a generic failure text.
	 */
	error(errorOrMessage: Error | string): void {
		const message = errorOrMessage instanceof Error ? errorOrMessage.message : errorOrMessage;
		Toast.error({ content: message || text.failed, duration: duration.error, showClose: true });
	},
};
