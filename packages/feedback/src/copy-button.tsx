import { forwardRef, type ComponentProps, type CSSProperties, type MouseEvent } from 'react';
import { Button, Tooltip } from '@douyinfe/semi-ui';
import { IconCopy } from '@douyinfe/semi-icons';
import { text } from './core/locales/index.js';
import { notify } from './notify.js';
/** Props of {@link CopyButton}. Native and Semi Button props are forwarded to the button. */
export interface CopyButtonProps extends Omit<ComponentProps<typeof Button>, 'onClick'> {
	/** Additional class on the Semi Button root. */
	className?: string;
	/** Additional styles on the Semi Button root. */
	style?: CSSProperties;
	/** Text written to the clipboard. */
	text: string;
	/** Replaces the clipboard write. A rejection or thrown error is reported with `notify.error`. */
	onCopy?: (text: string) => unknown;
	/** Accessible name and tooltip. Default is the Chinese word for copy. */
	label?: string;
	/** Additional click handler; clipboard work runs first and failures are reported without rejecting. */
	onClick?: (event: MouseEvent<HTMLButtonElement>) => void;
}
/**
 * Borderless small icon button that copies `text`.
 * Success shows a copied toast; a failure shows `notify.error` with the error.
 */
export const CopyButton = forwardRef<Button, CopyButtonProps>(function CopyButton(
	{ text: value, onCopy, label = text.copy, onClick, ...buttonProps },
	ref,
) {
	async function copy(event: MouseEvent<HTMLButtonElement>) {
		onClick?.(event);
		try {
			if (onCopy) await onCopy(value);
			else await navigator.clipboard.writeText(value);
			notify.success(text.copied);
		} catch (error) {
			notify.error(error);
		}
	}
	return (
		<Tooltip content={label}>
			<Button
				{...buttonProps}
				ref={ref}
				size="small"
				theme="borderless"
				type="tertiary"
				icon={<IconCopy aria-hidden />}
				aria-label={label}
				onClick={(event) => void copy(event)}
			/>
		</Tooltip>
	);
});
