import { useEffect, useId, useSyncExternalStore, type ReactNode } from 'react';
import { SideSheet } from '@douyinfe/semi-ui';
export type DrawerSize = 'small' | 'medium' | 'large' | 'full';
export interface DrawerProps {
	open: boolean;
	size: DrawerSize;
	title: ReactNode;
	children: ReactNode;
	headerActions?: ReactNode;
	footer?: ReactNode;
	/** Override the width of any size step with a CSS length or a pixel number. */
	widths?: Partial<Record<DrawerSize, string | number>>;
	/** Close on Escape. Nested drawers close from the top one. Default true. */
	closeOnEsc?: boolean;
	/** Close when the mask is clicked. Default true. */
	maskClosable?: boolean;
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
const reducedQuery = '(prefers-reduced-motion: reduce)';
function subscribe(listener: () => void) {
	const query = window.matchMedia(reducedQuery);
	query.addEventListener('change', listener);
	return () => query.removeEventListener('change', listener);
}
function reducedMotion() {
	return window.matchMedia(reducedQuery).matches;
}
/** Display a controlled right-side Semi SideSheet. Closing requests (close button, Escape, mask click) go to
 * onClose; afterClose runs once the exit finishes. Motion is disabled under prefers-reduced-motion.
 * An unknown size throws TypeError. */
export function Drawer({
	open,
	size,
	title,
	children,
	headerActions,
	footer,
	widths: custom,
	closeOnEsc = true,
	maskClosable = true,
	className,
	onClose,
	afterClose,
}: DrawerProps) {
	if (!(size in widths)) throw new TypeError('Unknown Drawer size: ' + size);
	const id = useId();
	useEffect(() => {
		if (!open) return;
		stack.push(id);
		return () => {
			stack.splice(stack.indexOf(id), 1);
		};
	}, [open, id]);
	const reduced = useSyncExternalStore(subscribe, reducedMotion);
	return (
		<SideSheet
			visible={open}
			placement="right"
			width={custom?.[size] ?? widths[size]}
			className={['axc-drawer', className].filter(Boolean).join(' ')}
			motion={!reduced}
			closeOnEsc={closeOnEsc}
			maskClosable={maskClosable}
			bodyStyle={{ overflow: 'auto' }}
			title={
				<div className="axc-drawer-title">
					<div className="axc-drawer-title-text">{title}</div>
					{headerActions}
				</div>
			}
			footer={footer || undefined}
			onCancel={(e) => {
				if (e?.type === 'keydown' && stack[stack.length - 1] !== id) return;
				onClose();
			}}
			afterVisibleChange={(visible) => {
				if (!visible) afterClose?.();
			}}
		>
			{children}
		</SideSheet>
	);
}
