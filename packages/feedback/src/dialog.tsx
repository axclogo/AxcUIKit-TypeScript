import type { ReactNode } from 'react';
import { Modal } from '@douyinfe/semi-ui';
import { text } from './core/locales/index.js';
import { useAsyncAction } from './async-action.js';
import { OverlayDepthProvider, useOverlayEscape } from '@axclogo/uikit/overlay';
/** Dialog width presets in pixels: small 480, medium 640, large 800. */
export type DialogWidth = 'small' | 'medium' | 'large';
const widths: Record<DialogWidth, number> = { small: 480, medium: 640, large: 800 };
interface DialogBaseProps {
	/** Whether the dialog is shown. */
	visible: boolean;
	title: ReactNode;
	children?: ReactNode;
	/** Width preset. Default `'small'`. */
	width?: DialogWidth;
	/** Called when the user cancels, presses Esc, clicks the mask or the close icon, and after a successful `onOk`. */
	onClose: () => void;
}
/** A dialog with cancel and confirm buttons. */
export interface ConfirmDialogProps extends DialogBaseProps {
	closeOnly?: false;
	/** Disables the confirm button. */
	okDisabled?: boolean;
	/** Style of the confirm button: `'primary'` (default) or `'danger'` for destructive confirmations. */
	okType?: 'primary' | 'danger';
	/** Confirm button text. Default is the Chinese word for confirm. */
	okText?: string;
	/** Cancel button text. Default is the Chinese word for cancel. */
	cancelText?: string;
	/**
	 * Called when the confirm button is clicked. A returned promise puts the confirm button in a loading state.
	 * After it resolves the dialog calls `onClose`. Returning or resolving `false` keeps the dialog open silently.
	 * A rejection or thrown error keeps the dialog open and is shown with `notify.error`.
	 */
	onOk?: () => unknown;
}
/** A dialog that only shows information, with one close button. */
export interface CloseOnlyDialogProps extends DialogBaseProps {
	closeOnly: true;
	/** Text of the only button. Default is the Chinese word for close. */
	closeText?: string;
}
/** Props of {@link Dialog}: confirm (default) or `closeOnly`. */
export type DialogProps = ConfirmDialogProps | CloseOnlyDialogProps;
/**
 * Standard dialog on Semi Modal with a scrolling body. By default it has cancel and confirm buttons; without
 * `onOk` confirming only closes it. `closeOnly` shows a single close button for information that needs no
 * decision.
 */
export function Dialog(props: DialogProps) {
	const { visible, title, children, width = 'small', onClose } = props;
	const { busy, run } = useAsyncAction();
	useOverlayEscape(visible, true, onClose);
	const shared = {
		visible,
		title,
		width: widths[width],
		closeOnEsc: false,
		onCancel: onClose,
		style: { maxWidth: 'calc(100vw - 32px)' },
		okButtonProps: { size: 'small' as const },
		cancelButtonProps: { size: 'small' as const },
	};
	const body = <div className="axc-dialog-body">{children}</div>;
	if (props.closeOnly)
		return (
			<OverlayDepthProvider>
				<Modal {...shared} hasCancel={false} okText={props.closeText ?? text.close} onOk={onClose}>
					{body}
				</Modal>
			</OverlayDepthProvider>
		);
	const { okDisabled, okType = 'primary', okText, cancelText, onOk } = props;
	// A failure keeps the dialog open and is shown with notify.error; resolving false keeps it open silently.
	const confirm = () =>
		run(async () => {
			if ((await onOk?.()) !== false) onClose();
		});
	return (
		<OverlayDepthProvider>
			<Modal
				{...shared}
				okText={okText ?? text.confirm}
				cancelText={cancelText ?? text.cancel}
				okType={okType}
				okButtonProps={{ size: 'small', disabled: okDisabled, loading: busy }}
				onOk={() => void confirm()}
			>
				{body}
			</Modal>
		</OverlayDepthProvider>
	);
}
