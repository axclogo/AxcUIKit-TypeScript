import { semiHighlight } from '@axclogo/uikit/code-editor';
import { useEffect, useRef } from 'react';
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

/** Props of {@link DiffViewer}. Pass `before` and `after` together, or `hunks`, or (with `binary`) neither. */
export interface DiffViewerProps {
	/** Text before the change. Requires `after`. */
	before?: string;
	/** Text after the change. Requires `before`. */
	after?: string;
	/** Hunks of a unified diff. Cannot be combined with `before` or `after`. */
	hunks?: readonly DiffHunk[];
	/** Marks a binary file: only a notice is shown, so no content may be given. */
	binary?: boolean;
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
	/** Accessible name of the diff. Default is the Chinese word for diff. */
	label?: string;
	/** Maximum height in pixels or CSS length; longer diffs scroll. */
	maxHeight?: number | string;
	/** Replaces the clipboard write of the copy button. */
	onCopy?: (text: string) => unknown;
	className?: string;
}

const views: readonly DiffView[] = ['unified', 'split'];

/** Chooses the compared texts and the text to copy; throws for invalid combinations of inputs. */
function resolveContent({ before, after, hunks, binary }: DiffViewerProps) {
	const hasText = before !== undefined || after !== undefined;
	if (binary) {
		if (hasText || hunks) throw new TypeError('DiffViewer: binary cannot be combined with before, after or hunks');
		return undefined;
	}
	if (hunks) {
		if (hasText) throw new TypeError('DiffViewer: pass either before and after, or hunks, not both');
		return { ...documentsFromHunks(hunks), copy: hunksToText(hunks), lines: false };
	}
	if (before === undefined || after === undefined)
		throw new TypeError('DiffViewer: pass both before and after, or hunks');
	return { before, after, copy: after, lines: true };
}

/** Terminates the last line, so appending lines never marks the former last line as changed. */
function terminated(value: string) {
	return value === '' || value.endsWith('\n') ? value : `${value}\n`;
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
 *
 * @throws {TypeError} When both text and hunks are given, when only one of `before` and `after` is given, when
 * nothing is given without `binary`, or when `binary` is combined with content.
 */
export function DiffViewer(props: DiffViewerProps) {
	const { binary, truncated, view = 'unified', onViewChange, stats, language, label = text.diff } = props;
	const content = resolveContent(props);
	const host = useRef<HTMLDivElement>(null);
	const before = content && terminated(content.before);
	const after = content && terminated(content.after);
	const lines = content?.lines;
	useEffect(() => {
		if (!host.current || before === undefined || after === undefined) return;
		const common: Extension[] = [
			EditorState.readOnly.of(true),
			EditorView.editable.of(false),
			EditorView.contentAttributes.of({ 'aria-label': label, 'aria-readonly': 'true', tabindex: '0' }),
			diffTheme,
			semiHighlight,
			...(lines ? [lineNumbers()] : []),
			...(language ? [language] : []),
		];
		if (view === 'split') {
			const merge = new MergeView({
				a: { doc: before, extensions: common },
				b: { doc: after, extensions: common },
				parent: host.current,
				gutter: true,
				highlightChanges: true,
			});
			return () => merge.destroy();
		}
		const editor = new EditorView({
			parent: host.current,
			state: EditorState.create({
				doc: after,
				extensions: [...common, unifiedMergeView({ original: before, mergeControls: false, gutter: true })],
			}),
		});
		return () => editor.destroy();
	}, [before, after, lines, language, view, label]);
	const copy = content?.copy;
	return (
		<div className={['axc-diff', props.className].filter(Boolean).join(' ')}>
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
					{copy !== undefined && <CopyButton text={copy} onCopy={props.onCopy} />}
				</div>
			</div>
			{content && <div ref={host} className="axc-diff-body" style={{ maxHeight: dimension(props.maxHeight) }} />}
		</div>
	);
}
