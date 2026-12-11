import { semiHighlight } from '@axclogo/uikit/code-editor';
import { forwardRef, useEffect, useRef, type ComponentPropsWithoutRef, type CSSProperties } from 'react';
import { Radio, RadioGroup, Tag, Typography } from '@douyinfe/semi-ui';
import { CopyButton } from '@axclogo/uikit/feedback';
import { MergeView, unifiedMergeView } from '@codemirror/merge';
import { EditorState, type Extension } from '@codemirror/state';
import { EditorView, lineNumbers } from '@codemirror/view';
import type { DiffHunk, DiffStats } from './core/index.js';
import { text } from './core/locales/index.js';
import { documentsFromHunks, hunksToText } from './documents.js';
import { diffTheme } from './theme.js';

/** Layout of the viewer. */
export type DiffView = 'unified' | 'split';

/** Props of `DiffViewer`. Native div attributes are applied to its root element. */
/** What the viewer compares: two texts, parsed unified-diff hunks, or a binary file with only a notice. */
export type DiffViewerContent =
	| {
			/** Text before the change. */
			before: string;
			/** Text after the change. */
			after: string;
			hunks?: never;
			binary?: false;
	  }
	| {
			/** Hunks of a unified diff. */
			hunks: readonly DiffHunk[];
			before?: never;
			after?: never;
			binary?: false;
	  }
	| {
			/** Marks a binary file: only a notice is shown. */
			binary: true;
			before?: never;
			after?: never;
			hunks?: never;
	  };
/** Presentation props shared by every kind of diff content. */
export interface DiffViewerBaseProps extends Omit<ComponentPropsWithoutRef<'div'>, 'children' | 'onCopy'> {
	/** Shows the truncated-diff notice; the given content is still displayed. */
	truncated?: boolean;
	/** Layout. Default `unified`. */
	view?: DiffView;
	/** Shows a segmented switch between layouts and reports the choice. Without it the layout is fixed. */
	onViewChange?: (view: DiffView) => void;
	/** Added and removed line counts shown as +N and −N. Hidden when omitted. */
	stats?: DiffStats;
	/**
	 * CodeMirror language extension supplied by the caller. Keep it stable across renders. Token colors come from
	 * Semi tokens through the shared `semiHighlight` style.
	 */
	language?: Extension;
	/** Wrap long lines to the available width. Default false. */
	wrap?: boolean;
	/** Accessible name of the diff. Default is the Chinese word for diff. */
	label?: string;
	/** Maximum height in pixels or CSS length; longer diffs scroll. */
	maxHeight?: number | string;
	/** Replaces the clipboard write of the copy button. */
	onCopy?: (text: string) => unknown;
	/** Additional class name for the root element. */
	className?: string;
	/** Additional root styles. */
	style?: CSSProperties;
}

/** Props of {@link DiffViewer}: presentation props plus exactly one kind of content. */
export type DiffViewerProps = DiffViewerBaseProps & DiffViewerContent;
const views: readonly DiffView[] = ['unified', 'split'];

/** Chooses the compared texts and the text to copy. Binary content has neither. */
function resolveContent(content: DiffViewerContent) {
	if (content.binary) return undefined;
	if (content.hunks) return { ...documentsFromHunks(content.hunks), copy: hunksToText(content.hunks), lines: false };
	return { before: content.before, after: content.after, copy: content.after, lines: true };
}
function dimension(value: number | string | undefined) {
	return typeof value === 'number' ? `${value}px` : value;
}

/**
 * Read-only diff viewer built on CodeMirror merge views. The unified layout shows removed lines inline above the
 * added ones; the split layout puts before and after side by side with aligned lines.
 *
 * With `hunks` there is no full file: each hunk becomes a block starting with its `@@` header line, and removed and
 * added lines are placed on the before and after side. The split layout therefore shows each hunk's context and
 * line numbers are hidden. The copy button copies `after` for texts and the unified diff text for hunks.
 *
 * The header shows `stats`, the truncated and binary notices, the layout switch (when `onViewChange` is given) and
 * the copy button. Colors come from Semi tokens, so the host's `body[theme-mode]` switch applies without a rerender.
 * The forwarded ref identifies the root frame. `DiffViewerContent` makes texts, hunks and binary mutually exclusive.
 */
export const DiffViewer = forwardRef<HTMLDivElement, DiffViewerProps>(function DiffViewer(props, ref) {
	const {
		before,
		after,
		hunks,
		binary,
		truncated,
		view = 'unified',
		onViewChange,
		stats,
		language,
		wrap = false,
		label = text.diff,
		maxHeight,
		onCopy,
		className,
		style,
		...htmlProps
	} = props;
	const content = resolveContent(props);
	const host = useRef<HTMLDivElement>(null);
	const beforeText = content?.before;
	const afterText = content?.after;
	const lines = content?.lines;
	useEffect(() => {
		if (!host.current || beforeText === undefined || afterText === undefined) return;
		const common: Extension[] = [
			EditorState.readOnly.of(true),
			EditorView.editable.of(false),
			EditorView.contentAttributes.of({ 'aria-label': label, 'aria-readonly': 'true', tabindex: '0' }),
			diffTheme,
			semiHighlight,
			...(lines ? [lineNumbers()] : []),
			...(wrap ? [EditorView.lineWrapping] : []),
			...(language ? [language] : []),
		];
		if (view === 'split') {
			const merge = new MergeView({
				a: { doc: beforeText, extensions: common },
				b: { doc: afterText, extensions: common },
				parent: host.current,
				gutter: true,
				highlightChanges: true,
			});
			return () => merge.destroy();
		}
		const editor = new EditorView({
			parent: host.current,
			state: EditorState.create({
				doc: afterText,
				extensions: [...common, unifiedMergeView({ original: beforeText, mergeControls: false, gutter: true })],
			}),
		});
		return () => editor.destroy();
	}, [beforeText, afterText, lines, language, wrap, view, label]);
	const copy = content?.copy;
	return (
		<div {...htmlProps} ref={ref} className={['axc-diff', className].filter(Boolean).join(' ')} style={style}>
			<div className="axc-diff-header">
				<div className="axc-diff-notices">
					{stats && (
						<>
							<Tag color="green" size="small">{`+${stats.added}`}</Tag>
							<Tag color="red" size="small">{`−${stats.removed}`}</Tag>
						</>
					)}
					{truncated && (
						<Typography.Text type="warning" size="small">
							{text.truncated}
						</Typography.Text>
					)}
					{binary && (
						<Typography.Text type="tertiary" size="small">
							{text.binary}
						</Typography.Text>
					)}
				</div>
				<div className="axc-diff-actions">
					{onViewChange && (
						<RadioGroup
							type="button"
							buttonSize="small"
							aria-label={text.view}
							value={view}
							onChange={(event) => onViewChange(event.target.value as DiffView)}
						>
							{views.map((item) => (
								<Radio key={item} value={item}>
									{text[item]}
								</Radio>
							))}
						</RadioGroup>
					)}
					{copy !== undefined && <CopyButton text={copy} onCopy={onCopy} />}
				</div>
			</div>
			{content && <div ref={host} className="axc-diff-body" style={{ maxHeight: dimension(maxHeight) }} />}
		</div>
	);
});
