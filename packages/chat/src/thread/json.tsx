import { Typography } from '@douyinfe/semi-ui';
import { CodeBlock, type CodeBlockProps } from '@axclogo/uikit/code-editor';
/** CodeMirror language extension for JSON, supplied by the host. */
export type JsonLanguage = CodeBlockProps['language'];
/** Serializes `value` as indented JSON, or reports the real error of `JSON.stringify` (circular data, BigInt). */
function toJson(value: unknown): { text: string } | { error: string } {
	try {
		return { text: JSON.stringify(value, null, 2) ?? String(value) };
	} catch (error) {
		return { error: (error as Error).message };
	}
}
/** Read-only JSON block, or the serialization error in red when the value cannot be stringified. */
export function JsonBlock(props: { value: unknown; label: string; language?: JsonLanguage }) {
	const json = toJson(props.value);
	if ('error' in json) return <Typography.Text type="danger">{json.error}</Typography.Text>;
	return (
		<CodeBlock code={json.text} label={props.label} languageLabel="json" language={props.language} maxHeight={320} />
	);
}
