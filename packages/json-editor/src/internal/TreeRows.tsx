import { useId, useState, type CSSProperties } from 'react';
import {
	IconDelete,
	IconInfoCircle,
	IconPlus,
	IconTreeTriangleDown,
	IconTreeTriangleRight,
} from '@douyinfe/semi-icons';
import { Button, Input, Select, Tooltip, Typography } from '@douyinfe/semi-ui';
import type { JsonField, JsonFieldDefinition, IssuePath, JsonValueType } from '../core/index.js';
import { words } from '../core/locales/index.js';
import { Hint } from './Hint.js';
import { hasOptions, ValueEditor, type Editability } from './ValueEditor.js';
import {
	declaredType,
	duplicates,
	initialValue,
	newFieldValue,
	newNode,
	newId,
	optionValueType,
	toDraft,
	validDraft,
	constraintIssue,
	type DraftConstraintIssue,
	type Node,
} from './tree.js';
const types: readonly JsonValueType[] = ['string', 'number', 'boolean', 'null', 'object', 'array'];
interface ObjectSettings {
	allowExtraParams?: boolean;
	scope: string;
}
function constraintText(field: JsonFieldDefinition | undefined) {
	const parts: string[] = [];
	if (field?.minimum !== undefined) parts.push(words.minimum(field.minimum));
	if (field?.maximum !== undefined) parts.push(words.maximum(field.maximum));
	if (field?.minItems !== undefined) parts.push(words.minItems(field.minItems));
	if (field?.maxItems !== undefined) parts.push(words.maxItems(field.maxItems));
	return parts.length ? parts.join(words.separator) : undefined;
}
function FieldConstraints({
	field,
	issue,
	id,
}: {
	field: JsonFieldDefinition | undefined;
	issue: DraftConstraintIssue | undefined;
	id: string;
}) {
	const text = constraintText(field);
	if (!text) return null;
	const message = issue ? words.constraintIssues[issue.code](issue.limit) : undefined;
	return (
		<Hint message={message}>
			<Typography.Text
				id={id}
				className="axc-json-constraints"
				type={issue ? 'danger' : 'tertiary'}
				size="small"
				aria-invalid={issue ? true : undefined}
				title={words.constraints + text}
			>
				{text}
			</Typography.Text>
		</Hint>
	);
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
	root?: boolean;
	objectSettings?: ObjectSettings;
	path?: IssuePath;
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
	root,
	objectSettings,
	path,
}: RowProps) {
	const descriptionId = useId();
	const constraintsId = useId();
	const typeLabelId = useId();
	const editableKey = fieldName === undefined && !root && index === undefined;
	const hasName = !editableKey;
	// A parameter row names itself by its key, never by the label of the field that declared the parent.
	const label = editableKey
		? node.key || words.value
		: (field?.label ?? fieldName ?? (index === undefined ? words.value : String(index + 1)));
	const missingKey = !root && node.key === undefined && node.origin !== undefined && index === undefined;
	const keyIssue = duplicate ? words.duplicateKey : missingKey ? words.missingKey : undefined;
	const present = fieldPresent ?? true;
	const { draft } = node;
	const constraint = present ? constraintIssue(draft, field) : undefined;
	const constraints = constraintText(field);
	const describedBy =
		[field?.description && hasName ? descriptionId : undefined, constraints ? constraintsId : undefined]
			.filter((id): id is string => id !== undefined)
			.join(' ') || undefined;
	const container = draft.type === 'array' || draft.type === 'object' ? draft : undefined;
	const options = hasOptions(field, draft, present);
	const expandable = present && container !== undefined && !options;
	// Option lists define the value, so a type picker only appears to repair values outside the declared type.
	const canChooseType = !options && (!field?.dataType || (present && draft.type !== declaredType(field)));
	const settings = objectSettings ?? { scope: label };
	const extrasAllowed = settings.allowExtraParams ?? field?.additionalProperties !== false;
	const canAdd = expandable && !access.readOnly && (container.type === 'array' || extrasAllowed);
	const replace = (patch: Partial<Node>) => onReplace({ ...node, ...patch });
	const add = (target: NonNullable<typeof container>) => {
		const template = target.type === 'array' ? field?.items : field?.additionalProperties;
		const child = newNode(
			target.type === 'array' ? String(target.children.length) : undefined,
			typeof template === 'object' ? newFieldValue(template) : '',
		);
		replace({ expanded: true, draft: { ...target, children: [...target.children, child] } });
	};
	// Slot one: add a child to a container, or add an absent declared field.
	const addAction = access.readOnly
		? undefined
		: canAdd
			? { label: words.add + ' · ' + (container.type === 'array' ? label : settings.scope), run: () => add(container) }
			: !present && field
				? { label: words.add + ' · ' + label, run: () => replace({ draft: toDraft(newFieldValue(field)) }) }
				: undefined;
	// File fields hold a reference string but read as files; option fields show the type of the value they emit.
	const shownType =
		field?.dataType === 'file'
			? words.fileType
			: options
				? words.types[present ? draft.type : (optionValueType(field) ?? declaredType(field))]
				: present
					? words.types[draft.type]
					: field && words.types[declaredType(field)];
	const name = root && field?.label === undefined ? words.root : label;
	return (
		<div className="axc-json-row">
			<div className="axc-json-line" data-absent={!present || undefined} data-invalid={constraint ? '' : undefined}>
				<div className="axc-json-name" style={{ '--axc-json-depth': depth } as CSSProperties}>
					{expandable ? (
						<Tooltip content={node.expanded ? words.collapse : words.expand}>
							<Button
								theme="borderless"
								type="tertiary"
								size="small"
								icon={node.expanded ? <IconTreeTriangleDown aria-hidden /> : <IconTreeTriangleRight aria-hidden />}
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
							<Typography.Text type="danger" aria-label={words.required}>
								*
							</Typography.Text>
						</Tooltip>
					)}
					{editableKey ? (
						<Hint message={keyIssue}>
							<Input
								size="small"
								aria-label={words.key}
								aria-describedby={constraints ? constraintsId : undefined}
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
										<IconInfoCircle aria-hidden size="small" />
									</Typography.Text>
								</span>
							</Tooltip>
							<span className="axc-json-hidden" id={descriptionId}>
								{field.description}
							</span>
						</>
					)}
					<FieldConstraints field={field} issue={constraint} id={constraintsId} />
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
								className="axc-json-control"
								aria-labelledby={typeLabelId}
								inputProps={{ 'aria-labelledby': typeLabelId }}
								disabled={access.disabled}
								value={draft.type}
								optionList={types.map((type) => ({ value: type, label: words.types[type] }))}
								onChange={(type) => {
									const nextType = type as JsonValueType;
									if (nextType !== draft.type) replace({ draft: toDraft(initialValue(nextType)), expanded: true });
								}}
							/>
						</>
					) : (
						shownType && <Typography.Text type="tertiary">{shownType}</Typography.Text>
					)}
				</div>
				<div className="axc-json-cell">
					<ValueEditor
						node={node}
						field={field}
						present={present}
						label={label}
						path={path}
						describedBy={describedBy}
						access={access}
						onDraft={(next) => replace({ draft: next })}
						onRemove={onRemove}
					/>
				</div>
				<div className="axc-json-actions">
					<span className="axc-json-slot">
						{addAction && (
							<Tooltip content={words.add}>
								<Button
									theme="borderless"
									size="small"
									icon={<IconPlus aria-hidden />}
									aria-label={addAction.label}
									disabled={access.disabled}
									onClick={addAction.run}
								/>
							</Tooltip>
						)}
					</span>
					<span className="axc-json-slot">
						{!access.readOnly && present && onRemove && (
							<Tooltip content={words.remove}>
								<Button
									theme="borderless"
									size="small"
									type="danger"
									icon={<IconDelete aria-hidden />}
									aria-label={words.remove + ' · ' + label}
									disabled={access.disabled}
									onClick={onRemove}
								/>
							</Tooltip>
						)}
					</span>
				</div>
			</div>
			{container &&
				expandable &&
				node.expanded &&
				(container.type === 'object' ? (
					<ObjectRows
						nodes={container.children}
						access={access}
						depth={depth + 1}
						fields={field?.fields}
						extrasAllowed={extrasAllowed}
						extraField={typeof field?.additionalProperties === 'object' ? field.additionalProperties : undefined}
						path={path}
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
	path: IssuePath | undefined;
}
function ObjectRows({
	nodes,
	access,
	depth,
	fields = [],
	extrasAllowed,
	extraField,
	path,
	onChange,
	onExpand,
}: RowsProps & {
	fields?: readonly JsonField[];
	extrasAllowed: boolean;
	extraField?: JsonFieldDefinition;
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
	const [advancedOpen, setAdvancedOpen] = useState(false);
	const advanced = fields.filter((field) => field.advanced);
	const invalidAdvanced = advanced.filter((field) => {
		const current = fieldsByName.get(field.name);
		return current !== undefined && !validDraft(current.draft, field);
	}).length;
	const renderField = (field: JsonField) => {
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
					? [...nodes, { ...updated, id: newId(), fieldName: field.name }]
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
				access={access}
				path={path && [...path, field.name]}
				onReplace={replace}
				onRemove={() => replace(undefined)}
			/>
		);
	};
	return (
		<div className="axc-json-object">
			<div className="axc-json-fields">
				{fields.filter((field) => !field.advanced).map(renderField)}
				{advanced.length > 0 && (
					<>
						<div className="axc-json-row">
							<div className="axc-json-line axc-json-section">
								<div className="axc-json-name" style={{ '--axc-json-depth': depth } as CSSProperties}>
									<Button
										theme="borderless"
										type="tertiary"
										size="small"
										icon={advancedOpen ? <IconTreeTriangleDown aria-hidden /> : <IconTreeTriangleRight aria-hidden />}
										aria-label={(advancedOpen ? words.collapse : words.expand) + ' · ' + words.advanced}
										aria-expanded={advancedOpen}
										disabled={access.disabled}
										onClick={() => setAdvancedOpen(!advancedOpen)}
									/>
									{invalidAdvanced > 0 && !advancedOpen ? (
										<Tooltip content={words.advancedIssues(invalidAdvanced)}>
											<Typography.Text type="danger" data-invalid="">
												{words.advancedCount(advanced.length)}
											</Typography.Text>
										</Tooltip>
									) : (
										<Typography.Text>{words.advancedCount(advanced.length)}</Typography.Text>
									)}
								</div>
							</div>
						</div>
						{advancedOpen && advanced.map(renderField)}
					</>
				)}
			</div>
			{extrasAllowed && extras.length > 0 && (
				<div className="axc-json-extra">
					<TreeRows
						nodes={extras}
						access={access}
						depth={depth}
						path={path}
						repeated={repeated}
						field={extraField}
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
	onChange,
	onExpand,
	repeated = duplicates(nodes),
}: RowsProps & {
	array?: boolean;
	field?: JsonFieldDefinition;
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
						path={path === undefined || key === undefined ? undefined : [...path, key]}
						duplicate={!array && node.key !== undefined && repeated.has(node.key)}
						onReplace={replace}
						onRemove={() => replace(undefined)}
					/>
				);
			})}
		</div>
	);
}
