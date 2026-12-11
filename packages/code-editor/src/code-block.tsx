import { forwardRef, type ComponentPropsWithoutRef, type CSSProperties } from 'react';
import type { Extension } from '@uiw/react-codemirror';
import { Typography } from '@douyinfe/semi-ui';
import { CopyButton } from '@axclogo/uikit/feedback';
import { text } from './core/locales/index.js';
import { CodeEditor } from './editor.js';

/** Props of `CodeBlock`. Native div attributes are applied to its root element. */
export interface CodeBlockProps extends Omit<ComponentPropsWithoutRef<'div'>, 'children' | 'onCopy'> {
	/** Source text shown read-only. */
	code: string;
	/** Language label shown at the top left, for example `json`. */
	languageLabel?: string;
	/** CodeMirror language extension supplied by the caller. Keep it stable across renders. */
	language?: Extension;
	/** Accessible name of the code. Default is the Chinese word for code. */
	label?: string;
	/** Wraps long lines instead of scrolling horizontally. */
	wrap?: boolean;
	/** Maximum height in pixels or CSS length; longer code scrolls. */
	maxHeight?: number | string;
	/** Replaces the clipboard write of the copy button. */
	onCopy?: (code: string) => unknown;
	/** Additional class name for the root element. */
	className?: string;
	/** Additional root styles. */
	style?: CSSProperties;
}

/**
 * Read-only code block with an optional language label and a copy button. It renders `CodeEditor` read-only,
 * so the text stays selectable and highlighted by the supplied language extension. The forwarded ref identifies the
 * root frame.
 */
export const CodeBlock = forwardRef<HTMLDivElement, CodeBlockProps>(function CodeBlock(
	{ code, languageLabel, language, label = text.code, wrap, maxHeight, onCopy, className, style, ...htmlProps },
	ref,
) {
	return (
		<div {...htmlProps} ref={ref} className={['axc-code-block', className].filter(Boolean).join(' ')} style={style}>
			<div className="axc-code-block-header">
				<Typography.Text size="small" type="tertiary">
					{languageLabel}
				</Typography.Text>
				<CopyButton text={code} onCopy={onCopy} />
			</div>
			<CodeEditor value={code} label={label} language={language} readOnly wrap={wrap} autoGrow maxHeight={maxHeight} />
		</div>
	);
});
