import { ImagePreview as SemiImagePreview } from '@douyinfe/semi-ui';
import type { ComponentProps, ReactNode } from 'react';
import { OverlayDepthProvider, useOverlayEscape } from './overlay.js';
/** Props of {@link ImagePreview}. Semi preview options are forwarded except Semi visibility aliases. */
export interface ImagePreviewProps extends Omit<
	ComponentProps<typeof SemiImagePreview>,
	'visible' | 'defaultVisible' | 'onVisibleChange' | 'closeOnEsc' | 'onClose'
> {
	/** Shows the preview. Keep the component mounted and toggle this prop. Default false. */
	open?: boolean;
	/** One image or an ordered gallery. */
	src?: string | string[];
	/** Optional title in the preview header. */
	previewTitle?: ReactNode;
	/** Close on Escape. Default true. Only the top UIKit overlay receives the key. */
	closeOnEsc?: boolean;
	/** Called by the close button, mask or Escape. */
	onClose: () => void;
}
/** Semi ImagePreview registered in UIKit's topmost-overlay Escape arbitration. */
export function ImagePreview({
	open = false,
	closeOnEsc = true,
	onClose,
	previewTitle,
	renderHeader,
	...props
}: ImagePreviewProps) {
	useOverlayEscape({ active: open, closeOnEsc, onClose });
	return (
		<OverlayDepthProvider>
			<SemiImagePreview
				{...props}
				visible={open}
				closeOnEsc={false}
				onClose={onClose}
				renderHeader={renderHeader ?? (previewTitle !== undefined ? () => previewTitle : undefined)}
			/>
		</OverlayDepthProvider>
	);
}
