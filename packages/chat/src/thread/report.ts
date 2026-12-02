import { notify } from '@axclogo/uikit/feedback';
/** Shows a failed host callback as an error toast. */
export function report(error: unknown): void {
	notify.error(error instanceof Error ? error : String(error));
}
