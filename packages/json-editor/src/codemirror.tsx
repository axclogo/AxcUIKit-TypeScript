import { json } from '@codemirror/lang-json';
import { CodeEditor, type SourceTextProps } from '@axclogo/uikit/code-editor';

const language = json();

export interface CodeMirrorSourceEditorProps extends SourceTextProps {
	theme?: 'light' | 'dark' | 'none';
}

/** Render the shared code editor with the JSON language and wrapped lines. */
export function CodeMirrorSourceEditor(props: CodeMirrorSourceEditorProps) {
	return <CodeEditor {...props} language={language} wordWrap />;
}
