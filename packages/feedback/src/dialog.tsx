import { useState, type ReactNode } from 'react';
import { Modal } from '@douyinfe/semi-ui';
import { text } from './core/locales/index.js';
import { notify } from './notify.js';
/** Dialog width presets in pixels: small 480, medium 640, large 800. */
export type DialogWidth = 'small' | 'medium' | 'large';
const widths: Record<DialogWidth, number> = { small: 480, medium: 640, large: 800 };
/** Props of {@link Dialog}. */
export interface DialogProps {
	/** Whether the dialog is shown. */
	visible: boolean;
	title: ReactNode;
	children?: ReactNode;
	/** Width preset. Default `'small'`. */
	width?: DialogWidth;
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
	/** Called when the user cancels, presses Esc, clicks the mask or the close icon, and after a successful `onOk`. */
	onClose: () => void;
}
/**
 * Standard dialog on Semi Modal with cancel and confirm buttons and a scrolling body.
 * Without `onOk` confirming only closes the dialog.
 */
export function Dialog({
	visible,
	title,
	children,
	width = 'small',
	okDisabled,
	okType = 'primary',
	okText,
	cancelText,
	onOk,
	onClose,
}: DialogProps) {
	const [loading, setLoading] = useState(false);
	async function confirm() {
		setLoading(true);
		try {
			if ((await onOk?.()) === false) return;
			onClose();
		} catch (error) {
			notify.error(error instanceof Error ? error : String(error));
		} finally {
			setLoading(false);
		}
	}
	return (
		<Modal
			visible={visible}
			title={title}
			width={widths[width]}
			okText={okText ?? text.confirm}
			cancelText={cancelText ?? text.cancel}
			okType={okType}
			okButtonProps={{ disabled: okDisabled, loading }}
			onOk={() => void confirm()}
			onCancel={onClose}
		>
			<div className="axc-dialog-body">{children}</div>
		</Modal>
	);
}
