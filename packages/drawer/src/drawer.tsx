import {
	forwardRef,
	useCallback,
	useEffect,
	useId,
	useRef,
	type ComponentProps,
	type CSSProperties,
	type ReactNode,
} from 'react';
import { SideSheet, Typography } from '@douyinfe/semi-ui';
import { OverlayDepthProvider, useOverlayEscape } from '@axclogo/uikit/overlay';
/** Named drawer widths. Use `widths` to change a step or `width` for one drawer. */
export type DrawerSize = 'small' | 'medium' | 'large' | 'full';
/** Drawer and mask entrance/exit motion. */
export type DrawerAnimation = 'slide' | 'fade';
/** Supported drawer edges. Default `'right'`. */
export type DrawerPlacement = 'top' | 'bottom' | 'left' | 'right';
/** Props of {@link Drawer}. Semi SideSheet capabilities not owned by the wrapper are forwarded unchanged. */
export interface DrawerProps extends Omit<
	ComponentProps<typeof SideSheet>,
	| 'visible'
	| 'title'
	| 'children'
	| 'footer'
	| 'width'
	| 'size'
	| 'style'
	| 'bodyStyle'
	| 'headerStyle'
	| 'className'
	| 'placement'
	| 'closeOnEsc'
	| 'onCancel'
	| 'afterVisibleChange'
	| 'motion'
	| 'ref'
> {
	/** Whether the drawer is shown. Keep it mounted to run exit motion. */
	open: boolean;
	/** Width preset. Default `'medium'`. */
	size?: DrawerSize;
	/** Drawer heading. */
	title: ReactNode;
	/** Secondary line under the title, such as a record id or status. */
	subtitle?: ReactNode;
	/** Scroll the body (default), or bound content to the remaining height for host-managed scrolling. */
	contentLayout?: 'scroll' | 'fill';
	/** Drawer content. */
	children: ReactNode;
	/** Actions displayed beside the title. */
	headerActions?: ReactNode;
	/** Bottom actions. Falsy values omit the footer. */
	footer?: ReactNode;
	/** Override the width of any size step with a CSS length or a pixel number. */
	widths?: Partial<Record<DrawerSize, string | number>>;
	/** Explicit width, taking precedence over `size` and `widths`. */
	width?: string | number;
	/** Drawer edge. Slide motion follows this edge. Default `'right'`. */
	placement?: DrawerPlacement;
	/** Close on Escape. Nested drawers close from the top one. Default true. */
	closeOnEsc?: boolean;
	/** Panel motion: slide in from the selected edge, or fade the panel and mask. Default `'slide'`. */
	animation?: DrawerAnimation;
	/**
	 * Class on Semi SideSheet's outer wrapper, which contains the mask and the panel. Use `style` or `dialogClassName`
	 * for the panel itself.
	 */
	className?: string;
	/** Inline styles on the drawer panel, merged after the wrapper's layout and motion styles. */
	style?: CSSProperties;
	/** Additional body styles, merged after the selected content-layout styles. */
	bodyStyle?: CSSProperties;
	/** Additional header styles, merged after the title-row layout. */
	headerStyle?: CSSProperties;
	/** Called when the close button, Escape or mask requests closure. */
	onClose: () => void;
	/** Called once after the exit animation and focus restoration finish. */
	afterClose?: () => void;
}
const widths: Record<DrawerSize, string> = {
	small: 'min(100%, max(360px, 50%))',
	medium: 'min(100%, max(480px, 66.6667%))',
	large: 'min(100%, max(720px, calc(100% - 12rem)))',
	full: '100%',
};
const timing = 'cubic-bezier(0.16, 1, 0.3, 1)';
// Inline animation longhands on SideSheet replace Semi's animation without touching its classes; Semi's
// animationend handler still drives unmount. The host chooses the motion with `animation`; system settings do not
// change it.
function motionStyle(
	animation: DrawerAnimation,
	open: boolean,
	placement: DrawerPlacement,
	mask: boolean,
): CSSProperties {
	const kind = mask || animation === 'fade' ? 'fade' : placement;
	return {
		animationName: `axc-drawer-${kind}-${open ? 'in' : 'out'}`,
		animationDuration: open ? '200ms' : '160ms',
		animationTimingFunction: timing,
		animationFillMode: 'both',
	};
}
const TABBABLE =
	'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex], [contenteditable="true"]';
/** The panel's keyboard stops in DOM order: visible, enabled and in the Tab sequence. */
function tabStops(panel: HTMLElement) {
	return [...panel.querySelectorAll<HTMLElement>(TABBABLE)].filter(
		(element) => element.tabIndex >= 0 && element.checkVisibility(),
	);
}
/**
 * Semi SideSheet 2.79 neither names its dialog, moves focus into the panel nor keeps it there. While the drawer is
 * open the panel is named by the title, the title takes focus once the panel mounts (unless the content already
 * focused something inside, e.g. with `autoFocus`), and Tab and Shift+Tab cycle through the panel's controls
 * instead of reaching the page behind the mask.
 */
function useModalFocus(open: boolean, titleId: string) {
	const title = useRef<HTMLDivElement | null>(null);
	// Set once the open effect ran, which is after useOverlayEscape recorded the element to return focus to.
	const armed = useRef(false);
	const enter = useCallback(() => {
		const element = title.current;
		const panel = element?.closest<HTMLElement>('[role="dialog"]');
		if (!element || !panel) return;
		panel.setAttribute('aria-modal', 'true');
		panel.setAttribute('aria-labelledby', titleId);
		if (!panel.contains(document.activeElement)) element.focus({ preventScroll: true });
	}, [titleId]);
	useEffect(() => {
		if (!open) return;
		armed.current = true;
		enter();
		const contain = (event: KeyboardEvent) => {
			const panel = title.current?.closest<HTMLElement>('[role="dialog"]');
			if (event.key !== 'Tab' || !panel?.contains(document.activeElement)) return;
			const stops = tabStops(panel);
			if (stops.length === 0) return;
			const first = stops[0];
			const last = stops[stops.length - 1];
			const active = document.activeElement;
			if (event.shiftKey ? active === first || active === title.current : active === last) {
				event.preventDefault();
				(event.shiftKey ? last : first).focus();
			}
		};
		document.addEventListener('keydown', contain);
		return () => {
			armed.current = false;
			document.removeEventListener('keydown', contain);
		};
	}, [open, enter]);
	// Semi's portal can mount the title after the open effect; focus it as soon as it appears.
	return useCallback(
		(element: HTMLDivElement | null) => {
			title.current = element;
			if (element && armed.current) enter();
		},
		[enter],
	);
}
/**
 * Controlled Semi SideSheet with a title row, optional footer and shared overlay behavior. While open, focus
 * moves to the title and Tab stays inside the panel; on close it returns to the element that opened the drawer.
 * Closing requests go to `onClose`; `afterClose` runs once the exit finishes.
 */
export const Drawer = forwardRef<SideSheet, DrawerProps>(function Drawer(
	{
		open,
		size = 'medium',
		title,
		subtitle,
		children,
		contentLayout = 'scroll',
		headerActions,
		footer,
		widths: custom,
		width,
		placement = 'right',
		closeOnEsc = true,
		animation = 'slide',
		className,
		style,
		bodyStyle,
		headerStyle,
		maskStyle,
		onClose,
		afterClose,
		...sideSheetProps
	}: DrawerProps,
	ref,
) {
	const { restoreFocus } = useOverlayEscape({ active: open, closeOnEsc, onClose });
	const titleId = useId();
	const titleRef = useModalFocus(open, titleId);
	const resolvedWidth = width ?? custom?.[size] ?? widths[size];
	return (
		<OverlayDepthProvider>
			<SideSheet
				{...sideSheetProps}
				ref={ref}
				visible={open}
				placement={placement}
				width={resolvedWidth}
				className={['axc-drawer', className].filter(Boolean).join(' ')}
				motion
				style={{
					...motionStyle(animation, open, placement, false),
					overflow: 'hidden',
					width: resolvedWidth,
					...style,
				}}
				maskStyle={{
					...motionStyle(animation, open, placement, true),
					...maskStyle,
				}}
				closeOnEsc={false}
				bodyStyle={{
					...(contentLayout === 'fill'
						? { overflow: 'hidden', display: 'flex', flexDirection: 'column', minHeight: 0 }
						: { overflow: 'auto' }),
					...bodyStyle,
				}}
				headerStyle={{
					display: 'grid',
					gridTemplateColumns: 'minmax(0, 1fr) auto',
					alignItems: 'start',
					...headerStyle,
				}}
				title={
					<div className="axc-drawer-title">
						<div className="axc-drawer-title-main">
							<div ref={titleRef} id={titleId} className="axc-drawer-title-text" tabIndex={-1}>
								{title}
							</div>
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
});
