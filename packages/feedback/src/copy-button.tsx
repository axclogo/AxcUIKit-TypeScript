import { Button, Tooltip } from '@douyinfe/semi-ui';
import { IconCopy } from '@douyinfe/semi-icons';
import { text } from './core/locales/index.js';
import { notify } from './notify.js';
/** Props of {@link CopyButton}. */
export interface CopyButtonProps {
	/** Text written to the clipboard. */
	text: string;
	/** Replaces the clipboard write. A rejection or thrown error is reported with `notify.error`. */
	onCopy?: (text: string) => unknown;
	/** Accessible name and tooltip. Default is the Chinese word for copy. */
	label?: string;
	className?: string;
}
/**
 * Borderless small icon button that copies `text`.
 * Success shows a copied toast; a failure shows `notify.error` with the error.
 */
export function CopyButton({ text: value, onCopy, label = text.copy, className }: CopyButtonProps) {
	async function copy() {
		try {
			if (onCopy) await onCopy(value);
			else await navigator.clipboard.writeText(value);
			notify.success(text.copied);
		} catch (error) {
			notify.error(error instanceof Error ? error : String(error));
		}
	}
	return (
		<Tooltip content={label}>
			<Button
				size="small"
				theme="borderless"
				type="tertiary"
				className={className}
				icon={<IconCopy />}
				aria-label={label}
				onClick={() => void copy()}
			/>
		</Tooltip>
	);
}
