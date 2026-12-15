import { Button, Tooltip } from '@douyinfe/semi-ui';
import { IconRefresh } from '@douyinfe/semi-icons';
import { useAsyncAction } from '@axclogo/uikit/feedback';
import { text } from './core/locales/index.js';
/** Icon-only refresh button; a pending promise shows loading and a failure goes to `onError` or a toast. */
export function RefreshButton({
	onRefresh,
	loading,
	onError,
}: {
	onRefresh: () => void | Promise<void>;
	loading?: boolean;
	onError?: (error: unknown) => void;
}) {
	const { busy, run } = useAsyncAction(onError);
	return (
		<Tooltip content={text.refresh}>
			<Button
				size="small"
				type="tertiary"
				theme="light"
				aria-label={text.refresh}
				icon={<IconRefresh aria-hidden />}
				loading={busy || loading}
				disabled={busy || loading}
				onClick={() => void run(onRefresh)}
			/>
		</Tooltip>
	);
}
