import { useRef, useState } from 'react';
import { notify } from './notify.js';
/** State and runner returned by {@link useAsyncAction}. */
export interface AsyncAction {
	/** True while a task started by `run` is pending. */
	busy: boolean;
	/**
	 * Runs a host callback. While a returned promise is pending `busy` is true and further calls are ignored.
	 * Resolves `true` on success and `false` when the task failed or was ignored; it never rejects.
	 */
	run: (task: () => unknown) => Promise<boolean>;
}
/**
 * Runs host callbacks from buttons and menus with one behavior across the kit: a loading state while the
 * callback's promise is pending, no second run while busy, and failures reported once. A failure goes to
 * `onError` when given, otherwise to `notify.error`.
 */
export function useAsyncAction(onError?: (error: unknown) => void): AsyncAction {
	const [busy, setBusy] = useState(false);
	const running = useRef(false);
	async function run(task: () => unknown) {
		if (running.current) return false;
		running.current = true;
		try {
			const result = task();
			if (result instanceof Promise) {
				setBusy(true);
				await result;
			}
			return true;
		} catch (error) {
			if (onError) onError(error);
			else notify.error(error);
			return false;
		} finally {
			running.current = false;
			setBusy(false);
		}
	}
	return { busy, run };
}
