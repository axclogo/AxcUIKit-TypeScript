import {
	forwardRef,
	useCallback,
	useMemo,
	type ComponentPropsWithoutRef,
	type CSSProperties,
	type ReactNode,
} from 'react';
import { Button, Space, Switch, Tooltip } from '@douyinfe/semi-ui';
import { IconDownload } from '@douyinfe/semi-icons';
import { VirtualList } from '@axclogo/uikit/list';
import { CopyButton } from '@axclogo/uikit/feedback';
import { parseAnsi, splitLines, trimLines, type AnsiColor, type AnsiSpan } from './core/index.js';
import { text } from './core/locales/index.js';

/** Height in pixels of one unwrapped log line; the stylesheet uses the same fixed line height for virtualization. */
const LINE_HEIGHT = 20;
/** ANSI foreground and background colors from the Semi palette, readable in light and dark mode. */
const palette: Record<AnsiColor, [string, string]> = {
	black: ['var(--semi-color-text-2)', 'rgba(var(--semi-grey-5), 0.3)'],
	red: ['rgba(var(--semi-red-6), 1)', 'rgba(var(--semi-red-5), 0.3)'],
	green: ['rgba(var(--semi-green-6), 1)', 'rgba(var(--semi-green-5), 0.3)'],
	yellow: ['rgba(var(--semi-yellow-6), 1)', 'rgba(var(--semi-yellow-5), 0.3)'],
	blue: ['rgba(var(--semi-blue-6), 1)', 'rgba(var(--semi-blue-5), 0.3)'],
	magenta: ['rgba(var(--semi-violet-6), 1)', 'rgba(var(--semi-violet-5), 0.3)'],
	cyan: ['rgba(var(--semi-cyan-6), 1)', 'rgba(var(--semi-cyan-5), 0.3)'],
	white: ['var(--semi-color-text-1)', 'rgba(var(--semi-grey-3), 0.5)'],
	brightBlack: ['var(--semi-color-text-3)', 'rgba(var(--semi-grey-4), 0.4)'],
	brightRed: ['rgba(var(--semi-red-4), 1)', 'rgba(var(--semi-red-3), 0.4)'],
	brightGreen: ['rgba(var(--semi-green-4), 1)', 'rgba(var(--semi-green-3), 0.4)'],
	brightYellow: ['rgba(var(--semi-yellow-4), 1)', 'rgba(var(--semi-yellow-3), 0.4)'],
	brightBlue: ['rgba(var(--semi-blue-4), 1)', 'rgba(var(--semi-blue-3), 0.4)'],
	brightMagenta: ['rgba(var(--semi-violet-4), 1)', 'rgba(var(--semi-violet-3), 0.4)'],
	brightCyan: ['rgba(var(--semi-cyan-4), 1)', 'rgba(var(--semi-cyan-3), 0.4)'],
	brightWhite: ['var(--semi-color-text-0)', 'rgba(var(--semi-grey-2), 0.6)'],
};

/** The log source: one text split on line breaks, or lines. Omit both for an empty log. */
export type LogViewerSource =
	| {
			/** Log text; split on line breaks. */
			text?: string;
			lines?: never;
	  }
	| {
			/** Log lines. */
			lines: readonly string[];
			text?: never;
	  };
/** The viewer height: fixed, grown with the content, or filling the parent when neither is given. */
export type LogViewerSizing =
	| {
			/** Fixed height. Without `height` and `autoGrow` the viewer fills its parent. */
			height?: number | string;
			autoGrow?: false;
	  }
	| {
			/** Grow with the content up to `maxHeight`. */
			autoGrow: true;
			height?: never;
	  };
/** Presentation props of `LogViewer`. Native div attributes are applied to its root element. */
export interface LogViewerBaseProps extends Omit<ComponentPropsWithoutRef<'div'>, 'children' | 'title'> {
	/** Keep the last line in view while new lines arrive. Scrolling up pauses; the follow button resumes. */
	follow?: boolean;
	/** Wrap long lines. Without it each line is one row and long lines scroll horizontally. */
	wrap?: boolean;
	/** Called with the new value when the wrap switch is toggled. The switch is shown only when given. */
	onWrapChange?: (wrap: boolean) => void;
	/** Render ANSI color sequences. Default true. When false, lines show as given. */
	ansi?: boolean;
	/** Keep only the last N lines and show a notice with the number omitted. */
	maxLines?: number;
	/** File name of the download button. The button is shown only when given. */
	downloadName?: string;
	/** Largest height in pixels or a CSS length of an `autoGrow` viewer. Default 400px. */
	maxHeight?: number | string;
	/** Accessible name of the log. */
	label?: string;
	/** Content at the start of the header bar, such as a title or line count. */
	title?: ReactNode;
	/** Additional class name for the root element. */
	className?: string;
	/** Additional root styles, merged after the `height` prop. */
	style?: CSSProperties;
}
/** Props of `LogViewer`: presentation props, one log source and one sizing mode. */
export type LogViewerProps = LogViewerBaseProps & LogViewerSource & LogViewerSizing;

/** Pairs each span with its character offset in the line, a stable key within one line. */
function offsets(spans: AnsiSpan[]) {
	let at = 0;
	return spans.map((span) => {
		const entry = { span, at };
		at += span.text.length;
		return entry;
	});
}

/**
 * Read-only, virtualized log viewer with line numbers, ANSI colors, follow mode, wrapping, copy and download.
 * Copy and download use the visible text without ANSI escape sequences (raw lines when `ansi` is false).
 * The forwarded ref identifies the root frame.
 *
 * @throws {TypeError} If both `text` and `lines` are given, if both `height` and `autoGrow` are given, or if
 * `maxLines` is not a non-negative integer.
 */
export const LogViewer = forwardRef<HTMLDivElement, LogViewerProps>(function LogViewer(props, ref) {
	const {
		text: sourceText,
		lines: givenLines,
		follow,
		wrap,
		onWrapChange,
		ansi = true,
		maxLines,
		maxHeight,
		downloadName,
		height,
		autoGrow,
		label,
		title,
		className,
		style,
		...htmlProps
	} = props;
	const all = useMemo(() => (givenLines ? [...givenLines] : splitLines(sourceText ?? '')), [givenLines, sourceText]);
	const { lines, omitted } = useMemo(
		() => (maxLines === undefined ? { lines: all, omitted: 0 } : trimLines(all, maxLines)),
		[all, maxLines],
	);
	// Copy and download serialize the retained log only when invoked, not on every streamed update.
	const plainText = useCallback(
		() =>
			ansi
				? lines.map((line) => parseAnsi(line).reduce((out, span) => out + span.text, '')).join('\n')
				: lines.join('\n'),
		[lines, ansi],
	);
	const lineKey = useCallback((_: string, index: number) => omitted + index, [omitted]);
	const digits = String(omitted + lines.length).length;
	function download() {
		const url = URL.createObjectURL(new Blob([plainText()], { type: 'text/plain;charset=utf-8' }));
		const link = document.createElement('a');
		link.href = url;
		link.download = downloadName!;
		link.click();
		URL.revokeObjectURL(url);
	}
	const frame: CSSProperties | undefined = autoGrow
		? {
				height: Math.max(lines.length, 1) * LINE_HEIGHT + (omitted ? LINE_HEIGHT : 0),
				maxHeight,
			}
		: undefined;
	return (
		<div
			{...htmlProps}
			ref={ref}
			className={['axc-log-viewer', className].filter(Boolean).join(' ')}
			data-auto-grow={autoGrow ? '' : undefined}
			style={{ ...(height !== undefined && !autoGrow ? { height } : {}), ...style }}
		>
			<div className="axc-log-viewer-toolbar">
				<div className="axc-log-viewer-title">{title}</div>
				<Space spacing={8} className="axc-log-viewer-actions">
					{onWrapChange && (
						<Space spacing={4}>
							<Switch size="small" checked={!!wrap} onChange={onWrapChange} aria-label={text.wrap} />
							<span className="axc-log-viewer-switch-label">{text.wrap}</span>
						</Space>
					)}
					<CopyButton text="" onCopy={() => navigator.clipboard.writeText(plainText())} />
					{downloadName !== undefined && (
						<Tooltip content={text.download}>
							<Button
								size="small"
								theme="borderless"
								type="tertiary"
								icon={<IconDownload aria-hidden />}
								aria-label={text.download}
								onClick={download}
							/>
						</Tooltip>
					)}
				</Space>
			</div>
			<div className="axc-log-viewer-body" data-auto-grow={autoGrow ? '' : undefined} style={frame}>
				{omitted > 0 && <div className="axc-log-viewer-notice">{text.omitted(omitted)}</div>}
				{lines.length === 0 ? (
					<div className="axc-log-viewer-empty">{text.empty}</div>
				) : (
					<VirtualList
						className="axc-log-viewer-list"
						items={lines}
						// Absolute line numbers stay stable when maxLines drops lines from the top.
						getKey={lineKey}
						estimateSize={LINE_HEIGHT}
						overscan={20}
						follow={follow}
						role="log"
						aria-label={label}
						renderItem={(line, index) => (
							<div className="axc-log-viewer-line" data-wrap={wrap ? '' : undefined}>
								<span className="axc-log-viewer-number" style={{ minWidth: digits + 'ch' }}>
									{omitted + index + 1}
								</span>
								<span className="axc-log-viewer-text">
									{ansi
										? offsets(parseAnsi(line)).map(({ span, at }) => (
												<span
													key={at}
													style={{
														color: span.fg && palette[span.fg][0],
														backgroundColor: span.bg && palette[span.bg][1],
														fontWeight: span.bold && 600,
													}}
												>
													{span.text}
												</span>
											))
										: line}
								</span>
							</div>
						)}
					/>
				)}
			</div>
		</div>
	);
});
