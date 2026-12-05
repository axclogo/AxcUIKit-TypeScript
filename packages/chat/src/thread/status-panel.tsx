import { useState, type KeyboardEvent, type ReactNode } from 'react';
import { Tag, Tooltip, Typography } from '@douyinfe/semi-ui';
import { IconAlertCircle, IconChevronDown, IconClock, IconLoading, IconStop, IconTick } from '@douyinfe/semi-icons';
import type { ChatPartStatus } from '../core/index.js';
import { threadText } from '../core/locales/thread.js';
const tags = {
	pending: { color: 'grey', icon: <IconClock /> },
	running: { color: 'blue', icon: <IconLoading spin /> },
	done: { color: 'green', icon: <IconTick /> },
	error: { color: 'red', icon: <IconAlertCircle /> },
	aborted: { color: 'grey', icon: <IconStop /> },
} as const;
/** Status of a part as a Semi Tag with an icon. `label` replaces the default wording. */
export function StatusTag(props: { status: ChatPartStatus; label?: string }) {
	const tag = tags[props.status];
	return (
		<Tag size="small" color={tag.color} type="light" prefixIcon={tag.icon}>
			{props.label ?? threadText.status[props.status]}
		</Tag>
	);
}
/**
 * Collapsible row with an icon, title, status tag (omitted once done), meta text (duration), extra header
 * content and a chevron. `variant="step"` is the compact form used for the calls inside a tool group. Used by
 * reasoning, tool and tool group. Controlled through `open` and `onOpenChange`.
 */
export function StatusPanel(props: {
	title: ReactNode;
	/** Original tool name when the displayed title differs. */
	titleHint?: string;
	status: ChatPartStatus;
	statusLabel?: string;
	meta?: string;
	/** Extra header content, for example the failed calls of a group. */
	surfaced?: ReactNode;
	icon: ReactNode;
	variant?: 'card' | 'step';
	/** Set on the calls inside a tool group, which have no block of their own. */
	partId?: string;
	open: boolean;
	onOpenChange: (open: boolean) => void;
	children: ReactNode;
}) {
	const { open, onOpenChange } = props;
	const [hovered, setHovered] = useState(false);
	const [focused, setFocused] = useState(false);
	const variant = props.variant ?? 'card';
	const toggle = () => onOpenChange(!open);
	const onKeyDown = (event: KeyboardEvent) => {
		if (event.key !== 'Enter' && event.key !== ' ') return;
		event.preventDefault();
		toggle();
	};
	return (
		<div
			className={[
				'axc-chat-part',
				'axc-chat-panel',
				'axc-chat-part-' + variant,
				props.status === 'error' ? 'axc-chat-part-danger' : '',
				'axc-chat-step-' + props.status,
			]
				.filter(Boolean)
				.join(' ')}
			data-part-id={props.partId}
		>
			<Tooltip content={props.titleHint} trigger="custom" visible={!!props.titleHint && (hovered || focused)}>
				<div
					onMouseEnter={() => setHovered(true)}
					onMouseLeave={() => setHovered(false)}
					onFocus={() => setFocused(true)}
					onBlur={() => setFocused(false)}
					className="axc-chat-part-head"
					role="button"
					tabIndex={0}
					aria-expanded={open}
					onClick={toggle}
					onKeyDown={onKeyDown}
				>
					{variant === 'card' && <span className="axc-chat-part-icon">{props.icon}</span>}
					<Typography.Text type="secondary" ellipsis={{ showTooltip: false }} className="axc-chat-part-title">
						{props.title}
					</Typography.Text>
					{/* A finished part needs no badge; only states that need attention are tagged. */}
					{props.status !== 'done' && <StatusTag status={props.status} label={props.statusLabel} />}
					{props.meta && (
						<Typography.Text type="tertiary" size="small">
							{props.meta}
						</Typography.Text>
					)}
					{props.surfaced}
					<IconChevronDown className={'axc-chat-part-chevron' + (open ? ' is-open' : '')} />
				</div>
			</Tooltip>
			{open && <div className="axc-chat-part-body">{props.children}</div>}
		</div>
	);
}
