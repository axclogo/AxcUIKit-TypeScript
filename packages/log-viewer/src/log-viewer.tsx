import { useCallback, useMemo, type CSSProperties, type ReactNode } from 'react';
import { Button, Space, Switch, Tooltip } from '@douyinfe/semi-ui';
import { IconDownload } from '@douyinfe/semi-icons';
import { VirtualList } from '@axclogo/uikit/list';
import { CopyButton } from '@axclogo/uikit/feedback';
import { parseAnsi, splitLines, trimLines, type AnsiColor, type AnsiSpan } from './core/index.js';
import { text } from './core/locales/index.js';
/** Height in pixels of one log line. */
const LINE_HEIGHT = 20;
/** Default `maxHeight` in pixels of an `autoGrow` viewer. */
const DEFAULT_MAX_HEIGHT = 400;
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
/** Props of {@link LogViewer}. Pass `text` or `lines`, and `height` or `autoGrow`, not both. */
export interface LogViewerProps {
	/** Log text; split on line breaks. */
	text?: string;
	/** Log lines. */
	lines?: readonly string[];
	/** Keep the last line in view while new lines arrive. Scrolling up pauses; the follow button over the list resumes. */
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
	/** Fixed height. Without `height` and `autoGrow` the viewer fills its parent. */
	height?: number | string;
	/** Grow with the content up to `maxHeight`. */
	autoGrow?: boolean;
	/** Largest height in pixels of an `autoGrow` viewer. Default 400. */
	maxHeight?: number;
	/** Accessible name of the log. */
	label?: string;
	/** Content at the start of the header bar, such as a title or line count. */
	title?: ReactNode;
	className?: string;
}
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
 *
 * @throws {TypeError} If both `text` and `lines` are given, if both `height` and `autoGrow` are given, or if
 * `maxLines` is not a non-negative integer.
 */
export function LogViewer(props: LogViewerProps) {
	const { follow, wrap, onWrapChange, ansi = true, maxLines, downloadName, height, autoGrow, label } = props;
	if (props.text !== undefined && props.lines !== undefined) throw new TypeError('Pass text or lines, not both');
	if (height !== undefined && autoGrow) throw new TypeError('Pass height or autoGrow, not both');
	const { text: source, lines: given } = props;
	const all = useMemo(() => (given ? [...given] : splitLines(source ?? '')), [given, source]);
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
	const frame: CSSProperties = autoGrow
		? {
				height: Math.min(
					Math.max(lines.length, 1) * LINE_HEIGHT + (omitted ? LINE_HEIGHT : 0),
					props.maxHeight ?? DEFAULT_MAX_HEIGHT,
				),
			}
		: {};
	return (
		<div
			className={'axc-log-viewer' + (props.className ? ' ' + props.className : '')}
			style={{ height: autoGrow ? undefined : (height ?? '100%') }}
		>
			<div className="axc-log-viewer-toolbar">
				<div className="axc-log-viewer-title">{props.title}</div>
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
								icon={<IconDownload />}
								aria-label={text.download}
								onClick={download}
							/>
						</Tooltip>
					)}
				</Space>
			</div>
			<div className="axc-log-viewer-body" style={frame}>
				{omitted > 0 && <div className="axc-log-viewer-notice">{text.omitted(omitted)}</div>}
				{lines.length === 0 ? (
					<div className="axc-log-viewer-empty">{text.empty}</div>
				) : (
					<VirtualList
						className="axc-log-viewer-list"
						style={{ height: 'auto' }}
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
}
