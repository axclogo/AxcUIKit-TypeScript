import { useId, useState, type ReactNode } from 'react';
import { Button, Tag, Tooltip, Typography } from '@douyinfe/semi-ui';
import { IconAlertCircle, IconChevronDown, IconClock, IconLoading, IconStop, IconTick } from '@douyinfe/semi-icons';
import type { ChatPartStatus } from '../core/index.js';
import { threadText } from '../core/locales/thread.js';

const tags = {
	pending: { color: 'grey', icon: <IconClock aria-hidden /> },
	running: { color: 'blue', icon: <IconLoading spin aria-hidden /> },
	done: { color: 'green', icon: <IconTick aria-hidden /> },
	failed: { color: 'red', icon: <IconAlertCircle aria-hidden /> },
	aborted: { color: 'grey', icon: <IconStop aria-hidden /> },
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
 * Collapsible row with an icon, title, status tag (omitted once done), meta text (duration), extra
 * header content and a chevron. `variant="step"` is the compact form used for the calls inside a tool group.
 * Controlled through `open` and `onOpenChange`.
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
	const bodyId = useId();
	const variant = props.variant ?? 'card';
	const toggle = () => onOpenChange(!open);
	return (
		<div
			className={[
				'axc-chat-part',
				'axc-chat-panel',
				'axc-chat-part-' + variant,
				props.status === 'failed' ? 'axc-chat-part-danger' : '',
				'axc-chat-step-' + props.status,
			]
				.filter(Boolean)
				.join(' ')}
			data-part-id={props.partId}
		>
			<Tooltip
				content={props.titleHint}
				trigger="custom"
				motion={false}
				visible={Boolean(props.titleHint) && (hovered || focused)}
			>
				<Button
					block
					size="small"
					theme="borderless"
					type="tertiary"
					className="axc-chat-part-head"
					aria-expanded={open}
					aria-controls={bodyId}
					onMouseEnter={() => setHovered(true)}
					onMouseLeave={() => setHovered(false)}
					onFocus={() => setFocused(true)}
					onBlur={() => setFocused(false)}
					onClick={toggle}
				>
					<span className="axc-chat-part-head-content">
						{variant === 'card' && <span className="axc-chat-part-icon">{props.icon}</span>}
						<Typography.Text type="secondary" className="axc-chat-part-title">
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
						<IconChevronDown className={'axc-chat-part-chevron' + (open ? ' is-open' : '')} aria-hidden />
					</span>
				</Button>
			</Tooltip>
			{open && (
				<div id={bodyId} className="axc-chat-part-body">
					{props.children}
				</div>
			)}
		</div>
	);
}
