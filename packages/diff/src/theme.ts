import { EditorView } from '@codemirror/view';

// Colors read Semi tokens, so the host's body[theme-mode] switch restyles the diff without reconfiguring the view.
const added = 'var(--semi-color-success-light-default)';
const addedStrong = 'var(--semi-color-success-light-hover)';
const removed = 'var(--semi-color-danger-light-default)';
const removedStrong = 'var(--semi-color-danger-light-hover)';

/** CodeMirror theme of the diff viewer: frame, gutters, selection and added/removed lines from Semi tokens. */
export const diffTheme = EditorView.theme({
	'&': {
		color: 'var(--semi-color-text-0)',
		backgroundColor: 'var(--semi-color-bg-0)',
	},
	'&.cm-focused .cm-content:focus-visible': {
		outline: '2px solid var(--semi-color-primary)',
		outlineOffset: '2px',
	},
	'.cm-scroller': { fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace' },
	'.cm-content': { caretColor: 'transparent' },
	'.cm-cursor, .cm-dropCursor': { display: 'none' },
	'.cm-gutters': {
		backgroundColor: 'var(--semi-color-fill-0)',
		color: 'var(--semi-color-text-2)',
		border: 'none',
		borderRight: '1px solid var(--semi-color-border)',
	},
	'&.cm-focused .cm-selectionBackground, .cm-selectionBackground, .cm-content ::selection': {
		backgroundColor: 'var(--semi-color-primary-light-active)',
	},
	// Added lines: the changed side of a split view and the editor lines of a unified view.
	'.cm-changedLine, .cm-inlineChangedLine': { backgroundColor: added },
	// The repeated class outranks the light/dark rules of the merge base theme, which draw an underline gradient.
	'&.cm-editor.cm-editor .cm-changedText, .cm-insertedLine': { background: addedStrong },
	'ins.cm-insertedLine, del': { textDecoration: 'none' },
	'.cm-changedLineGutter, .cm-inlineChangedLineGutter': { backgroundColor: addedStrong },
	// Removed lines: deleted chunks of a unified view and the left side of a split view.
	'.cm-deletedChunk': { backgroundColor: removed },
	'&.cm-editor.cm-editor .cm-deletedText': { background: removedStrong },
	'.cm-deletedLineGutter': { backgroundColor: removedStrong },
	'&.cm-merge-a .cm-changedLine, &.cm-merge-a .cm-inlineChangedLine': { backgroundColor: removed },
	'&.cm-editor.cm-editor.cm-merge-a .cm-changedText': { background: removedStrong },
	'&.cm-merge-a .cm-changedLineGutter': { backgroundColor: removedStrong },
	'.cm-collapsedLines': {
		color: 'var(--semi-color-text-2)',
		backgroundColor: 'var(--semi-color-fill-0)',
	},
});
