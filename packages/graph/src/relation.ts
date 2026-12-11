// Relation graph entry. Install @antv/g6 5.1.1; it loads when the first graph mounts.
export { RelationGraph } from './RelationGraph.js';
export type {
	RelationGraphLayout,
	RelationGraphNodeShape,
	RelationGraphNodeView,
	RelationGraphProps,
	RelationGraphRelationView,
	RelationGraphVisualOptions,
	RelationGraphTone,
} from './types.js';
// Data types referenced by RelationGraphProps, including the record types that RelationGraphInput references.
export type {
	RelationGraphId,
	RelationGraphInput,
	RelationGraphNode,
	RelationGraphRecord,
	RelationGraphRelation,
	RelationGraphSelection,
} from './core/index.js';
