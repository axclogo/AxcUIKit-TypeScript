import { createContext, useCallback, useContext, useEffect, useRef, type ReactNode } from 'react';

const OverlayDepthContext = createContext(0);

/** Props of {@link OverlayDepthProvider}. */
export interface OverlayDepthProviderProps {
	/** Overlay content whose nested overlays should receive a deeper logical layer. */
	children?: ReactNode;
}
/** Carries logical overlay nesting through React context, including portals rendered by Semi. */
export function OverlayDepthProvider({ children }: OverlayDepthProviderProps) {
	const depth = useContext(OverlayDepthContext);
	return <OverlayDepthContext.Provider value={depth + 1}>{children}</OverlayDepthContext.Provider>;
}

interface OverlayEntry {
	depth: number;
	openedAt: number;
	returnFocus: HTMLElement | null;
	onEscape: () => void;
}
const stack: OverlayEntry[] = [];
let sequence = 0;
// Child passive effects register before their parents, so logical depth must win over registration order.
function isAbove(candidate: OverlayEntry, current: OverlayEntry) {
	return (
		candidate.depth > current.depth || (candidate.depth === current.depth && candidate.openedAt > current.openedAt)
	);
}
function topOverlay() {
	let top: OverlayEntry | undefined;
	for (const entry of stack) {
		if (!top || isAbove(entry, top)) top = entry;
	}
	return top;
}
function handleKeyDown(event: KeyboardEvent) {
	if (event.key !== 'Escape' && event.keyCode !== 27) return;
	const top = topOverlay();
	if (!top) return;
	event.preventDefault();
	event.stopImmediatePropagation();
	if (!event.repeat) top.onEscape();
}
function listen() {
	window.addEventListener('keydown', handleKeyDown, true);
}
function unlisten() {
	window.removeEventListener('keydown', handleKeyDown, true);
}
function restoreEntryFocus(current: OverlayEntry) {
	if (
		typeof document === 'undefined' ||
		document.activeElement !== document.body ||
		!current.returnFocus?.isConnected ||
		stack.some((entry) => isAbove(entry, current))
	)
		return;
	current.returnFocus.focus({ preventScroll: true });
}
/** Restores focus and arbitrates Escape for UIKit overlays. Only the logically topmost overlay receives one key press. */
export interface OverlayEscape {
	/** Safe to call again after an exit animation; never overrides focus the host moved elsewhere or a newer overlay. */
	restoreFocus: () => void;
}
/** Options for registering one UIKit overlay in the shared Escape stack. */
export interface UseOverlayEscapeOptions {
	/** Whether the overlay is open and should receive Escape. */
	active: boolean;
	/** Whether Escape requests closure. False consumes Escape without closing a layer. Default true. */
	closeOnEsc?: boolean;
	/** Called when the topmost overlay receives a non-repeated Escape key press. */
	onClose: () => void;
}
/**
 * Registers an open UIKit overlay in the shared Escape stack. Render the overlay's content inside
 * `OverlayDepthProvider` so nested overlays always sort above their ancestors. `closeOnEsc={false}` consumes Escape
 * without closing anything, so it cannot reach a lower overlay. Focus returns to the opening element only when focus
 * fell to `body`, the target is still connected, and no deeper or newer same-depth overlay has taken over. Exceptions
 * from `onClose` propagate.
 */
export function useOverlayEscape({ active, closeOnEsc = true, onClose }: UseOverlayEscapeOptions): OverlayEscape {
	const depth = useContext(OverlayDepthContext);
	const latest = useRef({ closeOnEsc, onClose });
	latest.current = { closeOnEsc, onClose };
	const entry = useRef<OverlayEntry>();
	const restoreFocus = useCallback(() => {
		if (entry.current) restoreEntryFocus(entry.current);
	}, []);
	useEffect(() => {
		if (!active || typeof document === 'undefined' || typeof window === 'undefined') return;
		const value: OverlayEntry = {
			depth,
			openedAt: ++sequence,
			returnFocus: document.activeElement instanceof HTMLElement ? document.activeElement : null,
			onEscape: () => {
				if (latest.current.closeOnEsc) latest.current.onClose();
			},
		};
		entry.current = value;
		stack.push(value);
		if (stack.length === 1) listen();
		return () => {
			stack.splice(stack.indexOf(value), 1);
			if (stack.length === 0) unlisten();
			queueMicrotask(() => restoreEntryFocus(value));
		};
	}, [active, depth, restoreFocus]);
	return { restoreFocus };
}
