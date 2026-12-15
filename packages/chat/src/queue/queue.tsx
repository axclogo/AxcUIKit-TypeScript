import { forwardRef, useState, type HTMLAttributes, type ReactNode } from 'react';
import { Button, Input, List, Popconfirm, Popover, Space, Tag, Typography } from '@douyinfe/semi-ui';
import {
	IconArrowDown,
	IconArrowUp,
	IconChevronDown,
	IconChevronUp,
	IconClock,
	IconClose,
	IconDelete,
	IconEdit,
	IconPaperclip,
	IconRefresh,
	IconTick,
} from '@douyinfe/semi-icons';
import { SortableList } from '@axclogo/uikit/list';
import { notify, useAsyncAction, useImeSafeEnter } from '@axclogo/uikit/feedback';
import type { ChatQueueActionName, ChatQueueItem, ChatQueueStatus } from '../core/index.js';
import { queueText } from '../core/locales/composer.js';
import { Hint } from '../internal/hint.js';
/** Callbacks of {@link ChatQueue}. A control shows only when its callback is given. A rejection shows as an error toast. */
export interface ChatQueueActions {
	/** Adds a separate recall button for pending items. The host confirms draft replacement, cancels the queue item and fills the composer; this callback never edits or removes an item by itself. */
	recall?: (item: ChatQueueItem) => unknown;
	/** Adds drag handles and the move up, move down and set-next buttons. Receives the ids of one group in their new order. */
	reorder?: (ids: string[]) => unknown;
	/** Adds an edit button. Receives the new text. A rejection keeps the edit field open. */
	edit?: (id: string, text: string) => unknown;
	/** Adds a delete button with a confirmation. */
	remove?: (id: string) => unknown;
	/** Adds a retry button to failed items. */
	retry?: (id: string) => unknown;
	/** Adds a button to turn a queued item into an insert. Disabled for items with attachments. */
	steer?: (id: string) => unknown;
}
/** Props of {@link ChatQueue}. Native div attributes and `ref` apply to the root element. */
export interface ChatQueueProps extends Omit<HTMLAttributes<HTMLDivElement>, 'children'> {
	/** Queued and insert items. Renders nothing when empty. */
	items: readonly ChatQueueItem[];
	/** Row callbacks. Pass `{}` for a read-only queue; each omitted callback hides its control. */
	actions: ChatQueueActions;
}
async function run(task: () => unknown): Promise<boolean> {
	try {
		await task();
		return true;
	} catch (error) {
		notify.error(error);
		return false;
	}
}
const builtInStatuses = new Set<ChatQueueStatus>(['pending', 'accepted', 'running', 'failed']);
/**
 * Whether an item offers an action. A declared capability wins over the built-in status defaults, but never over a
 * missing callback, the queue-mode steer limit or the running lock.
 */
function canAct(item: ChatQueueItem, action: ChatQueueActionName): boolean {
	if (item.status === 'running') return false;
	const steerAllowed = item.mode === 'queue';
	const declared = item.capabilities?.[action];
	if (declared !== undefined) return declared && (action !== 'steer' || steerAllowed);
	if (!builtInStatuses.has(item.status)) return false;
	if (action === 'retry') return item.status === 'failed';
	if (action === 'recall') return item.status === 'pending';
	if (action === 'steer') return steerAllowed;
	return true;
}
function statusText(item: ChatQueueItem): string {
	return item.statusLabel ?? queueText.status[item.status];
}
function Editor(props: { item: ChatQueueItem; onSave: (text: string) => Promise<boolean>; onCancel: () => void }) {
	const { item, onSave, onCancel } = props;
	const [value, setValue] = useState(item.text);
	const [busy, setBusy] = useState(false);
	const valid = value.trim() !== '' || Boolean(item.attachments?.length);
	async function save() {
		if (value === item.text) return onCancel();
		setBusy(true);
		const ok = await onSave(value);
		if (ok) onCancel();
		else setBusy(false);
	}
	const ime = useImeSafeEnter<HTMLInputElement>(() => {
		if (valid && !busy) void save();
	});
	return (
		<Space spacing={4} className="axc-chat-queue-edit">
			<Input
				size="small"
				autoFocus
				value={value}
				aria-label={queueText.edit}
				disabled={busy}
				onChange={setValue}
				{...ime}
				onKeyDown={(event) => {
					if (event.key === 'Escape') onCancel();
					else ime.onKeyDown(event);
				}}
			/>
			<Hint content={queueText.save}>
				<Button
					size="small"
					theme="borderless"
					icon={<IconTick aria-hidden />}
					aria-label={queueText.save}
					disabled={!valid || busy}
					onClick={() => void save()}
				/>
			</Hint>
			<Hint content={queueText.cancel}>
				<Button
					size="small"
					theme="borderless"
					type="tertiary"
					icon={<IconClose aria-hidden />}
					aria-label={queueText.cancel}
					disabled={busy}
					onClick={onCancel}
				/>
			</Hint>
		</Space>
	);
}
function IconAction(props: { label: string; icon: ReactNode; onClick: () => void; disabled?: boolean }) {
	return (
		<Hint content={props.label}>
			<Button
				size="small"
				theme="borderless"
				type="tertiary"
				icon={props.icon}
				aria-label={props.label}
				disabled={props.disabled}
				onClick={props.onClick}
			/>
		</Hint>
	);
}
function RecallAction(props: { item: ChatQueueItem; recall: (item: ChatQueueItem) => unknown }) {
	const { busy, run } = useAsyncAction();
	return (
		<Button size="small" theme="borderless" loading={busy} onClick={() => void run(() => props.recall(props.item))}>
			{queueText.recall}
		</Button>
	);
}
/**
 * Pending messages of a conversation in two labelled groups, queued and insert. With `actions.reorder`
 * each group is a sortable list (drag handle or ArrowUp/ArrowDown on it, plus move up, move down and
 * set-next buttons). Items can be edited inline (Enter saves unless an input method is composing, Escape
 * cancels), removed after confirmation, retried when failed (the error shows in a tooltip) and steered
 * into an insert. Steering is disabled with an explanation for items that have attachments. Hosts may supply a
 * `statusLabel` and per-item `capabilities`; undeclared capabilities keep the built-in defaults, terminal
 * statuses expose no actions until declared, and running items never expose item actions.
 */
export const ChatQueue = forwardRef<HTMLDivElement, ChatQueueProps>(function ChatQueue(
	{ items, actions, className, style, tabIndex, ...htmlProps },
	ref,
) {
	const [editing, setEditing] = useState<string>();
	const [open, setOpen] = useState(false);
	const groups = [
		{ mode: 'queue', label: queueText.queueGroup },
		{ mode: 'insert', label: queueText.insertGroup },
	] as const;
	function row(item: ChatQueueItem, group: readonly ChatQueueItem[]) {
		const index = group.findIndex((candidate) => candidate.id === item.id);
		const move = (to: number) => {
			if (!canAct(item, 'reorder')) return;
			const ids = group.map((candidate) => candidate.id);
			ids.splice(to, 0, ...ids.splice(index, 1));
			void run(() => actions.reorder?.(ids));
		};
		const count = item.attachments?.length ?? 0;
		return (
			<div
				className="axc-chat-queue-row"
				data-status={item.status}
				data-running={item.status === 'running' || undefined}
			>
				{editing === item.id && actions.edit && canAct(item, 'edit') ? (
					<Editor
						item={item}
						onSave={(value) => run(() => actions.edit?.(item.id, value))}
						onCancel={() => setEditing(undefined)}
					/>
				) : (
					<>
						<span className="axc-chat-queue-order">{index + 1}</span>
						<Typography.Text className="axc-chat-queue-text">{item.text}</Typography.Text>
						{count > 0 && (
							<Tag size="small" prefixIcon={<IconPaperclip aria-hidden />}>
								{count + queueText.attachments}
							</Tag>
						)}
						{item.status === 'failed' ? (
							<Hint content={item.error}>
								<Tag size="small" color="red">
									{statusText(item)}
								</Tag>
							</Hint>
						) : (
							(item.status !== 'pending' || item.statusLabel !== undefined) && (
								<Tag size="small">{statusText(item)}</Tag>
							)
						)}
						<Space wrap spacing={0} className="axc-chat-queue-actions">
							{actions.retry && canAct(item, 'retry') && (
								<Button
									size="small"
									theme="borderless"
									icon={<IconRefresh aria-hidden />}
									aria-label={queueText.retry}
									onClick={() => void run(() => actions.retry?.(item.id))}
								>
									{queueText.retry}
								</Button>
							)}
							{actions.steer && canAct(item, 'steer') && (
								<Hint content={count > 0 ? queueText.steerBlocked : undefined}>
									<Button
										size="small"
										theme="borderless"
										disabled={count > 0}
										onClick={() => void run(() => actions.steer?.(item.id))}
									>
										{queueText.steer}
									</Button>
								</Hint>
							)}
							{actions.reorder && canAct(item, 'reorder') && (
								<>
									<IconAction
										aria-hidden
										label={queueText.setNext}
										icon={<IconChevronUp aria-hidden />}
										disabled={index === 0}
										onClick={() => move(0)}
									/>
									<IconAction
										aria-hidden
										label={queueText.moveUp}
										icon={<IconArrowUp aria-hidden />}
										disabled={index === 0}
										onClick={() => move(index - 1)}
									/>
									<IconAction
										aria-hidden
										label={queueText.moveDown}
										icon={<IconArrowDown aria-hidden />}
										disabled={index === group.length - 1}
										onClick={() => move(index + 1)}
									/>
								</>
							)}
							{actions.recall && canAct(item, 'recall') && <RecallAction item={item} recall={actions.recall} />}
							{actions.edit && canAct(item, 'edit') && (
								<IconAction
									aria-hidden
									label={queueText.edit}
									icon={<IconEdit aria-hidden />}
									onClick={() => setEditing(item.id)}
								/>
							)}
							{actions.remove && canAct(item, 'remove') && (
								<Popconfirm title={queueText.removeConfirm} onConfirm={() => void run(() => actions.remove?.(item.id))}>
									<Button
										size="small"
										theme="borderless"
										type="danger"
										icon={<IconDelete aria-hidden />}
										aria-label={queueText.remove}
									/>
								</Popconfirm>
							)}
						</Space>
					</>
				)}
			</div>
		);
	}
	if (items.length === 0) return null;
	const queued = items.filter((item) => item.mode === 'queue').length;
	const next = items[0];
	const nextCount = next.attachments?.length ?? 0;
	const panel = (
		<div className="axc-chat-queue-popover">
			<Typography.Text strong>{queueText.title}</Typography.Text>
			{groups.map(({ mode, label }) => {
				const group = items.filter((item) => item.mode === mode);
				if (group.length === 0) return null;
				return (
					<section key={mode} className="axc-chat-queue-group" aria-label={label}>
						<Typography.Text type="tertiary" size="small">
							{label + ' ' + group.length}
						</Typography.Text>
						{actions.reorder ? (
							<SortableList
								items={group}
								label={label}
								canReorder={(item) => canAct(item, 'reorder')}
								handleLabel={(item) => queueText.move + ' ' + item.text}
								onReorder={(keys) => void run(() => actions.reorder?.(keys.map(String)))}
								renderItem={(item) => row(item, group)}
							/>
						) : (
							<List
								size="small"
								dataSource={group}
								renderItem={(item) => <List.Item key={item.id}>{row(item, group)}</List.Item>}
							/>
						)}
					</section>
				);
			})}
		</div>
	);
	return (
		<Popover
			content={panel}
			trigger="custom"
			visible={open}
			position="top"
			showArrow={false}
			spacing={8}
			contentClassName="axc-chat-queue-popover-content"
			onClickOutSide={() => setOpen(false)}
		>
			<div
				{...htmlProps}
				ref={ref}
				className={['axc-chat-queue', className].filter(Boolean).join(' ')}
				style={style}
				tabIndex={tabIndex ?? -1}
			>
				<span className="axc-chat-queue-icon">
					<IconClock aria-hidden />
				</span>
				<div className="axc-chat-queue-main">
					<Typography.Text type="tertiary" size="small">
						{queueText.summary(queued, items.length - queued)}
					</Typography.Text>
					<Typography.Text>{next.text}</Typography.Text>
				</div>
				<Space wrap spacing={4} className="axc-chat-queue-quick">
					{nextCount > 0 && (
						<Tag size="small" prefixIcon={<IconPaperclip aria-hidden />}>
							{nextCount + queueText.attachments}
						</Tag>
					)}
					{actions.retry && canAct(next, 'retry') && (
						<Button
							size="small"
							theme="borderless"
							icon={<IconRefresh aria-hidden />}
							onClick={() => void run(() => actions.retry?.(next.id))}
						>
							{queueText.retry}
						</Button>
					)}
					{actions.steer && canAct(next, 'steer') && nextCount === 0 && (
						<Button size="small" theme="borderless" onClick={() => void run(() => actions.steer?.(next.id))}>
							{queueText.steer}
						</Button>
					)}
					<IconAction
						aria-hidden
						label={open ? queueText.collapse : queueText.expand}
						icon={open ? <IconChevronDown aria-hidden /> : <IconChevronUp aria-hidden />}
						onClick={() => setOpen(!open)}
					/>
				</Space>
			</div>
		</Popover>
	);
});
