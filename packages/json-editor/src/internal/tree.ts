import type { JsonFieldDefinition, JsonObject, JsonValue, JsonValueType } from '../core/index.js';
import { jsonEqual } from '../core/equal.js';

type DraftValue =
	| { type: 'array' | 'object'; children: Node[] }
	| { type: 'string' | 'number'; text: string }
	| { type: 'boolean'; value: boolean }
	| { type: 'null' };

interface Origin {
	key: string;
	value: JsonValue;
}

export interface Node {
	id: number;
	key: string | undefined;
	draft: DraftValue;
	expanded: boolean;
	origin?: Origin;
	fieldName?: string;
}

let lastId = 0;

export function newId(): number {
	return ++lastId;
}

export function equal(left: JsonValue, right: JsonValue): boolean {
	if (Object.is(left, right)) return true;
	if (left === 0 && right === 0) return false;
	return jsonEqual(left, right);
}

const initialValues = { string: '', number: 0, boolean: false, null: null, array: [], object: {} };

export function initialValue(type: JsonValueType): JsonValue {
	return initialValues[type];
}

export function toDraft(value: JsonValue): DraftValue {
	if (value === null) return { type: 'null' };
	if (Array.isArray(value))
		return { type: 'array', children: value.map((item, index) => fromValue(String(index), item)) };
	if (typeof value === 'object')
		return { type: 'object', children: Object.entries(value).map(([key, item]) => fromValue(key, item)) };
	if (typeof value === 'string') return { type: 'string', text: value };
	if (typeof value === 'number') return { type: 'number', text: Object.is(value, -0) ? '-0' : String(value) };
	return { type: 'boolean', value };
}

export function newNode(key: string | undefined, value: JsonValue): Node {
	return { id: newId(), key, draft: toDraft(value), expanded: true };
}

function fromValue(key: string, value: JsonValue): Node {
	return { ...newNode(key, value), origin: { key, value } };
}

export function reconcileNode(old: Node | undefined, key: string, value: JsonValue): Node {
	if (!old) return fromValue(key, value);
	const origin = { key, value };
	if (old.origin && equal(old.origin.value, value)) return { ...old, origin };
	const draft = old.draft;
	if (draft.type === 'array' && Array.isArray(value)) {
		return { ...old, key, origin, draft: { ...draft, children: reconcileArray(draft.children, value) } };
	}
	if (draft.type === 'object' && value !== null && typeof value === 'object' && !Array.isArray(value)) {
		return { ...old, key, origin, draft: { ...draft, children: reconcileObject(draft.children, value) } };
	}
	return { ...old, key, origin, draft: toDraft(value) };
}

function reconcileArray(previous: Node[], value: JsonValue[]) {
	const byIndex = new Map(previous.map((node) => [node.origin?.key, node]));
	const matched = new Set<number>();
	const matches = value.map((item, index) => {
		const node = byIndex.get(String(index));
		if (node?.origin && equal(node.origin.value, item)) {
			matched.add(node.id);
			return node;
		}
		return undefined;
	});
	// First preserve entries that shifted after an external insert or removal, then reuse changed positions.
	for (const [index, item] of value.entries()) {
		if (matches[index]) continue;
		const node = previous.find(
			(candidate) => candidate.origin && !matched.has(candidate.id) && equal(candidate.origin.value, item),
		);
		if (node) {
			matches[index] = node;
			matched.add(node.id);
		}
	}
	return value.map((item, index) => {
		const key = String(index);
		const byPosition = byIndex.get(key);
		const old = matches[index] ?? (byPosition && !matched.has(byPosition.id) ? byPosition : undefined);
		return reconcileNode(old, key, item);
	});
}

function reconcileObject(previous: Node[], value: JsonObject): Node[] {
	const byKey = new Map(previous.map((node) => [node.origin?.key, node]));
	return [
		...Object.entries(value).map(([key, item]) => reconcileNode(byKey.get(key), key, item)),
		...previous.filter(
			(node) => !node.origin && (node.fieldName === undefined || !Object.hasOwn(value, node.fieldName)),
		),
	];
}

const numericPattern = /^-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?$/;

export function isValidNumber(text: string) {
	return numericPattern.test(text) && Number.isFinite(Number(text));
}

export function readDraft(draft: Node['draft']): JsonValue {
	switch (draft.type) {
		case 'object':
			return readObject(draft.children);
		case 'array':
			return draft.children.map((child) => readDraft(child.draft));
		case 'number':
			return Number(draft.text);
		case 'string':
			return draft.text;
		case 'null':
			return null;
		case 'boolean':
			return draft.value;
	}
}

function readObject(nodes: Node[]): JsonObject {
	return Object.fromEntries(
		nodes.flatMap((node) => (node.key === undefined ? [] : [[node.key, readDraft(node.draft)]])),
	);
}

export function duplicates(nodes: Node[]) {
	const seen = new Set<string>();
	const repeated = new Set<string>();
	for (const { key } of nodes) {
		if (key === undefined) continue;
		if (seen.has(key)) repeated.add(key);
		seen.add(key);
	}
	return repeated;
}

export interface DraftConstraintIssue {
	code: 'minimum' | 'maximum' | 'minItems' | 'maxItems';
	limit: number;
}

export function constraintIssue(
	draft: Node['draft'],
	field: JsonFieldDefinition | undefined,
): DraftConstraintIssue | undefined {
	if (!field) return undefined;
	if (draft.type === 'number' && isValidNumber(draft.text)) {
		const value = Number(draft.text);
		if (field.minimum !== undefined && value < field.minimum) return { code: 'minimum', limit: field.minimum };
		if (field.maximum !== undefined && value > field.maximum) return { code: 'maximum', limit: field.maximum };
	}
	if (draft.type === 'array') {
		if (field.minItems !== undefined && draft.children.length < field.minItems)
			return { code: 'minItems', limit: field.minItems };
		if (field.maxItems !== undefined && draft.children.length > field.maxItems)
			return { code: 'maxItems', limit: field.maxItems };
	}
	return undefined;
}

export function validDraft(draft: Node['draft'], field?: JsonFieldDefinition): boolean {
	if (constraintIssue(draft, field)) return false;
	if (draft.type === 'object') return validObject(draft.children, field);
	if (draft.type === 'array') return draft.children.every((child) => validDraft(child.draft, field?.items));
	return draft.type !== 'number' || isValidNumber(draft.text);
}

function validObject(nodes: Node[], field?: JsonFieldDefinition) {
	return (
		!duplicates(nodes).size &&
		nodes.every((node) => {
			if (node.key === undefined) return !node.origin;
			const name = node.origin?.key ?? node.fieldName ?? node.key;
			const childField =
				field?.fields?.find((child) => child.name === name) ??
				(typeof field?.additionalProperties === 'object' ? field.additionalProperties : undefined);
			return validDraft(node.draft, childField);
		})
	);
}

function markOrigin(node: Node, key: string, value: JsonValue): Node {
	const origin = { key, value };
	if (node.draft.type === 'array') {
		const values = value as JsonValue[];
		const children = node.draft.children.map((child, index) => markOrigin(child, String(index), values[index]));
		return { ...node, origin, draft: { ...node.draft, children } };
	}
	if (node.draft.type === 'object') {
		return {
			...node,
			origin,
			draft: { ...node.draft, children: markObject(node.draft.children, value as JsonObject) },
		};
	}
	return { ...node, origin };
}

function markObject(nodes: Node[], value: JsonObject) {
	return nodes.map((node) => (node.key === undefined ? node : markOrigin(node, node.key, value[node.key])));
}

export function commit(node: Node) {
	if (!validDraft(node.draft)) return undefined;
	const value = readDraft(node.draft);
	return { value, node: markOrigin(node, '', value) };
}

export function declaredType(field: JsonFieldDefinition): JsonValueType {
	return field.multiple
		? 'array'
		: field.dataType === 'file'
			? 'string'
			: (field.dataType ?? (field.fields ? 'object' : field.items ? 'array' : 'string'));
}

/**
 * Value type an option field emits: `array` for multiple selection, otherwise the JSON type all option values
 * share. Mixed option types have no single type and return undefined, so the row shows the selected value's type.
 */
export function optionValueType(field: JsonFieldDefinition & { options: readonly { value: JsonValue }[] }) {
	if (field.multiple) return 'array';
	const types = new Set(field.options.map((option) => toDraft(option.value).type));
	return types.size === 1 ? [...types][0] : undefined;
}
export function newFieldValue(field: JsonFieldDefinition) {
	return field.default === undefined ? initialValue(declaredType(field)) : field.default;
}
