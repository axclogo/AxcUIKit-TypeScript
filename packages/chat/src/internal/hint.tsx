import { useState, type ReactNode } from 'react';
import { Tooltip } from '@douyinfe/semi-ui';
/**
 * Tooltip around a control that keeps the control mounted whether or not there is something to say, which
 * Semi's own trigger cannot do because it reads its trigger once. The tooltip shows while the pointer or
 * keyboard focus is inside, or always when `open` is true (used for errors). Without `content` nothing shows.
 */
export function Hint(props: { content?: ReactNode; open?: boolean; children: ReactNode; className?: string }) {
	const { content, open, children, className } = props;
	const [inside, setInside] = useState(false);
	return (
		<Tooltip content={content} trigger="custom" visible={Boolean(content) && (open ?? inside)}>
			<span
				className={className}
				onMouseEnter={() => setInside(true)}
				onMouseLeave={() => setInside(false)}
				onFocus={() => setInside(true)}
				onBlur={() => setInside(false)}
			>
				{children}
			</span>
		</Tooltip>
	);
}
