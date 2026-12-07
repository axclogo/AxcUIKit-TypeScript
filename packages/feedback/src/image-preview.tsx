import { ImagePreview as SemiImagePreview } from '@douyinfe/semi-ui';
import type { ReactNode } from 'react';
import { OverlayDepthProvider, useOverlayEscape } from '@axclogo/uikit/overlay';
/** Props of {@link ImagePreview}, the UIKit wrapper around Semi's public image preview. */
export interface ImagePreviewProps {
	/** Shows the preview. Keep the component mounted and toggle this prop. */
	visible?: boolean;
	/** One image or an ordered gallery. */
	src?: string | string[];
	/** Optional title in the preview header. */
	previewTitle?: ReactNode;
	/** Index of the shown image. */
	currentIndex?: number;
	/** Called when the shown image changes. */
	onChange?: (index: number) => void;
	/** Close when the mask is clicked. Default true. */
	maskClosable?: boolean;
	/** Close on Escape. Default true. Only the top UIKit overlay receives the key. */
	closeOnEsc?: boolean;
	/** Called by the close button, mask or Escape. */
	onClose: () => void;
}
/** Semi ImagePreview registered in UIKit's topmost-overlay Escape arbitration. */
export function ImagePreview({ closeOnEsc = true, onClose, ...props }: ImagePreviewProps) {
	useOverlayEscape(!!props.visible, closeOnEsc, onClose);
	return (
		<OverlayDepthProvider>
			<SemiImagePreview {...props} closeOnEsc={false} onClose={onClose} />
		</OverlayDepthProvider>
	);
}
