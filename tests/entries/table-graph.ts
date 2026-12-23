// Consume the emitted declarations via package.json exports with no source aliases.
import type { ConditionValue } from '@axclogo/uikit/condition';
import type { Issue } from '@axclogo/uikit/shared';
import type { Edge, Node, OnNodesChange } from '@xyflow/react';
import type { BaseTableProps, DataAnalysisTableProps, TreeExpansion } from '@axclogo/uikit/table';
import type { GraphWorkspaceProps } from '@axclogo/uikit/graph';
import type { RelationGraphProps } from '@axclogo/uikit/graph/relation';
import type { GraphWorkbenchProps, GraphWorkbenchNodeData, GraphNodeEditorProps } from '@axclogo/uikit/graph/workbench';
import type { RelationGraphInput } from '@axclogo/uikit/graph/core';
import type { RowKey } from '@axclogo/uikit/table/core';
import type { ConditionEditorProps, ConditionSimulationResultProps } from '@axclogo/uikit/condition';
import type { PluginDecisionEditorProps } from '@axclogo/uikit/decision-plugins';

type Row = { id: number };
const rowKey: RowKey<Row> = 'id';
// @ts-expect-error A row's identity must be available independently of its page position.
export const indexKey: RowKey<Row> = (_row: Row, index: number) => index;
// @ts-expect-error An unvalidated value cannot identify a row.
export const unknownKey: RowKey<{ id: unknown }> = 'id';
const table = { rowKey, rows: [{ id: 1 }], columns: [{ key: 'id' }] } satisfies BaseTableProps<Row>;
export const scrolled: BaseTableProps<Row> = { ...table, height: 320, virtualized: true };
export const measuredFill: BaseTableProps<Row> = { ...table, height: 260, fillHeight: true, virtualized: true };
// @ts-expect-error A virtualized explicit height must be numeric.
export const invalidMeasuredFill: BaseTableProps<Row> = {
	...table,
	height: '260px',
	fillHeight: true,
	virtualized: true,
};
const conflictingSelection = { selectedRowKeys: [], defaultSelectedRowKeys: [] };
// @ts-expect-error Controlled and initial keys cannot be combined.
export const invalidSelection: BaseTableProps<Row>['selection'] = conflictingSelection;
// @ts-expect-error Controlled expansion cannot be initialized from defaultExpandAll.
export const invalidExpansion: TreeExpansion = { expandedRowKeys: [], defaultExpandAll: true };
export const condition: ConditionValue = { combinator: 'and', not: false, rules: [] };
export const issue: Issue = { code: 'required', path: ['name'] };
export const analysis: DataAnalysisTableProps<Row> = {
	...table,
	fields: [{ name: 'tag', label: 'Tag', dataType: 'string', conditionable: true }],
	config: {
		keyword: '',
		condition: { query: condition },
		sorters: [],
		columns: { visible: ['id'], order: ['id'], widths: {}, fixed: {} },
		density: 'normal',
		colorRules: [],
	},
	onConfigChange: () => {},
};
export const editor: GraphNodeEditorProps<string> = { value: 'draft', renderEditor: () => null, onChange: () => {} };
export const relations: RelationGraphInput = [{ id: 'a', name: 'A', related_id: null, relation_type: null }];
export function workbench(
	nodes: Node<GraphWorkbenchNodeData>[],
	edges: Edge[],
	onNodesChange: OnNodesChange<Node<GraphWorkbenchNodeData>>,
): GraphWorkbenchProps {
	return { nodes, edges, onNodesChange, layout: { direction: 'right' }, snapToGrid: true };
}
export const workspace: GraphWorkspaceProps = { children: null };
export const relation: RelationGraphProps = { data: [], selected: null };
export const hostIssues: NonNullable<ConditionEditorProps['additionalIssues']> = [
	{ code: 'event.unavailable', path: ['rules', 0, 'field'], message: 'Field unavailable' },
];
export const externalResult: ConditionSimulationResultProps = {
	fields: [],
	value: { combinator: 'and', not: false, rules: [] },
	result: {
		matched: true,
		trace: {
			kind: 'group',
			path: [],
			combinator: 'and',
			negated: false,
			rawMatched: true,
			matched: true,
			children: [],
		},
		decisiveRules: [],
	},
};
export const pluginAuthoring: Pick<PluginDecisionEditorProps, 'allowExecution' | 'additionalIssues' | 'samples'> = {
	allowExecution: false,
	additionalIssues: hostIssues,
};
