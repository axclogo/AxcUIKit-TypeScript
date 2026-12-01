import { useId } from 'react';
import {
	IconDelete,
	IconInfoCircle,
	IconPlus,
	IconTreeTriangleDown,
	IconTreeTriangleRight,
} from '@douyinfe/semi-icons';
import { Button, Input, Select, Switch, Tooltip, Typography } from '@douyinfe/semi-ui';
import type { JsonField, JsonFieldDefinition, JsonPath, JsonValueType } from '../core/index.js';
import { words } from '../core/locales/index.js';
import { Hint } from './Hint.js';
import { hasOptions, ValueEditor, type Editability } from './ValueEditor.js';
import { declaredType, duplicates, initialValue, newFieldValue, newNode, toDraft, type Node } from './tree.js';
const types: readonly JsonValueType[] = ['string', 'number', 'boolean', 'null', 'object', 'array'];
interface ObjectSettings {
	allowExtraParams?: boolean;
	scope: string;
	disabledKeys?: readonly string[];
	onDisabledKeysChange?: (keys: string[]) => void;
}
interface RowProps {
	node: Node;
	access: Editability;
	onReplace: (node: Node, onlyExpansion?: boolean) => void;
	onRemove?: () => void;
	depth: number;
	duplicate?: boolean;
	index?: number;
	field?: JsonFieldDefinition;
	fieldName?: string;
	fieldPresent?: boolean;
	form?: boolean;
	root?: boolean;
	objectSettings?: ObjectSettings;
	path?: JsonPath;
	inactive?: boolean;
	onToggle?: () => void;
}
/** One aligned line (expander, name, type, value, actions) followed by the expanded children. */
export function TreeRow({
	node,
	access,
	onReplace,
	onRemove,
	depth,
	duplicate,
	index,
	field,
	fieldName,
	fieldPresent,
	form,
	root,
	objectSettings,
	path,
	inactive,
	onToggle,
}: RowProps) {
	const descriptionId = useId();
	const typeLabelId = useId();
	const editableKey = fieldName === undefined && !root && index === undefined;
	// A parameter row names itself by its key, never by the label of the field that declared the parent.
	const label = editableKey
		? node.key || words.value
		: (field?.label ?? fieldName ?? (root ? words.value : index === undefined ? words.value : String(index + 1)));
	const missingKey = !root && node.key === undefined && node.origin !== undefined && index === undefined;
	const keyIssue = duplicate ? words.duplicateKey : missingKey ? words.missingKey : undefined;
	const present = fieldPresent ?? true;
	const { draft } = node;
	const container = draft.type === 'array' || draft.type === 'object' ? draft : undefined;
	const options = hasOptions(field, draft, present);
	const canToggle = present && container !== undefined && !options;
	// Option lists define the value, so a type picker only appears to repair values outside the declared type.
	const canChooseType = !options && (!field?.type || (present && draft.type !== declaredType(field)));
	const settings = objectSettings ?? { scope: label };
	const extrasAllowed = settings.allowExtraParams ?? field?.additionalProperties !== false;
	const canAdd = canToggle && !access.readOnly && (container.type === 'array' || extrasAllowed);
	const replace = (patch: Partial<Node>) => onReplace({ ...node, ...patch });
	const add = () => {
		if (!container) return;
		const template = container.type === 'array' ? field?.items : field?.additionalProperties;
		const child = newNode(
			container.type === 'array' ? String(container.children.length) : undefined,
			typeof template === 'object' ? newFieldValue(template) : '',
		);
		replace({ expanded: true, draft: { ...container, children: [...container.children, child] } });
	};
	const shownType = field?.type === 'file' || options ? undefined : present ? draft.type : field && declaredType(field);
	const name = root && field?.label === undefined ? words.root : label;
	const hasName = !editableKey;
	return (
		<div className={form ? 'axc-json-row axc-json-field' : 'axc-json-row'} data-root={root || undefined}>
			<div className="axc-json-line" data-inactive={inactive || undefined} data-absent={!present || undefined}>
				<div className="axc-json-name" style={{ paddingInlineStart: 8 + depth * 20 }}>
					{canToggle ? (
						<Tooltip content={node.expanded ? words.collapse : words.expand}>
							<Button
								theme="borderless"
								type="tertiary"
								size="small"
								icon={node.expanded ? <IconTreeTriangleDown /> : <IconTreeTriangleRight />}
								aria-label={(node.expanded ? words.collapse : words.expand) + ' · ' + label}
								aria-expanded={node.expanded}
								disabled={access.disabled}
								onClick={() => onReplace({ ...node, expanded: !node.expanded }, true)}
							/>
						</Tooltip>
					) : (
						<span className="axc-json-expander-space" />
					)}
					{field?.required && hasName && (
						<Tooltip content={words.required}>
							<Typography.Text type="danger" className="axc-json-required" aria-label={words.required}>
								*
							</Typography.Text>
						</Tooltip>
					)}
					{editableKey ? (
						<Hint message={keyIssue}>
							<Input
								size="small"
								aria-label={words.key}
								aria-invalid={keyIssue ? true : undefined}
								value={node.key ?? ''}
								placeholder={words.key}
								validateStatus={keyIssue ? 'error' : 'default'}
								readonly={access.readOnly}
								disabled={access.disabled}
								onChange={(key) => replace({ key: key === '' ? undefined : key })}
							/>
						</Hint>
					) : (
						<Typography.Text className="axc-json-field-name" type={index === undefined ? undefined : 'tertiary'}>
							<span title={name}>{name}</span>
						</Typography.Text>
					)}
					{field?.description && hasName && (
						<>
							<Tooltip content={field.description}>
								<span className="axc-json-info">
									<Typography.Text type="tertiary">
										<IconInfoCircle size="small" />
									</Typography.Text>
								</span>
							</Tooltip>
							<span className="axc-json-hidden" id={descriptionId}>
								{field.description}
							</span>
						</>
					)}
				</div>
				<div className="axc-json-type">
					{canChooseType && !access.readOnly ? (
						<>
							<span className="axc-json-hidden" id={typeLabelId}>
								{words.type + ' · ' + label}
							</span>
							<Select
								size="small"
								filter
								style={{ width: '100%' }}
								aria-labelledby={typeLabelId}
								disabled={access.disabled || access.readOnly}
								value={draft.type}
								optionList={types.map((type) => ({ value: type, label: words.types[type] }))}
								onChange={(type) => {
									const nextType = type as JsonValueType;
									if (nextType !== draft.type) replace({ draft: toDraft(initialValue(nextType)), expanded: true });
								}}
							/>
						</>
					) : (
						shownType && <Typography.Text type="tertiary">{words.types[shownType]}</Typography.Text>
					)}
				</div>
				<div className="axc-json-cell">
					<ValueEditor
						node={node}
						field={field}
						present={present}
						label={label}
						path={path}
						describedBy={field?.description && hasName ? descriptionId : undefined}
						access={access}
						onDraft={(next) => replace({ draft: next })}
						onRemove={onRemove}
					/>
				</div>
				<div className="axc-json-actions">
					{onToggle && !access.readOnly && (
						<Switch
							size="small"
							aria-label={(inactive ? words.enable : words.deactivate) + ' · ' + label}
							checked={!inactive}
							disabled={access.disabled}
							onChange={onToggle}
						/>
					)}
					{canAdd && (
						<Tooltip content={words.add}>
							<Button
								theme="borderless"
								size="small"
								icon={<IconPlus />}
								aria-label={words.add + ' · ' + (container.type === 'array' ? label : settings.scope)}
								disabled={access.disabled}
								onClick={add}
							/>
						</Tooltip>
					)}
					{!access.readOnly &&
						(present
							? onRemove && (
									<Tooltip content={words.remove}>
										<Button
											theme="borderless"
											size="small"
											type="danger"
											icon={<IconDelete />}
											aria-label={words.remove + ' · ' + label}
											disabled={access.disabled}
											onClick={onRemove}
										/>
									</Tooltip>
								)
							: field && (
									<Tooltip content={words.add}>
										<Button
											theme="borderless"
											size="small"
											icon={<IconPlus />}
											aria-label={words.add + ' · ' + label}
											disabled={access.disabled}
											onClick={() => replace({ draft: toDraft(newFieldValue(field)) })}
										/>
									</Tooltip>
								))}
				</div>
			</div>
			{container &&
				canToggle &&
				node.expanded &&
				(container.type === 'object' ? (
					<ObjectRows
						nodes={container.children}
						access={access}
						depth={depth + 1}
						fields={field?.fields}
						extrasAllowed={extrasAllowed}
						extraField={typeof field?.additionalProperties === 'object' ? field.additionalProperties : undefined}
						form={form}
						path={path}
						settings={settings}
						onChange={(children) => replace({ draft: { ...container, children } })}
						onExpand={(children) => onReplace({ ...node, draft: { ...container, children } }, true)}
					/>
				) : (
					<TreeRows
						nodes={container.children}
						access={access}
						depth={depth + 1}
						array
						field={field?.items}
						path={path}
						form={form}
						onChange={(children) => replace({ draft: { ...container, children } })}
						onExpand={(children) => onReplace({ ...node, draft: { ...container, children } }, true)}
					/>
				))}
		</div>
	);
}
interface RowsProps {
	nodes: Node[];
	access: Editability;
	depth: number;
	onChange: (nodes: Node[]) => void;
	onExpand: (nodes: Node[]) => void;
	path: JsonPath | undefined;
	form?: boolean;
}
function toggles(node: Node, settings: ObjectSettings) {
	const key = node.origin?.key;
	if (key === undefined) return {};
	const keys = settings.disabledKeys ?? [];
	const inactive = keys.includes(key);
	return {
		inactive,
		onToggle: settings.onDisabledKeysChange
			? () => settings.onDisabledKeysChange?.(inactive ? keys.filter((item) => item !== key) : [...keys, key])
			: undefined,
	};
}
function ObjectRows({
	nodes,
	access,
	depth,
	fields = [],
	extrasAllowed,
	extraField,
	form,
	path,
	settings,
	onChange,
	onExpand,
}: RowsProps & {
	fields?: readonly JsonField[];
	extrasAllowed: boolean;
	extraField?: JsonFieldDefinition;
	settings: ObjectSettings;
}) {
	const grouped = new Map(fields.map((field) => [field.name, field]));
	const fieldsByName = new Map<string, Node>();
	const extras: Node[] = [];
	for (const node of nodes) {
		const key = node.origin?.key ?? node.fieldName;
		if (key !== undefined && grouped.has(key)) fieldsByName.set(key, node);
		else extras.push(node);
	}
	const repeated = duplicates(nodes);
	return (
		<div className="axc-json-object">
			<div className="axc-json-fields">
				{fields.map((field) => {
					const current = fieldsByName.get(field.name);
					const row: Node = current ?? {
						id: 0,
						key: field.name,
						draft: toDraft(initialValue(declaredType(field))),
						expanded: true,
					};
					const replace = (updated: Node | undefined, onlyExpansion?: boolean) => {
						const next = current
							? nodes.flatMap((node) => (node === current ? (updated ? [updated] : []) : [node]))
							: updated
								? [...nodes, { ...updated, id: newNode(field.name).id, fieldName: field.name }]
								: nodes;
						if (onlyExpansion) onExpand(next);
						else onChange(next);
					};
					return (
						<TreeRow
							key={field.name}
							node={row}
							depth={depth}
							field={field}
							fieldName={field.name}
							fieldPresent={current !== undefined}
							form={form}
							access={access}
							path={path && [...path, field.name]}
							{...toggles(row, settings)}
							onReplace={replace}
							onRemove={() => replace(undefined)}
						/>
					);
				})}
			</div>
			{extrasAllowed && extras.length > 0 && (
				<div className="axc-json-extra">
					<TreeRows
						nodes={extras}
						access={access}
						depth={depth}
						path={path}
						form={form}
						repeated={repeated}
						field={extraField}
						settings={settings}
						onChange={(next) => onChange([...nodes.filter((node) => !extras.includes(node)), ...next])}
						onExpand={(next) => onExpand([...nodes.filter((node) => !extras.includes(node)), ...next])}
					/>
				</div>
			)}
		</div>
	);
}
function TreeRows({
	nodes,
	access,
	depth,
	array,
	field,
	path,
	form,
	settings,
	onChange,
	onExpand,
	repeated = duplicates(nodes),
}: RowsProps & {
	array?: boolean;
	field?: JsonFieldDefinition;
	settings?: ObjectSettings;
	repeated?: ReadonlySet<string>;
}) {
	return (
		<div className="axc-json-children">
			{nodes.map((node, index) => {
				const key = array ? index : node.key;
				const replace = (updated: Node | undefined, onlyExpansion?: boolean) => {
					const next = nodes.flatMap((item) => (item.id === node.id ? (updated ? [updated] : []) : [item]));
					if (onlyExpansion) onExpand(next);
					else onChange(next);
				};
				return (
					<TreeRow
						key={node.id}
						node={node}
						depth={depth}
						access={access}
						index={array ? index : undefined}
						field={field}
						form={form}
						path={path === undefined || key === undefined ? undefined : [...path, key]}
						{...(settings ? toggles(node, settings) : {})}
						duplicate={!array && node.key !== undefined && repeated.has(node.key)}
						onReplace={replace}
						onRemove={() => replace(undefined)}
					/>
				);
			})}
		</div>
	);
}
