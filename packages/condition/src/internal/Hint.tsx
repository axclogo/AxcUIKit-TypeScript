import { useState, type ReactNode } from 'react';
import { Tooltip } from '@douyinfe/semi-ui';
import { formatIssue, ui } from '../core/locales/index.js';
import type { AxcIssue, AxcPath } from '../core/issues.js';
export const startsWith = (path: AxcPath, prefix: AxcPath) =>
	path.length >= prefix.length && prefix.every((key, index) => path[index] === key);
/** Issues at `path` or one level below it (e.g. a group's own `rules`), excluding deeper nodes. */
export const ownIssues = (issues: AxcIssue[], path: AxcPath) =>
	issues.filter((issue) => startsWith(issue.path, path) && issue.path.length <= path.length + 1);
export const messages = (issues: AxcIssue[]) => issues.map((issue) => formatIssue(issue)).join(ui.listSeparator);
/**
 * Wraps one control as a labelled cell. Issues turn the control red (the caller sets `validateStatus`)
 * and show their messages in a tooltip on hover or focus, so no extra line appears.
 * The tooltip element is always present, so the control keeps its focus when an issue appears.
 */
export function Hint({ label, issues, children }: { label: string; issues: AxcIssue[]; children: ReactNode }) {
	const content = messages(issues);
	const [hovered, setHovered] = useState(false);
	const [focused, setFocused] = useState(false);
	return (
		<Tooltip content={content} trigger="custom" visible={!!content && (hovered || focused)}>
			<span
				className="axc-cell"
				role="group"
				aria-label={label}
				tabIndex={-1}
				onMouseEnter={() => setHovered(true)}
				onMouseLeave={() => setHovered(false)}
				onFocus={() => setFocused(true)}
				onBlur={(event) => {
					if (!event.currentTarget.contains(event.relatedTarget)) setFocused(false);
				}}
			>
				{children}
			</span>
		</Tooltip>
	);
}
/** `validateStatus` for a control whose issues are non-empty. */
export const status = (issues: AxcIssue[]) => (issues.length ? ('error' as const) : ('default' as const));
