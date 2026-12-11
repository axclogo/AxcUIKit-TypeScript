import { useRef, type KeyboardEvent } from 'react';
/** Keyboard and composition handlers returned by {@link useImeSafeEnter}; spread them on a Semi Input or TextArea. */
export interface ImeSafeEnterHandlers<E extends HTMLElement> {
	/** Marks an input method composition as started, so Enter is ignored until it ends. */
	onCompositionStart: () => void;
	/** Marks the composition as finished, so the next accepted Enter calls `onEnter`. */
	onCompositionEnd: () => void;
	/** Prevents the default action of an accepted Enter outside a composition and calls `onEnter`; other keys pass through. */
	onKeyDown: (event: KeyboardEvent<E>) => void;
}
/**
 * Enter handling that never fires while an input method composes text, for search boxes and message inputs.
 * A composition is detected from `compositionstart`/`compositionend`, `nativeEvent.isComposing` and the
 * legacy key code 229 that Safari reports for the Enter that confirms a composition.
 * `accepts` picks the Enter variants that count, by default every Enter without Shift.
 * A matching Enter has its default action prevented before `onEnter` runs.
 */
export function useImeSafeEnter<E extends HTMLElement>(
	onEnter: (event: KeyboardEvent<E>) => void,
	accepts: (event: KeyboardEvent<E>) => boolean = (event) => !event.shiftKey,
): ImeSafeEnterHandlers<E> {
	const composing = useRef(false);
	return {
		onCompositionStart: () => {
			composing.current = true;
		},
		onCompositionEnd: () => {
			composing.current = false;
		},
		onKeyDown: (event) => {
			if (event.key !== 'Enter' || composing.current || event.nativeEvent.isComposing || event.keyCode === 229) return;
			if (!accepts(event)) return;
			event.preventDefault();
			onEnter(event);
		},
	};
}
