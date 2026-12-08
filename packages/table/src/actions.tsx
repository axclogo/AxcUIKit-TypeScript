import { Button, Dropdown, Space, Tooltip, Typography } from '@douyinfe/semi-ui';
import { IconMore } from '@douyinfe/semi-icons';
import { useState, type ReactNode } from 'react';
import { Dialog, useAsyncAction } from '@axclogo/uikit/feedback';
import { text } from './core/locales/index.js';
import type { ActionContent, TableAction, TableBatchContext } from './types.js';
/** Icon-only actions need an icon to show. Throws TypeError naming the action. */
export function checkActions(actions: readonly TableAction<never>[] | undefined) {
	const invalid = actions?.find((action) => action.iconOnly && action.icon === undefined);
	if (invalid) throw new TypeError('iconOnly action requires icon: ' + invalid.key);
}
function content<T>(part: ActionContent<T>, item: T) {
	return typeof part === 'function' ? part(item) : part;
}
function ActionButton<T>({
	action,
	item,
	onError,
}: {
	action: TableAction<T>;
	item: T;
	onError?: (error: unknown) => void;
}) {
	const { busy, run } = useAsyncAction(onError);
	const [confirming, setConfirming] = useState(false);
	const label = content(action.label, item);
	const execute = () => void run(() => action.onClick(item));
	const disabled = busy || isDisabled(action, item);
	const name = typeof label === 'string' ? label : action.key;
	let button: ReactNode = (
		<Button
			size="small"
			theme={action.theme ?? 'borderless'}
			type={action.type ?? (action.iconOnly ? 'tertiary' : 'primary')}
			icon={content(action.icon, item)}
			aria-label={name}
			disabled={disabled}
			onClick={action.confirm === undefined ? execute : () => setConfirming(true)}
		>
			{!action.iconOnly && label}
		</Button>
	);
	if (action.iconOnly) button = <Tooltip content={name}>{button}</Tooltip>;
	if (action.confirm === undefined) return button;
	return (
		<>
			{button}
			<Dialog
				visible={confirming}
				title={content(action.confirmTitle, item) ?? text.confirm}
				okType={action.type === 'danger' ? 'danger' : 'primary'}
				onOk={() => run(() => action.onClick(item))}
				onClose={() => setConfirming(false)}
			>
				{content(action.confirm, item)}
			</Dialog>
		</>
	);
}
function OverflowMenu<T>({
	actions,
	item,
	onError,
}: {
	actions: readonly TableAction<T>[];
	item: T;
	onError?: (error: unknown) => void;
}) {
	const { run } = useAsyncAction(onError);
	// An overflow action that asks for confirmation waits in the standard Dialog.
	const [confirming, setConfirming] = useState<TableAction<T>>();
	const choose = (action: TableAction<T>) => {
		if (action.confirm === undefined) void run(() => action.onClick(item));
		else setConfirming(action);
	};
	return (
		<>
			<Dropdown
				trigger="click"
				clickToHide
				position="bottomRight"
				render={
					<Dropdown.Menu>
						{actions.map((action) => (
							<Dropdown.Item
								key={action.key}
								type={action.type === 'danger' ? 'danger' : undefined}
								disabled={isDisabled(action, item)}
								icon={content(action.icon, item)}
								onClick={() => choose(action)}
							>
								{content(action.label, item)}
							</Dropdown.Item>
						))}
					</Dropdown.Menu>
				}
			>
				<Button size="small" theme="borderless" type="tertiary" icon={<IconMore />} aria-label={text.more} />
			</Dropdown>
			<Dialog
				visible={confirming !== undefined}
				title={confirming && (content(confirming.confirmTitle, item) ?? text.confirm)}
				okType={confirming?.type === 'danger' ? 'danger' : 'primary'}
				// A failure goes to onError (or a toast) through run and keeps the dialog open.
				onOk={async () => (await run(() => confirming!.onClick(item))) || false}
				onClose={() => setConfirming(undefined)}
			>
				{confirming && content(confirming.confirm, item)}
			</Dialog>
		</>
	);
}
/** The visible actions of a row, split into inline buttons and those beyond `overflow` for the "more" menu. */
function splitActions<T>(actions: readonly TableAction<T>[], item: T, overflow?: number) {
	const shown = actions.filter((a) => !a.visible || a.visible(item));
	const inline = overflow === undefined || shown.length <= overflow ? shown : shown.slice(0, overflow);
	return { inline, rest: shown.slice(inline.length) };
}
const isDisabled = <T,>(action: TableAction<T>, item: T) =>
	typeof action.disabled === 'function' ? action.disabled(item) : action.disabled;
export function ActionButtons<T>({
	actions,
	item,
	onError,
	overflow,
}: {
	actions: readonly TableAction<T>[];
	item: T;
	onError?: (error: unknown) => void;
	overflow?: number;
}) {
	const { inline, rest } = splitActions(actions, item, overflow);
	return (
		<Space spacing={2}>
			{inline.map((action) => (
				<ActionButton key={action.key} action={action} item={item} onError={onError} />
			))}
			{rest.length > 0 && <OverflowMenu actions={rest} item={item} onError={onError} />}
		</Space>
	);
}
/** Estimate the pixel width the visible actions of every row need. */
export function actionsWidth<T>(actions: readonly TableAction<T>[], items: readonly T[], overflow?: number) {
	// Estimates Semi small buttons: 24px of padding, a 14px glyph per character and a 20px icon slot.
	const button = (a: TableAction<T>, item: T) => {
		const label = content(a.label, item);
		const icon = content(a.icon, item) ? 20 : 0;
		return a.iconOnly ? 32 : typeof label === 'string' ? label.length * 14 + 24 + icon : 64;
	};
	const width = (item: T) => {
		const { inline, rest } = splitActions(actions, item, overflow);
		const more = rest.length ? 32 : 0;
		return inline.reduce((total, a) => total + button(a, item) + 2, 24 + more);
	};
	return Math.max(64, ...items.map(width));
}
export function mapRowAction<Row, Item>(a: TableAction<Row>, unwrap: (item: Item) => Row): TableAction<Item> {
	const { disabled } = a;
	return {
		key: a.key,
		type: a.type,
		iconOnly: a.iconOnly,
		label: (i) => content(a.label, unwrap(i)),
		icon: (i) => content(a.icon, unwrap(i)),
		confirm: a.confirm === undefined ? undefined : (i) => content(a.confirm, unwrap(i)),
		confirmTitle: (i) => content(a.confirmTitle, unwrap(i)),
		visible: a.visible ? (i) => a.visible!(unwrap(i)) : undefined,
		disabled: typeof disabled === 'function' ? (i) => disabled(unwrap(i)) : disabled,
		onClick: (i) => a.onClick(unwrap(i)),
	};
}
export function BatchBar<Row>({
	actions,
	context,
	onError,
}: {
	actions?: readonly TableAction<TableBatchContext<Row>>[];
	context: TableBatchContext<Row>;
	onError?: (error: unknown) => void;
}) {
	if (actions?.length && !onError) throw new TypeError('batchActions require onActionError');
	checkActions(actions);
	return actions?.length && context.selectedCount ? (
		<Space wrap className="axc-table-batch">
			<Typography.Text type="tertiary">
				{text.selected} {context.selectedCount} {text.items}
			</Typography.Text>
			<Button size="small" theme="borderless" onClick={context.clearSelection}>
				{text.clear}
			</Button>
			<ActionButtons actions={actions} item={context} onError={onError} />
		</Space>
	) : null;
}
