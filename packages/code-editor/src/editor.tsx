import {
	forwardRef,
	useCallback,
	useImperativeHandle,
	useLayoutEffect,
	useMemo,
	useRef,
	type ComponentPropsWithoutRef,
	type CSSProperties,
} from 'react';
import { HighlightStyle, syntaxHighlighting } from '@codemirror/language';
import { tags } from '@lezer/highlight';
import ReactCodeMirror, {
	EditorView,
	keymap,
	Prec,
	type Extension,
	type KeyBinding,
	type ReactCodeMirrorRef,
} from '@uiw/react-codemirror';

/** Props shared by controlled source-text editors. */
export interface SourceTextProps {
	/** Current source text. */
	value: string;
	/** Receives source text after a user edit. */
	onChange: (value: string) => void;
	/** Accessible name of the editable content. */
	label: string;
	/** ID of an element that describes the control, such as validation feedback. */
	describedBy?: string;
	/** Marks the control as invalid without changing its value. */
	invalid?: boolean;
	/** Prevents editing while keeping the text selectable. */
	readOnly?: boolean;
	/** Prevents editing and removes the control from the tab sequence. */
	disabled?: boolean;
	/** Fixed height. Defaults to 220px, or to the content height when read-only. */
	height?: number | string;
	/** Grow with the content between minHeight and maxHeight instead of using the fixed height. */
	autoGrow?: boolean;
	/** Minimum height in pixels or a CSS length when autoGrow is enabled. */
	minHeight?: number | string;
	/** Maximum height in pixels or a CSS length when autoGrow is enabled. */
	maxHeight?: number | string;
	/** Text shown while the source is empty. */
	placeholder?: string;
}

/** Imperative capabilities of `CodeEditor`. */
export interface CodeEditorHandle {
	/** Focuses the editable content when the editor is not disabled. */
	focus: () => void;
	/** Returns the current CodeMirror view, or undefined before the editor mounts. */
	getView: () => EditorView | undefined;
}

/** Props of `CodeEditor`. Native div attributes are applied to its root element. */
export interface CodeEditorProps
	extends Omit<SourceTextProps, 'onChange'>, Omit<ComponentPropsWithoutRef<'div'>, 'onChange' | 'children'> {
	/** Receives source text after a user edit. Without it the editor stays controlled and read-only in practice. */
	onChange?: (value: string) => void;
	/** CodeMirror language extension supplied by the caller. Keep it stable across renders. */
	language?: Extension;
	/** Additional CodeMirror extensions for completion, diagnostics or other behavior. */
	extensions?: readonly Extension[];
	/** CodeMirror theme. Omit it to use Semi tokens. */
	theme?: 'light' | 'dark' | 'none';
	/** Focuses the editor after it mounts. */
	autoFocus?: boolean;
	/** Wraps long lines to the available width. Default false. */
	wrap?: boolean;
	/** Additional class name for the root element. */
	className?: string;
	/** Additional root styles, merged after the editor's sizing props. */
	style?: CSSProperties;
	/** Called by Mod-Enter. The application owns execution and error reporting. */
	onRun?: () => void;
	/** Called by Mod-S. The application owns persistence and error reporting. */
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
// Only the frame radius, border and background are public variables.
const tokenTheme = EditorView.theme({
	'&': {
		color: 'var(--semi-color-text-0)',
		borderRadius: 'var(--axc-code-editor-radius, var(--semi-border-radius-medium))',
	},
	'&.cm-focused': { borderColor: 'var(--semi-color-primary)' },
	'&.cm-focused .cm-content:focus-visible': {
		outline: '2px solid var(--semi-color-primary)',
		outlineOffset: '2px',
	},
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
	'.cm-activeLineGutter': {
		backgroundColor: 'var(--semi-color-fill-1)',
		color: 'var(--semi-color-text-0)',
	},
	'&.cm-focused .cm-selectionBackground, .cm-selectionBackground, .cm-content ::selection': {
		backgroundColor: 'var(--semi-color-primary-light-active)',
	},
	'.cm-placeholder': { color: 'var(--semi-color-text-2)' },
});
const editableFrame = EditorView.theme({
	'&': {
		backgroundColor: 'var(--axc-code-editor-background, var(--semi-color-bg-0))',
		border: '1px solid var(--axc-code-editor-border-color, var(--semi-color-border))',
	},
	'.cm-content': {
		padding: '8px 0',
	},
});
const readOnlyTheme = EditorView.theme({
	'&': { backgroundColor: 'var(--semi-color-fill-0)', border: 'none' },
	'.cm-scroller': { fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace' },
	'.cm-content': {
		padding: '12px 16px',
		caretColor: 'transparent',
	},
	'.cm-line': { padding: '0' },
	'.cm-cursor, .cm-dropCursor': { display: 'none' },
});

/** Syntax colors from Semi tokens, readable in light and dark mode; shared by every CodeMirror view in UIKit. */
export const semiHighlight = syntaxHighlighting(
	HighlightStyle.define([
		{
			tag: [tags.keyword, tags.operatorKeyword, tags.modifier],
			color: 'var(--semi-color-primary)',
		},
		{ tag: [tags.string, tags.regexp], color: 'var(--semi-color-success)' },
		{
			tag: [tags.number, tags.bool, tags.null, tags.atom],
			color: 'var(--semi-color-warning)',
		},
		{
			tag: [tags.comment, tags.meta],
			color: 'var(--semi-color-text-2)',
			fontStyle: 'italic',
		},
		{
			tag: [tags.typeName, tags.className, tags.propertyName],
			color: 'var(--semi-color-info)',
		},
		{ tag: [tags.heading, tags.strong], fontWeight: 'bold' },
		{ tag: tags.emphasis, fontStyle: 'italic' },
		{
			tag: [tags.link, tags.url],
			color: 'var(--semi-color-link)',
			textDecoration: 'underline',
		},
		{ tag: tags.invalid, color: 'var(--semi-color-danger)' },
	]),
);

/**
 * Edit controlled source text using CodeMirror 6. Language, completion and diagnostic extensions come from the
 * caller. Without an explicit theme, colors come from Semi tokens. Mod-Enter and Mod-S invoke the supplied
 * callbacks; exceptions propagate. The forwarded handle focuses the editor and exposes its current CodeMirror view.
 */
export const CodeEditor = forwardRef<CodeEditorHandle, CodeEditorProps>(function CodeEditor(
	{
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
		wrap,
		className,
		style,
		onRun,
		onSave,
		...htmlProps
	},
	ref,
) {
	// The React wrapper reconfigures the view whenever its callbacks change identity.
	const latest = useRef({ onChange, onRun, onSave });
	useLayoutEffect(() => {
		latest.current = { onChange, onRun, onSave };
	}, [onChange, onRun, onSave]);
	const editor = useRef<ReactCodeMirrorRef>(null);
	useImperativeHandle(
		ref,
		() => ({
			focus: () => {
				if (!disabled) editor.current?.view?.focus();
			},
			getView: () => editor.current?.view,
		}),
		[disabled],
	);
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
		if (wrap) result.push(EditorView.lineWrapping);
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
	}, [label, describedBy, invalid, readOnly, disabled, language, wrap, extensions, canRun, canSave, theme]);
	// react-codemirror reconfigures the whole view whenever basicSetup changes identity, so it must stay stable.
	const themed = theme === undefined;
	const basicSetup = useMemo(() => ({ ...(themed && tokenSetup), ...(readOnly && readOnlySetup) }), [themed, readOnly]);
	return (
		<ReactCodeMirror
			{...htmlProps}
			ref={editor}
			className={['axc-code-editor', className].filter(Boolean).join(' ')}
			style={style}
			value={value}
			onChange={onChange ? change : undefined}
			extensions={setup}
			theme={theme ?? 'none'}
			height={autoGrow ? undefined : dimension(height ?? '220px')}
			minHeight={dimension(minHeight)}
			maxHeight={dimension(maxHeight)}
			placeholder={placeholder}
			autoFocus={autoFocus}
			readOnly={readOnly || disabled}
			editable={!disabled}
			basicSetup={basicSetup}
			indentWithTab={false}
		/>
	);
});
