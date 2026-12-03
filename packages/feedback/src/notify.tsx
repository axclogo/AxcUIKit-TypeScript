import { Button, Toast } from '@douyinfe/semi-ui';
import type { ReactNode } from 'react';
import { useAsyncAction } from './async-action.js';
import { text } from './core/locales/index.js';
/** Toast durations in seconds. */
const duration = { success: 2, info: 3, warning: 4, error: 5 } as const;
/** A toast with an action stays at least this long so the user can reach the button. */
const ACTION_SECONDS = 6;
/** A button inside a toast, such as undo or retry. */
export interface NotifyAction {
	text: string;
	/**
	 * Runs on click. The toast closes once it succeeds; while a returned promise is pending the button loads.
	 * A failure keeps the toast open and shows `notify.error`.
	 */
	onClick: () => unknown;
}
/** Options of a toast. */
export interface NotifyOptions {
	/** Adds one action button; the toast then shows a close button and stays at least 6 seconds. */
	action?: NotifyAction;
}
type Kind = keyof typeof duration;
function ActionContent(props: { message: string; action: NotifyAction; close: () => void }) {
	const { busy, run } = useAsyncAction();
	return (
		<span className="axc-notify">
			<span className="axc-notify-message">{props.message}</span>
			<Button
				size="small"
				theme="borderless"
				loading={busy}
				onClick={() => void run(props.action.onClick).then((ok) => ok && props.close())}
			>
				{props.action.text}
			</Button>
		</span>
	);
}
function show(kind: Kind, message: string, options: NotifyOptions | undefined, showClose = false) {
	const action = options?.action;
	let id = '';
	const content: ReactNode = action ? (
		<ActionContent message={message} action={action} close={() => Toast.close(id)} />
	) : (
		message
	);
	id = Toast[kind]({
		content,
		duration: action ? Math.max(duration[kind], ACTION_SECONDS) : duration[kind],
		showClose: showClose || action !== undefined,
	});
}
/**
 * Standard operation-result toasts on Semi Toast.
 *
 * Wording convention: state the result in the past tense without trailing punctuation,
 * as in the table and form demos.
 */
export const notify = {
	/** Show a success message for 2 seconds. */
	success(message: string, options?: NotifyOptions): void {
		show('success', message, options);
	},
	/** Show an informational message for 3 seconds. */
	info(message: string, options?: NotifyOptions): void {
		show('info', message, options);
	},
	/** Show a warning for 4 seconds. */
	warning(message: string, options?: NotifyOptions): void {
		show('warning', message, options);
	},
	/**
	 * Show an error for 5 seconds with a close button. Takes a message or anything a callback threw:
	 * an `Error` contributes its `message`, other values their string form; an empty message falls back to a
	 * generic failure text.
	 */
	error(error: unknown, options?: NotifyOptions): void {
		const message = error instanceof Error ? error.message : String(error);
		show('error', message || text.failed, options, true);
	},
};
