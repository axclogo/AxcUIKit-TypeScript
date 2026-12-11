import { useState, type ReactNode } from 'react';
import { Tooltip } from '@douyinfe/semi-ui';
/**
 * Shows an error message in a tooltip while the control is hovered or focused, instead of an extra row.
 * The tooltip element is always present, so the wrapped control keeps its focus when the message appears.
 */
export function Hint({ message, children }: { message?: string; children: ReactNode }) {
	const [hovered, setHovered] = useState(false);
	const [focused, setFocused] = useState(false);
	return (
		<Tooltip
			content={message}
			trigger="custom"
			visible={hovered || focused ? (message !== undefined ? true : undefined) : undefined}
		>
			<span
				className="axc-json-hint"
				tabIndex={-1}
				data-invalid={message ? '' : undefined}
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
