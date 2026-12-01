import { EditorView } from '@uiw/react-codemirror';
import { act, fireEvent, screen, waitFor } from '@testing-library/react';
export const change = (element: HTMLElement, value: string) => fireEvent.change(element, { target: { value } });
export const input = (name: string) => screen.getByRole<HTMLInputElement>('textbox', { name });
export const button = (name: string) => screen.getByRole<HTMLButtonElement>('button', { name });
export const switchOf = (name: string | RegExp) => screen.getByRole<HTMLInputElement>('switch', { name });
export const combo = (name: string) => screen.getByRole('combobox', { name });
/** Radio button of the 参数/JSON mode switch. */
export const mode = (name: string) => screen.getByRole<HTMLInputElement>('radio', { name });
export const selectedText = (name: string) => combo(name).querySelector('.semi-select-selection-text')?.textContent;
/** Opens a Semi Select and clicks the option with the given text (the newest matching list item). */
export async function pick(name: string, text: string) {
	await act(async () => fireEvent.click(combo(name)));
	const option = await waitFor(() => {
		const found = [...document.querySelectorAll('.semi-select-option')]
			.filter((node) => node.textContent === text)
			.at(-1);
		if (!found) throw new Error('No option ' + JSON.stringify(text));
		return found;
	});
	await act(async () => fireEvent.click(option));
}
/** The CodeMirror content of source mode, which loads lazily. */
export const source = () => screen.findByRole('textbox', { name: 'JSON' });
export function setSource(element: HTMLElement, text: string) {
	const view = EditorView.findFromDOM(element.closest<HTMLElement>('.cm-editor')!);
	if (!view) throw new Error('No CodeMirror view');
	act(() => view.dispatch({ changes: { from: 0, to: view.state.doc.length, insert: text } }));
}
export const sourceText = (element: HTMLElement) =>
	EditorView.findFromDOM(element.closest<HTMLElement>('.cm-editor')!)!.state.doc.toString();
