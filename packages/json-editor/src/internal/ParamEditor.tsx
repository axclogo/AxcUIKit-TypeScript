import { Typography } from '@douyinfe/semi-ui';
import { useEffect, useState } from 'react';
import type { JsonValue } from '../core/index.js';
import type { ParamObjectEditorProps } from '../ParamObjectEditor.js';
import { words } from '../core/locales/index.js';
import { FileInputContext } from './context.js';
import { TreeRow } from './TreeRows.js';
import { commit, equal, reconcileNode, validDraft, type Node } from './tree.js';

interface State {
	received: JsonValue;
	committed: JsonValue;
	node: Node;
}

export function ParamEditor({
	value,
	onChange,
	rootField: field,
	schemaMode = 'form',
	allowExtraParams,
	emptyLabel,
	extraLabel,
	disabledKeys,
	onDisabledKeysChange,
	readOnly,
	disabled,
	className,
	renderFileInput,
	getFileName,
	onDraftValidityChange,
}: Omit<ParamObjectEditorProps, 'fields'> & { onDraftValidityChange?: (valid: boolean) => void }) {
	const [stored, setStored] = useState<State>(() => ({
		received: value,
		committed: value,
		node: reconcileNode(undefined, '', value),
	}));
	let state = stored;
	if (!Object.is(value, stored.received)) {
		state = equal(stored.committed, value)
			? { ...stored, received: value }
			: { received: value, committed: value, node: reconcileNode(stored.node, '', value) };
		setStored(state);
	}
	useEffect(() => {
		onDraftValidityChange?.(validDraft(state.node.draft));
	}, [onDraftValidityChange, state.node]);
	const update = (node: Node) => {
		const next = commit(node);
		if (!next || equal(state.committed, next.value)) {
			setStored({ ...state, node });
			return;
		}
		setStored({ ...state, committed: next.value, node: next.node });
		onChange(next.value);
	};
	return (
		<FileInputContext.Provider value={{ render: renderFileInput, getName: getFileName }}>
			<div className={className ? 'axc-json ' + className : 'axc-json'}>
				<div className="axc-json-tree">
					<div className="axc-json-head" aria-hidden="true">
						<Typography.Text type="tertiary" strong>
							{words.key}
						</Typography.Text>
						<Typography.Text type="tertiary" strong>
							{words.type}
						</Typography.Text>
						<Typography.Text type="tertiary" strong>
							{words.value}
						</Typography.Text>
						<span />
					</div>
					<TreeRow
						node={state.node}
						root
						depth={0}
						path={[]}
						field={field}
						access={{ readOnly, disabled }}
						form={schemaMode === 'form'}
						objectSettings={{
							allowExtraParams,
							scope: field?.fields?.length ? (extraLabel ?? words.extra) : (emptyLabel ?? words.empty),
							disabledKeys,
							onDisabledKeysChange,
						}}
						onReplace={(node, onlyExpansion) => {
							if (onlyExpansion) setStored({ ...state, node });
							else update(node);
						}}
					/>
				</div>
			</div>
		</FileInputContext.Provider>
	);
}
