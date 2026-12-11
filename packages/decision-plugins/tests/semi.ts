import { act, fireEvent, screen, within } from '@testing-library/react';
/** Open the Semi Select named `name` and click the option with exactly this text. */
export async function pick(name: string, text: string, root: HTMLElement = document.body) {
	const select = within(root).getByRole('combobox', { name });
	await act(async () => fireEvent.click(select));
	const option = screen.getAllByRole('option').find((o) => o.textContent === text)!;
	await act(async () => fireEvent.click(option));
}
/** Open the Semi Cascader named `name` and click each option of `path`, outermost first. */
export async function pickCascade(name: string, ...path: string[]) {
	const box = screen.getByLabelText(name);
	await act(async () => fireEvent.click(box));
	for (const text of path)
		await act(async () => {
			const items = [...document.querySelectorAll<HTMLElement>('.semi-cascader-option')];
			fireEvent.click(items.find((item) => item.textContent === text)!);
		});
}
