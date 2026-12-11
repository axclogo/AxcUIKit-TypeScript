import { useId, useState, type ReactNode } from 'react';
import { Tooltip } from '@douyinfe/semi-ui';
import { formatIssue, ui } from '../core/locales/index.js';
import type { ConditionIssue, IssuePath } from '../core/issues.js';
export const startsWith = (path: IssuePath, prefix: IssuePath) =>
	path.length >= prefix.length && prefix.every((key, index) => path[index] === key);
/** Issues at `path` or one level below it (e.g. a group's own `rules`), excluding deeper nodes. */
export const ownIssues = (issues: ConditionIssue[], path: IssuePath) =>
	issues.filter((issue) => startsWith(issue.path, path) && issue.path.length <= path.length + 1);
export const messages = (issues: readonly ConditionIssue[]) =>
	issues.map((issue) => formatIssue(issue)).join(ui.listSeparator);
/**
 * Wraps one control as a cell. `children` receives the id of a hidden element holding `label`; the control
 * names itself with it through `aria-labelledby`, which Semi Select supports where it ignores `aria-label`.
 * Issues turn the control red (the caller sets `validateStatus`) and show their messages in a tooltip on
 * hover or focus, so no extra line appears. The tooltip element is always present, so the control keeps its
 * focus when an issue appears.
 */
export function Hint({
	label,
	issues,
	children,
}: {
	label: string;
	issues: ConditionIssue[];
	children: (labelId: string) => ReactNode;
}) {
	const content = messages(issues);
	const labelId = useId();
	const [hovered, setHovered] = useState(false);
	const [focused, setFocused] = useState(false);
	return (
		<Tooltip content={content} trigger="custom" visible={!!content && (hovered || focused)}>
			<span
				className="axc-cell"
				tabIndex={-1}
				onMouseEnter={() => setHovered(true)}
				onMouseLeave={() => setHovered(false)}
				onFocus={() => setFocused(true)}
				onBlur={(event) => {
					if (!event.currentTarget.contains(event.relatedTarget)) setFocused(false);
				}}
			>
				<span id={labelId} hidden>
					{label}
				</span>
				{children(labelId)}
			</span>
		</Tooltip>
	);
}
/** `validateStatus` for a control whose issues are non-empty. */
export const status = (issues: ConditionIssue[]) => (issues.length ? ('error' as const) : ('default' as const));
/**
 * Names a Semi Select after the hidden label of its `Hint`: the trigger, and the search input that a
 * filterable select renders, which Semi does not label itself.
 */
export const selectLabel = (labelId: string) => ({
	'aria-labelledby': labelId,
	inputProps: { 'aria-labelledby': labelId },
});
