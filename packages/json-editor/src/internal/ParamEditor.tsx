import { Typography } from '@douyinfe/semi-ui';
import { forwardRef, useEffect, useState } from 'react';
import type { JsonValue } from '../core/index.js';
import type { JsonTreeEditorProps } from '../JsonTreeEditor.js';
import { words } from '../core/locales/index.js';
import { FileInputContext } from './context.js';
import { TreeRow } from './TreeRows.js';
import { commit, equal, reconcileNode, validDraft, type Node } from './tree.js';

interface State {
	received: JsonValue;
	committed: JsonValue;
	node: Node;
}

/** Shared tree renderer for the public tree-only and combined JSON editors. */
export const ParamEditor = forwardRef<
	HTMLDivElement,
	Omit<JsonTreeEditorProps, 'fields'> & { onDraftValidityChange?: (valid: boolean) => void }
>(function ParamEditor(
	{
		value,
		onChange,
		rootField: field,
		allowExtraParams,
		emptyLabel,
		extraLabel,
		readOnly,
		disabled,
		className,
		style,
		role,
		'aria-label': ariaLabel,
		tabIndex,
		renderFileInput,
		getFileName,
		onDraftValidityChange,
		...htmlProps
	},
	ref,
) {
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
			<div
				{...htmlProps}
				ref={ref}
				className={['axc-json', 'axc-json-scroll', className].filter(Boolean).join(' ')}
				style={style}
				role={role ?? 'region'}
				aria-label={ariaLabel ?? words.params}
				tabIndex={tabIndex ?? 0}
			>
				<div className="axc-json-tree">
					<div className="axc-json-head" aria-hidden="true">
						<Typography.Text type="secondary" strong size="small">
							{words.key}
						</Typography.Text>
						<Typography.Text type="secondary" strong size="small">
							{words.type}
						</Typography.Text>
						<Typography.Text type="secondary" strong size="small">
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
						objectSettings={{
							allowExtraParams,
							scope: field?.fields?.length ? (extraLabel ?? words.extra) : (emptyLabel ?? words.empty),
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
});
