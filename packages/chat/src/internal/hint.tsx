import { useState, type ReactNode } from 'react';
import { Tooltip } from '@douyinfe/semi-ui';
/**
 * Tooltip around a control that keeps the control mounted whether or not there is something to say, which
 * Semi's own trigger cannot do because it reads its trigger once. The tooltip shows while the pointer or
 * keyboard focus is inside, or always when `open` is true (used for errors). Without `content` nothing shows.
 */
export function Hint(props: { content?: ReactNode; open?: boolean; children: ReactNode; className?: string }) {
	const { content, open, children, className } = props;
	const [hovered, setHovered] = useState(false);
	const [focused, setFocused] = useState(false);
	return (
		<Tooltip
			content={content}
			trigger="custom"
			motion={false}
			visible={Boolean(content) && (open ?? (hovered || focused))}
		>
			<span
				className={className}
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
