import type { Extension } from '@uiw/react-codemirror';
import { Typography } from '@douyinfe/semi-ui';
import { CopyButton } from '@axclogo/uikit/feedback';
import { text } from './core/locales/index.js';
import { CodeEditor } from './editor.js';
/** Props of {@link CodeBlock}. */
export interface CodeBlockProps {
	/** Source text shown read-only. */
	code: string;
	/** Language label shown at the top left, for example `json`. */
	languageLabel?: string;
	/** CodeMirror language extension supplied by the caller. Keep it stable across renders. */
	language?: Extension;
	/** Accessible name of the code. Default is the Chinese word for code. */
	label?: string;
	/** Wraps long lines instead of scrolling horizontally. */
	wordWrap?: boolean;
	/** Maximum height in pixels or CSS length; longer code scrolls. */
	maxHeight?: number | string;
	/** Replaces the clipboard write of the copy button. */
	onCopy?: (code: string) => unknown;
	className?: string;
}
/**
 * Read-only code block with an optional language label and a copy button. It renders {@link CodeEditor}
 * read-only, so the text stays selectable and highlighted by the supplied language extension.
 */
export function CodeBlock({
	code,
	languageLabel,
	language,
	label = text.code,
	wordWrap,
	maxHeight,
	onCopy,
	className,
}: CodeBlockProps) {
	return (
		<div
			className={className}
			style={{
				overflow: 'hidden',
				border: '1px solid var(--semi-color-border)',
				borderRadius: 'var(--semi-border-radius-large)',
				background: 'var(--semi-color-bg-1)',
			}}
		>
			<div
				style={{
					display: 'flex',
					alignItems: 'center',
					justifyContent: 'space-between',
					gap: 8,
					minHeight: 24,
					padding: '8px 12px',
					background: 'var(--semi-color-fill-0)',
					borderBottom: '1px solid var(--semi-color-border)',
				}}
			>
				<Typography.Text size="small" type="tertiary">
					{languageLabel}
				</Typography.Text>
				<CopyButton text={code} onCopy={onCopy} />
			</div>
			<CodeEditor
				value={code}
				label={label}
				language={language}
				readOnly
				wordWrap={wordWrap}
				autoGrow
				maxHeight={maxHeight}
			/>
		</div>
	);
}
