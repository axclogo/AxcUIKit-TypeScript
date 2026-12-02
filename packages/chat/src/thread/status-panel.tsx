import type { ReactNode } from 'react';
import { Collapse, Tag, Typography } from '@douyinfe/semi-ui';
import { IconAlertCircle, IconClock, IconLoading, IconStop, IconTick } from '@douyinfe/semi-icons';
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
 * Collapsible block with a header of title, status, optional extra header content and meta text (duration,
 * count). Used by reasoning, tool and tool group. Controlled through `open` and `onOpenChange`.
 */
export function StatusPanel(props: {
	title: ReactNode;
	status: ChatPartStatus;
	statusLabel?: string;
	meta?: string;
	/** Extra header content, for example the failed calls of a group. */
	surfaced?: ReactNode;
	open: boolean;
	onOpenChange: (open: boolean) => void;
	children: ReactNode;
	className?: string;
}) {
	return (
		<Collapse
			className={'axc-chat-panel' + (props.className ? ' ' + props.className : '')}
			activeKey={props.open ? ['body'] : []}
			onChange={(key) => props.onOpenChange(Array.isArray(key) && key.includes('body'))}
		>
			<Collapse.Panel
				itemKey="body"
				header={
					<span className="axc-chat-panel-header">
						<Typography.Text strong>{props.title}</Typography.Text>
						<StatusTag status={props.status} label={props.statusLabel} />
						{props.meta && (
							<Typography.Text type="tertiary" size="small">
								{props.meta}
							</Typography.Text>
						)}
						{props.surfaced}
					</span>
				}
			>
				<div className="axc-chat-panel-body">{props.children}</div>
			</Collapse.Panel>
		</Collapse>
	);
}
