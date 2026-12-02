import { useRef, type KeyboardEvent } from 'react';
/**
 * Enter handling that never fires while an input method composes text.
 * A composition is detected from `compositionstart`/`compositionend`, `nativeEvent.isComposing` and the
 * legacy key code 229 that Safari reports for the Enter that confirms a composition.
 * `accepts` picks the Enter variants that count, by default every Enter without Shift.
 * Spread the result on the input. A matching Enter has its default action prevented before `onEnter` runs.
 */
export function useImeSafeEnter<E extends HTMLElement>(
	onEnter: (event: KeyboardEvent<E>) => void,
	accepts: (event: KeyboardEvent<E>) => boolean = (event) => !event.shiftKey,
) {
	const composing = useRef(false);
	return {
		onCompositionStart: () => {
			composing.current = true;
		},
		onCompositionEnd: () => {
			composing.current = false;
		},
		onKeyDown: (event: KeyboardEvent<E>) => {
			if (event.key !== 'Enter' || composing.current || event.nativeEvent.isComposing || event.keyCode === 229) return;
			if (!accepts(event)) return;
			event.preventDefault();
			onEnter(event);
		},
	};
}
