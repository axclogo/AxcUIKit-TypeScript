import type { CSSProperties, ReactNode } from 'react';
import { SideSheet, Typography } from '@douyinfe/semi-ui';
import { OverlayDepthProvider, useOverlayEscape } from '@axclogo/uikit/overlay';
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
	const { restoreFocus } = useOverlayEscape(open, closeOnEsc, onClose);
	return (
		<OverlayDepthProvider>
			<SideSheet
				visible={open}
				placement="right"
				width={custom?.[size] ?? widths[size]}
				className={['axc-drawer', className].filter(Boolean).join(' ')}
				motion
				style={{ ...motionStyle(animation, open, false), overflow: 'hidden' }}
				maskStyle={motionStyle(animation, open, true)}
				closeOnEsc={false}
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
				onCancel={onClose}
				afterVisibleChange={(visible) => {
					if (!visible) {
						restoreFocus();
						afterClose?.();
					}
				}}
			>
				<div className={`axc-drawer-content${contentLayout === 'fill' ? ' axc-drawer-content-fill' : ''}`}>
					{children}
				</div>
			</SideSheet>
		</OverlayDepthProvider>
	);
}
