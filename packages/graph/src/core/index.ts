export { UIKitError, type Issue, type IssuePath } from '@axclogo/uikit/shared';

/** A node or relation endpoint. Finite numbers are canonicalized to strings during normalization. */
export type RelationGraphId = string | number;

/** A source record. Additional columns are preserved as host-owned data. */
export type RelationGraphRecord = {
	/** Identity of the node this record declares; repeated records with the same ID describe one node. */
	id: RelationGraphId;
	/** Visible node label. It must contain non-whitespace text and stay identical across repeated records. */
	name: string;
	/** Optional `#RRGGBB` node color; null or omitted leaves the color to the view resolver and theme. */
	color?: string | null;
	/** Any additional column, preserved in the normalized node and relation `data`. */
	[key: string]: unknown;
} & (
	| {
			/** ID of the node this record points to; it must be declared by some record. */
			related_id: RelationGraphId;
			/** Label of the directed relation from `id` to `related_id`. */
			relation_type: string;
	  }
	| {
			/** Null for a record that only declares a node. */
			related_id: null;
			/** Null for a record that only declares a node. */
			relation_type: null;
	  }
);

/** Records, JSON record text, or a named-column table accepted by the relation parser. */
export type RelationGraphInput =
	| readonly RelationGraphRecord[]
	| string
	| {
			/**
			 * Unique, non-empty column names in any order. The record columns `id`, `name`, `related_id` and
			 * `relation_type` are required.
			 */
			columns: readonly string[];
			/** Positional rows; each row has exactly one value per entry in `columns`. */
			rows: readonly (readonly unknown[])[];
	  };

/** A normalized node, including every additional source column in encounter order. */
export interface RelationGraphNode {
	/** Node identity from the source `id`; numeric IDs are converted to their string form. */
	id: string;
	/** Visible node label, exactly as written in the source. */
	name: string;
	/** `#RRGGBB` color from the first record that supplied one; absent when no record supplied a color. */
	color?: string;
	/** Additional source values, excluding the protocol's identity and presentation columns. */
	data: Record<string, unknown>;
}

/** A normalized directed relation, including every additional source column. */
export interface RelationGraphRelation {
	/** Stable relation identity built by `relationGraphRelationKey(source, target, type)`. */
	key: string;
	/** ID of the node the relation starts from (the record's `id`). */
	source: string;
	/** ID of the node the relation points to (the record's `related_id`). */
	target: string;
	/** Relation label from the record's `relation_type`. */
	type: string;
	/** Additional source values, excluding the protocol's endpoint and relation columns. */
	data: Record<string, unknown>;
}

/** The validated, presentation-independent graph model. Declaration order is preserved. */
export interface RelationGraphModel {
	/** Unique nodes in the order their IDs first appear in the source. */
	nodes: RelationGraphNode[];
	/** Unique relations in source order; every endpoint refers to an entry in `nodes`. */
	relations: RelationGraphRelation[];
}

/** Encode the ordered endpoints and relation type without delimiter collisions. Accepts all strings. */
export function relationGraphRelationKey(source: string, target: string, type: string): string {
	return `relation:${source.length}:${source}${target.length}:${target}${type.length}:${type}`;
}

/** The currently selected node or relation. */
export type RelationGraphSelection =
	| {
			/** ID of the selected node. */
			id: string;
			/** Marks a node selection. */
			type: 'node';
	  }
	| {
			/** Key of the selected relation, as produced by `relationGraphRelationKey`. */
			key: string;
			/** ID of the selected relation's start node. */
			source: string;
			/** ID of the selected relation's end node. */
			target: string;
			/** Label of the selected relation, from the source `relation_type`. */
			relationType: string;
			/** Marks a relation selection. */
			type: 'relation';
	  };

export {
	normalizeRelationGraph,
	RelationGraphDataError,
	type RelationGraphIssue,
	type RelationGraphIssueCode,
} from './normalize.js';
