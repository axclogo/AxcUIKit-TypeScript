import { useCallback, useLayoutEffect, useMemo, useRef } from 'react';
import { HighlightStyle, syntaxHighlighting } from '@codemirror/language';
import { tags } from '@lezer/highlight';
import ReactCodeMirror, { EditorView, keymap, Prec, type Extension, type KeyBinding } from '@uiw/react-codemirror';
export interface SourceTextProps {
	value: string;
	onChange: (value: string) => void;
	label: string;
	describedBy?: string;
	invalid?: boolean;
	readOnly?: boolean;
	disabled?: boolean;
	/** Fixed height. Defaults to 220px, or to the content height when read-only. */
	height?: number | string;
	/** Grow with the content between minHeight and maxHeight instead of using the fixed height. */
	autoGrow?: boolean;
	minHeight?: number | string;
	maxHeight?: number | string;
	placeholder?: string;
}
export interface CodeEditorProps extends Omit<SourceTextProps, 'onChange'> {
	onChange?: (value: string) => void;
	language?: Extension;
	extensions?: readonly Extension[];
	theme?: 'light' | 'dark' | 'none';
	autoFocus?: boolean;
	wordWrap?: boolean;
	className?: string;
	onRun?: () => void;
	onSave?: () => void;
}
const tokenSetup = { syntaxHighlighting: false };
// Read-only content reads like a Markdown code block: no gutter, fold markers, active line or caret.
const readOnlySetup = {
	lineNumbers: false,
	foldGutter: false,
	highlightActiveLine: false,
	highlightActiveLineGutter: false,
};
const dimension = (value: number | string | undefined) => (typeof value === 'number' ? value + 'px' : value);
// Frame, gutter, selection, cursor and active line read Semi tokens, so the host's body[theme-mode] switch restyles them.
const tokenTheme = EditorView.theme({
	'&': {
		color: 'var(--semi-color-text-0)',
		borderRadius: 'var(--semi-border-radius-medium)',
	},
	'&.cm-focused': { outline: 'none', borderColor: 'var(--semi-color-primary)' },
	'&[data-invalid]': { borderColor: 'var(--semi-color-danger)' },
	'&[data-disabled]': {
		backgroundColor: 'var(--semi-color-fill-0)',
		color: 'var(--semi-color-disabled-text)',
		cursor: 'not-allowed',
		pointerEvents: 'none',
	},
	'.cm-content': { caretColor: 'var(--semi-color-text-0)' },
	'.cm-cursor, .cm-dropCursor': { borderLeftColor: 'var(--semi-color-text-0)' },
	'.cm-gutters': {
		backgroundColor: 'var(--semi-color-fill-0)',
		color: 'var(--semi-color-text-2)',
		border: 'none',
		borderRight: '1px solid var(--semi-color-border)',
	},
	'.cm-activeLine': { backgroundColor: 'var(--semi-color-fill-0)' },
	'.cm-activeLineGutter': { backgroundColor: 'var(--semi-color-fill-1)', color: 'var(--semi-color-text-0)' },
	'&.cm-focused .cm-selectionBackground, .cm-selectionBackground, .cm-content ::selection': {
		backgroundColor: 'var(--semi-color-primary-light-active)',
	},
	'.cm-placeholder': { color: 'var(--semi-color-text-2)' },
});
const editableFrame = EditorView.theme({
	'&': { backgroundColor: 'var(--semi-color-bg-0)', border: '1px solid var(--semi-color-border)' },
	'.cm-content': { padding: '8px 0' },
});
const readOnlyTheme = EditorView.theme({
	'&': { backgroundColor: 'var(--semi-color-fill-0)', border: 'none' },
	'.cm-scroller': { fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace' },
	'.cm-content': { padding: '12px 16px', caretColor: 'transparent' },
	'.cm-line': { padding: '0' },
	'.cm-cursor, .cm-dropCursor': { display: 'none' },
});
/** Syntax colors from Semi tokens, readable in light and dark mode; shared by every CodeMirror view in UIKit. */
export const semiHighlight = syntaxHighlighting(
	HighlightStyle.define([
		{ tag: [tags.keyword, tags.operatorKeyword, tags.modifier], color: 'var(--semi-color-primary)' },
		{ tag: [tags.string, tags.regexp], color: 'var(--semi-color-success)' },
		{ tag: [tags.number, tags.bool, tags.null, tags.atom], color: 'var(--semi-color-warning)' },
		{ tag: [tags.comment, tags.meta], color: 'var(--semi-color-text-2)', fontStyle: 'italic' },
		{ tag: [tags.typeName, tags.className, tags.propertyName], color: 'var(--semi-color-info)' },
		{ tag: [tags.heading, tags.strong], fontWeight: 'bold' },
		{ tag: tags.emphasis, fontStyle: 'italic' },
		{ tag: [tags.link, tags.url], color: 'var(--semi-color-link)', textDecoration: 'underline' },
		{ tag: tags.invalid, color: 'var(--semi-color-danger)' },
	]),
);
/** Edit controlled source text using CodeMirror 6. Language, completion and diagnostic extensions
 * come from the caller. Without an explicit theme, colors come from Semi tokens. Mod-Enter and Mod-S
 * invoke the supplied callbacks; exceptions propagate. */
export function CodeEditor({
	value,
	onChange,
	label,
	describedBy,
	invalid,
	language,
	extensions,
	theme,
	readOnly,
	disabled,
	height,
	autoGrow,
	minHeight,
	maxHeight,
	placeholder,
	autoFocus,
	wordWrap,
	className,
	onRun,
	onSave,
}: CodeEditorProps) {
	// The React wrapper reconfigures the view whenever its callbacks change identity.
	const latest = useRef({ onChange, onRun, onSave });
	useLayoutEffect(() => {
		latest.current = { onChange, onRun, onSave };
	}, [onChange, onRun, onSave]);
	const change = useCallback((text: string) => latest.current.onChange?.(text), []);
	const canRun = !!onRun,
		canSave = !!onSave;
	const setup = useMemo(() => {
		const result: Extension[] = [
			EditorView.editorAttributes.of({
				...(invalid ? { 'data-invalid': '' } : {}),
				...(disabled ? { 'data-disabled': '' } : {}),
			}),
			EditorView.contentAttributes.of({
				'aria-label': label,
				...(describedBy ? { 'aria-describedby': describedBy } : {}),
				'aria-invalid': String(!!invalid),
				'aria-disabled': String(!!disabled),
				'aria-readonly': String(!!readOnly || !!disabled),
				...(disabled ? { tabindex: '-1' } : {}),
			}),
		];
		if (theme === undefined) result.push(tokenTheme, semiHighlight, readOnly ? readOnlyTheme : editableFrame);
		if (language) result.push(language);
		if (wordWrap) result.push(EditorView.lineWrapping);
		const keys: KeyBinding[] = [];
		if (canRun)
			keys.push({
				key: 'Mod-Enter',
				run: () => {
					latest.current.onRun?.();
					return true;
				},
			});
		if (canSave)
			keys.push({
				key: 'Mod-s',
				run: () => {
					latest.current.onSave?.();
					return true;
				},
			});
		if (!disabled && keys.length) result.push(Prec.highest(keymap.of(keys)));
		if (extensions) result.push(...extensions);
		return result;
	}, [label, describedBy, invalid, readOnly, disabled, language, wordWrap, extensions, canRun, canSave, theme]);
	return (
		<ReactCodeMirror
			className={className}
			value={value}
			onChange={onChange ? change : undefined}
			extensions={setup}
			theme={theme ?? 'none'}
			height={autoGrow ? undefined : dimension(height ?? (readOnly ? undefined : 220))}
			minHeight={dimension(minHeight)}
			maxHeight={dimension(maxHeight)}
			placeholder={placeholder}
			autoFocus={autoFocus}
			readOnly={readOnly || disabled}
			editable={!disabled}
			basicSetup={{ ...(theme === undefined && tokenSetup), ...(readOnly && readOnlySetup) }}
			indentWithTab={false}
		/>
	);
}
