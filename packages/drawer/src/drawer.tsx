import { useEffect, useId, useRef, type CSSProperties, type ReactNode } from 'react';
import { SideSheet, Typography } from '@douyinfe/semi-ui';
export type DrawerSize = 'small' | 'medium' | 'large' | 'full';
export type DrawerAnimation = 'slide' | 'fade';
export interface DrawerProps {
	open: boolean;
	size: DrawerSize;
	title: ReactNode;
	/** Secondary line under the title, such as a record id or status. */
	subtitle?: ReactNode;
	/** Scroll the body (default), or bound content to the remaining height for host-managed scrolling. */
	contentLayout?: 'scroll' | 'fill';
	children: ReactNode;
	headerActions?: ReactNode;
	footer?: ReactNode;
	/** Override the width of any size step with a CSS length or a pixel number. */
	widths?: Partial<Record<DrawerSize, string | number>>;
	/** Close on Escape. Nested drawers close from the top one. Default true. */
	closeOnEsc?: boolean;
	/** Close when the mask is clicked. Default true. */
	maskClosable?: boolean;
	/** Panel motion: slide in from the right edge, or fade the panel and mask. Default 'slide'. */
	animation?: DrawerAnimation;
	className?: string;
	onClose: () => void;
	afterClose?: () => void;
}
const widths: Record<DrawerSize, string> = {
	small: 'min(100%, max(360px, 50%))',
	medium: 'min(100%, max(480px, 66.6667%))',
	large: 'min(100%, max(720px, calc(100% - 12rem)))',
	full: '100%',
};
// Open drawers in opening order; Escape only reaches the last one.
const stack: string[] = [];
const timing = 'cubic-bezier(0.16, 1, 0.3, 1)';
// The keyframes live in styles.css. Inline animation longhands on the SideSheet style and maskStyle props replace Semi's
// own animation without touching its classes; Semi's animationend handler still drives the unmount.
function motionStyle(animation: DrawerAnimation, open: boolean, mask: boolean): CSSProperties {
	const kind = mask || animation === 'fade' ? 'fade' : 'slide';
	return {
		animationName: `axc-drawer-${kind}-${open ? 'in' : 'out'}`,
		animationDuration: open ? '200ms' : '160ms',
		animationTimingFunction: timing,
		animationFillMode: 'both',
	};
}
/** Display a controlled right-side Semi SideSheet. Closing requests (close button, Escape, mask click) go to
 * onClose; afterClose runs once the exit finishes. Both animations ease out in about 200 ms in and 160 ms out.
 * An unknown size throws TypeError. */
export function Drawer({
	open,
	size,
	title,
	subtitle,
	children,
	contentLayout = 'scroll',
	headerActions,
	footer,
	widths: custom,
	closeOnEsc = true,
	maskClosable = true,
	animation = 'slide',
	className,
	onClose,
	afterClose,
}: DrawerProps) {
	if (!(size in widths)) throw new TypeError('Unknown Drawer size: ' + size);
	const id = useId();
	const returnFocus = useRef<HTMLElement | null>(null);
	const previousDrawer = useRef<string>();
	useEffect(() => {
		if (!open) return;
		returnFocus.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
		previousDrawer.current = stack.at(-1);
		stack.push(id);
		return () => {
			stack.splice(stack.indexOf(id), 1);
		};
	}, [open, id]);
	return (
		<SideSheet
			visible={open}
			placement="right"
			width={custom?.[size] ?? widths[size]}
			className={['axc-drawer', className].filter(Boolean).join(' ')}
			motion
			style={motionStyle(animation, open, false)}
			maskStyle={motionStyle(animation, open, true)}
			closeOnEsc={closeOnEsc}
			maskClosable={maskClosable}
			bodyStyle={
				contentLayout === 'fill'
					? { overflow: 'hidden', display: 'flex', flexDirection: 'column', minHeight: 0 }
					: { overflow: 'auto' }
			}
			headerStyle={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) auto', alignItems: 'start' }}
			title={
				<div className="axc-drawer-title">
					<div className="axc-drawer-title-main">
						<div className="axc-drawer-title-text">{title}</div>
						{subtitle !== undefined && (
							<Typography.Text type="tertiary" size="small" ellipsis={{ showTooltip: true }}>
								{subtitle}
							</Typography.Text>
						)}
					</div>
					{headerActions}
				</div>
			}
			footer={footer && <div className="axc-drawer-footer">{footer}</div>}
			onCancel={(e) => {
				if (e.type === 'keydown' && stack[stack.length - 1] !== id) return;
				onClose();
			}}
			afterVisibleChange={(visible) => {
				if (!visible) {
					if (
						document.activeElement === document.body &&
						returnFocus.current?.isConnected &&
						stack.at(-1) === previousDrawer.current
					)
						returnFocus.current.focus({ preventScroll: true });
					afterClose?.();
				}
			}}
		>
			<div className={`axc-drawer-content${contentLayout === 'fill' ? ' axc-drawer-content-fill' : ''}`}>
				{children}
			</div>
		</SideSheet>
	);
}
