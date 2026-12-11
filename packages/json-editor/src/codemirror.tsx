/** @packageDocumentation JSON source editor adapter for the shared CodeMirror control. */
import { json } from '@codemirror/lang-json';
import { forwardRef } from 'react';
import { CodeEditor, type CodeEditorHandle, type CodeEditorProps } from '@axclogo/uikit/code-editor';

export type { CodeEditorHandle, CodeEditorProps, SourceTextProps } from '@axclogo/uikit/code-editor';

const language = json();

/** Props for the JSON source editor. Native attributes, styles and ref use the shared code editor contract. */
export type CodeMirrorSourceEditorProps = Omit<CodeEditorProps, 'language' | 'wrap'>;

/** Renders the shared code editor with the JSON language and wrapped lines. */
export const CodeMirrorSourceEditor = forwardRef<CodeEditorHandle, CodeMirrorSourceEditorProps>(
	function CodeMirrorSourceEditor(props, ref) {
		return <CodeEditor {...props} ref={ref} language={language} wrap />;
	},
);
