import { useId, useState, type ReactNode } from 'react';
import { Tooltip } from '@douyinfe/semi-ui';
/** A label in the left column and its controls in the right; `labelId` names Semi controls that ignore aria-label. */
export function Field({
	label,
	required,
	tall,
	children,
}: {
	label: string;
	required?: boolean;
	tall?: boolean;
	children: (labelId: string) => ReactNode;
}) {
	const id = useId();
	return (
		<div className="axc-plugin-field" data-tall={tall ? '' : undefined}>
			<span id={id} className="axc-plugin-label">
				<b aria-hidden="true">{required ? '*' : ''}</b>
				{label}
			</span>
			<div className="axc-plugin-control">{children(id)}</div>
		</div>
	);
}
/**
 * Show a validation message in a tooltip without adding height; the wrapper stays mounted so focus survives.
 * `label` names a Semi Select inside, which ignores aria-label.
 */
export function Hint({ message, label, children }: { message?: string; label?: string; children: ReactNode }) {
	const [hovered, setHovered] = useState(false);
	const [focused, setFocused] = useState(false);
	return (
		<Tooltip content={message} trigger="custom" visible={!!message && (hovered || focused)}>
			<div
				className="axc-plugin-hint"
				role={label ? 'group' : undefined}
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
			</div>
		</Tooltip>
	);
}
