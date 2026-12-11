import { UIKitError, type Issue, type IssuePath } from '@axclogo/uikit/shared';
import {
	relationGraphRelationKey,
	type RelationGraphModel,
	type RelationGraphNode,
	type RelationGraphRelation,
} from './index.js';

const required = ['id', 'related_id', 'name', 'relation_type'];
const protocolColumns = new Set([...required, 'color']);

/** Stable, language-neutral reasons reported by the relation parser. */
export type RelationGraphIssueCode =
	| 'invalidJson'
	| 'inputType'
	| 'missingColumns'
	| 'duplicateColumn'
	| 'invalidColumnName'
	| 'rowWidth'
	| 'type'
	| 'required'
	| 'invalidColor'
	| 'conflictingNode'
	| 'relationTypeMismatch'
	| 'duplicateRelation'
	| 'undeclaredTarget';

/** One structured relation-data problem, using the shared issue path and parameter contract. */
export type RelationGraphIssue = Issue<RelationGraphIssueCode>;

function formatPath(path: IssuePath) {
	return path.reduce<string>((text, key) => (typeof key === 'number' ? `${text}[${key}]` : `${text}.${key}`), '$');
}

/** A malformed relation record or table. Its inherited issues are the sole machine-readable payload. */
export class RelationGraphDataError extends UIKitError {
	/** Narrow the inherited issue list to relation-parser codes. */
	declare readonly issues: readonly RelationGraphIssue[];

	/** Create a data error from one structured issue. */
	constructor(issue: RelationGraphIssue) {
		super(`${formatPath(issue.path)}: ${issue.code}`, [issue]);
		this.name = 'RelationGraphDataError';
	}

	/** The stable reason for the first issue. */
	get code() {
		return this.issues[0].code;
	}

	/** The shared issue path for the first issue. */
	get path(): IssuePath {
		return this.issues[0].path;
	}

	/** Parameters for the first issue, when its code carries context. */
	get params() {
		return this.issues[0].params;
	}
}

function invalid(path: IssuePath, code: RelationGraphIssueCode, params?: Record<string, unknown>): never {
	throw new RelationGraphDataError({ code, path, params });
}

function object(value: unknown): value is Record<string, unknown> {
	return value !== null && typeof value === 'object' && !Array.isArray(value);
}

/** A string with visible content, kept exactly as provided. */
function text(value: unknown, path: IssuePath): string {
	if (typeof value !== 'string') return invalid(path, 'type', { expected: 'string' });
	return value.trim() ? value : invalid(path, 'required');
}

function key(value: unknown, path: IssuePath) {
	return typeof value === 'number' && Number.isFinite(value)
		? String(value)
		: typeof value === 'string'
			? text(value, path)
			: invalid(path, 'type', { expected: 'string or finite number' });
}

function columns(names: readonly unknown[], path: IssuePath): asserts names is readonly string[] {
	if (!required.every((name) => names.includes(name)))
		invalid(path, 'missingColumns', { columns: required.filter((name) => !names.includes(name)) });
	if (names.some((name) => typeof name !== 'string' || !name.trim())) invalid(path, 'invalidColumnName');
	if (new Set(names).size !== names.length) invalid(path, 'duplicateColumn');
}

function records(input: unknown): readonly unknown[] {
	if (typeof input === 'string') {
		let data: unknown;
		try {
			data = JSON.parse(input);
		} catch (error) {
			if (error instanceof SyntaxError) return invalid([], 'invalidJson', { message: error.message });
			throw error;
		}
		return Array.isArray(data) ? data : invalid([], 'inputType', { expected: 'array' });
	}
	if (Array.isArray(input)) return input;
	if (!object(input) || Object.keys(input).length !== 2 || !Array.isArray(input.columns) || !Array.isArray(input.rows))
		return invalid([], 'inputType', { expected: 'record array or columns/rows table' });
	const names: unknown[] = input.columns;
	columns(names, ['columns']);
	return input.rows.map((row: unknown, index: number) => {
		if (!Array.isArray(row)) return invalid(['rows', index], 'type', { expected: 'array' });
		if (row.length !== names.length)
			return invalid(['rows', index], 'rowWidth', { expected: names.length, actual: row.length });
		return Object.fromEntries(names.map((name, column) => [name, row[column]]));
	});
}

function additionalData(record: Record<string, unknown>, omitted: ReadonlySet<string>) {
	return Object.fromEntries(Object.entries(record).filter(([name]) => !omitted.has(name)));
}

/** Parse records, JSON text or a rectangular table. Throws RelationGraphDataError for malformed data or unresolved edges. */
export function normalizeRelationGraph(input: unknown): RelationGraphModel {
	const nodes = new Map<string, RelationGraphNode>(),
		edges = new Map<string, RelationGraphRelation>(),
		edgePaths = new Map<string, IssuePath>();
	for (const [index, record] of records(input).entries()) {
		const path: IssuePath = ['rows', index];
		if (!object(record)) return invalid(path, 'type', { expected: 'object' });
		columns(Object.keys(record), path);
		const id = key(record.id, [...path, 'id']),
			name = text(record.name, [...path, 'name']),
			previous = nodes.get(id);
		const color = record.color == null ? undefined : text(record.color, [...path, 'color']);
		if (color && !/^#[0-9a-f]{6}$/i.test(color)) return invalid([...path, 'color'], 'invalidColor', { value: color });
		if (previous && (previous.name !== name || (previous.color && color && previous.color !== color)))
			return invalid(path, 'conflictingNode', { id });
		const data = { ...previous?.data, ...additionalData(record, protocolColumns) };
		const chosen = color ?? previous?.color;
		nodes.set(id, { id, name, data, ...(chosen ? { color: chosen } : {}) });
		if (record.related_id === null) {
			if (record.relation_type !== null) return invalid([...path, 'relation_type'], 'relationTypeMismatch');
			continue;
		}
		const target = key(record.related_id, [...path, 'related_id']),
			type = text(record.relation_type, [...path, 'relation_type']);
		const edgeKey = relationGraphRelationKey(id, target, type);
		if (edges.has(edgeKey)) return invalid(path, 'duplicateRelation', { key: edgeKey });
		edges.set(edgeKey, {
			key: edgeKey,
			source: id,
			target,
			type,
			data: additionalData(record, protocolColumns),
		});
		edgePaths.set(edgeKey, [...path, 'related_id']);
	}
	for (const edge of edges.values())
		if (!nodes.has(edge.target)) return invalid(edgePaths.get(edge.key)!, 'undeclaredTarget', { target: edge.target });
	return { nodes: [...nodes.values()], relations: [...edges.values()] };
}
