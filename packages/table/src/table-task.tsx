import { useState } from 'react';
import { Button, Tooltip } from '@douyinfe/semi-ui';
import { IconRefresh } from '@douyinfe/semi-icons';
import { text } from './core/locales/index.js';
/**
 * Run host tasks, track a pending promise and route failures to `onError`.
 * Without a handler the original error is rethrown.
 */
export function useTableTask(onError?: (error: unknown) => void) {
	const [busy, setBusy] = useState(false);
	const run = async (task: () => void | Promise<void>) => {
		try {
			const result = task();
			if (result) {
				setBusy(true);
				await result;
			}
		} catch (error) {
			if (!onError) throw error;
			onError(error);
		} finally {
			setBusy(false);
		}
	};
	return { busy, run };
}
export function RefreshButton({
	onRefresh,
	loading,
	onError,
}: {
	onRefresh: () => void | Promise<void>;
	loading?: boolean;
	onError?: (error: unknown) => void;
}) {
	const { busy, run } = useTableTask(onError);
	return (
		<Tooltip content={text.refresh}>
			<Button
				size="small"
				type="tertiary"
				theme="light"
				aria-label={text.refresh}
				icon={<IconRefresh />}
				loading={busy || loading}
				disabled={busy || loading}
				onClick={() => void run(onRefresh)}
			/>
		</Tooltip>
	);
}
