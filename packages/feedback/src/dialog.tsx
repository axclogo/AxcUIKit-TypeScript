import type { ComponentProps, CSSProperties, ReactNode } from 'react';
import { Modal } from '@douyinfe/semi-ui';
import { text } from './core/locales/index.js';
import { useAsyncAction } from './async-action.js';
import { OverlayDepthProvider, useOverlayEscape } from '@axclogo/uikit/overlay';
/** Named dialog width presets in pixels: small 480, medium 640, large 800. Pass `width` for any other width. */
export type DialogWidth = 'small' | 'medium' | 'large';
/** Dialog width: a named preset, a CSS length or a pixel number. */
export type DialogWidthValue = DialogWidth | string | number;
const widths: Record<DialogWidth, number> = { small: 480, medium: 640, large: 800 };
function resolveWidth(width: DialogWidthValue): string | number {
	return typeof width !== 'string' || !Object.hasOwn(widths, width) ? width : widths[width as DialogWidth];
}
/** Semi Modal props that Dialog owns; every other public Modal prop passes through unchanged. */
export type DialogOwnedModalProps =
	| 'visible'
	| 'title'
	| 'children'
	| 'width'
	| 'closeOnEsc'
	| 'maskClosable'
	| 'className'
	| 'style'
	| 'bodyStyle'
	| 'onCancel'
	| 'onOk'
	| 'okText'
	| 'cancelText'
	| 'okType'
	| 'hasCancel'
	| 'okButtonProps'
	| 'cancelButtonProps';
/**
 * Shared props for confirm and close-only dialogs. Other Semi Modal props (`zIndex`, `getPopupContainer`,
 * `footer`, `afterClose`, `maskStyle`, `modalContentClass` and the rest) pass through to the Modal.
 */
export interface DialogBaseProps extends Omit<ComponentProps<typeof Modal>, DialogOwnedModalProps> {
	/** Whether the dialog is shown. Keep it mounted to preserve its portal lifecycle. */
	open: boolean;
	/** Dialog title. */
	title: ReactNode;
	/** Dialog body. */
	children?: ReactNode;
	/** Width preset or explicit CSS length. Default `'small'`. */
	width?: DialogWidthValue;
	/** Close on Escape. Default true. Only the top UIKit overlay receives the key. */
	closeOnEsc?: boolean;
	/** Close when the mask is clicked. Default true. */
	maskClosable?: boolean;
	/**
	 * Class on Semi Modal's outer wrapper, which contains the mask and the panel. Use `style` or `modalContentClass`
	 * for the panel itself.
	 */
	className?: string;
	/** Inline styles on the dialog panel, merged after the default viewport cap. */
	style?: CSSProperties;
	/** Additional body styles, merged after the default scrolling layout. */
	bodyStyle?: CSSProperties;
	/** Called when the user cancels, presses Esc, clicks the mask or the close icon, and after a successful `onOk`. */
	onClose: () => void;
}
/** A dialog with cancel and confirm buttons. */
export interface ConfirmDialogProps extends DialogBaseProps {
	/** Uses the confirm layout. Default; mutually exclusive with `closeOnly: true`. */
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
	/** Shows only the close button instead of cancel and confirm buttons. */
	closeOnly: true;
	/** Text of the only button. Default is the Chinese word for close. */
	closeText?: string;
}
/** Props of {@link Dialog}: confirm (default) or `closeOnly`. */
export type DialogProps = ConfirmDialogProps | CloseOnlyDialogProps;
/** Confirm and close-only props that Dialog renders itself. */
const variantKeys = ['closeOnly', 'closeText', 'okDisabled', 'okType', 'okText', 'cancelText', 'onOk'];
/** The props left after Dialog's own props and the variant props are exactly the Semi Modal pass-through. */
function modalPassThrough(rest: object) {
	const modal: Record<string, unknown> = { ...rest };
	for (const key of variantKeys) Reflect.deleteProperty(modal, key);
	return modal as Omit<ComponentProps<typeof Modal>, DialogOwnedModalProps>;
}
/**
 * Standard dialog on Semi Modal with a scrolling body. By default it has cancel and confirm buttons; without
 * `onOk` confirming only closes it. `closeOnly` shows a single close button for information that needs no decision.
 */
export function Dialog(props: DialogProps) {
	const {
		open,
		title,
		children,
		width = 'small',
		closeOnEsc = true,
		maskClosable = true,
		className,
		style,
		bodyStyle,
		onClose,
		...modal
	} = props;
	const { busy, run } = useAsyncAction();
	useOverlayEscape({ active: open, closeOnEsc, onClose });
	const shared = {
		...modalPassThrough(modal),
		visible: open,
		title,
		width: resolveWidth(width),
		closeOnEsc: false,
		maskClosable,
		className,
		onCancel: onClose,
		style: { maxWidth: 'calc(100vw - 32px)', ...style },
		bodyStyle: { overflowY: 'auto' as const, ...bodyStyle },
	};
	const body = <div className="axc-dialog-body">{children}</div>;
	if (props.closeOnly) {
		const closeText = props.closeText ?? text.close;
		return (
			<OverlayDepthProvider>
				<Modal
					{...shared}
					hasCancel={false}
					okText={closeText}
					// Semi labels its footer buttons "confirm" and "cancel"; the visible text is the accessible name.
					okButtonProps={{ size: 'small', 'aria-label': closeText }}
					onOk={onClose}
				>
					{body}
				</Modal>
			</OverlayDepthProvider>
		);
	}
	const { okDisabled, okType = 'primary', okText = text.confirm, cancelText = text.cancel, onOk } = props;
	// A failure keeps the dialog open and is shown with notify.error; resolving false keeps it open silently.
	const confirm = () =>
		run(async () => {
			if ((await onOk?.()) !== false) onClose();
		});
	return (
		<OverlayDepthProvider>
			<Modal
				{...shared}
				okText={okText}
				cancelText={cancelText}
				okType={okType}
				// Semi labels its footer buttons "confirm" and "cancel"; the visible text is the accessible name.
				okButtonProps={{ size: 'small', disabled: okDisabled, loading: busy, 'aria-label': okText }}
				cancelButtonProps={{ size: 'small', 'aria-label': cancelText }}
				onOk={() => void confirm()}
			>
				{body}
			</Modal>
		</OverlayDepthProvider>
	);
}
