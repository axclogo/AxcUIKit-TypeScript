import { act, fireEvent, screen, within } from '@testing-library/react';
/**
 * The wrapper around the control whose accessible name is `name`: its validation cell, or the element
 * around a standalone control. `scope` narrows the search to one row or group.
 */
export function cell(name: string, scope: HTMLElement = document.body, index = 0) {
	const named = within(scope).getAllByLabelText(name);
	// A filterable Semi select names both its trigger and the search input inside it.
	const controls = named.filter((control) => !named.some((other) => other !== control && other.contains(control)));
	return controls[index].closest<HTMLElement>('.axc-cell') ?? controls[index].parentElement!;
}
export const rows = () => [...document.querySelectorAll<HTMLElement>('.axc-rule')];
/** Opens the Semi select inside `box` and clicks the option whose label is `label`. */
export async function choose(box: HTMLElement, label: string) {
	fireEvent.click(box.querySelector('[role="combobox"]')!);
	await pick(label);
}
/** Clicks an option of the open select and lets Semi finish closing the list, which is when it reports the choice. */
export const pick = async (label: string) =>
	act(async () => {
		fireEvent.click(screen.getAllByRole('option').find((option) => option.textContent === label)!);
	});
/** The text input inside a cell. */
export const input = (box: HTMLElement) => box.querySelector('input, textarea') as HTMLInputElement;
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
/** Hovers `box` long enough for Semi's tooltip to open. */
export const hover = async (box: HTMLElement) =>
	act(async () => {
		fireEvent.mouseEnter(box);
		await sleep(120);
	});
/** Leaves `box` and waits for the tooltip to close. */
export const leave = async (box: HTMLElement) =>
	act(async () => {
		fireEvent.mouseLeave(box);
		await sleep(300);
	});
/** True when a control inside `box` shows its error state: Semi's `validateStatus="error"` or the logic marker's. */
export const invalid = (box: HTMLElement) => box.querySelector('[class*="-error"]') !== null;
/** Opens the Semi cascader inside `box` and clicks the options in `path`, outermost first. */
export async function chooseCascade(box: HTMLElement, ...path: string[]) {
	fireEvent.click(box.querySelector('.semi-cascader')!);
	for (const label of path)
		await act(async () => {
			const items = [...document.querySelectorAll<HTMLElement>('.semi-cascader-option')];
			fireEvent.click(items.find((item) => item.textContent === label)!);
		});
}
