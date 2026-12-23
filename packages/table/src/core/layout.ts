/** Content-box width available to a table, excluding padding and borders. */
export function getTableContentWidth(element: Element): number {
	const style = getComputedStyle(element);
	const width = element.clientWidth - (parseFloat(style.paddingLeft) || 0) - (parseFloat(style.paddingRight) || 0);
	return Math.max(0, width);
}

/** Horizontal overflow width of a table scroll area, in pixels. */
export function getTableScrollWidth(element: Element): number {
	return element.scrollWidth;
}

/** Extra width needed by a non-fixed filler column so the table fills its content box without stretching columns. */
export function getTableFillerWidth(element: Element, columnsWidth: number): number {
	return Math.max(0, getTableContentWidth(element) - columnsWidth);
}
