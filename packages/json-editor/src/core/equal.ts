import type { JsonValue } from './types.js';

/** Compares finite JSON values without depending on object key order. */
export function jsonEqual(left: JsonValue, right: JsonValue): boolean {
	if (left === right) return true;
	if (left === null || right === null || typeof left !== 'object' || typeof right !== 'object') return false;
	if (Array.isArray(left)) {
		return (
			Array.isArray(right) && left.length === right.length && left.every((item, index) => jsonEqual(item, right[index]))
		);
	}
	if (Array.isArray(right)) return false;
	const keys = Object.keys(left);
	return (
		keys.length === Object.keys(right).length &&
		keys.every((key) => Object.hasOwn(right, key) && jsonEqual(left[key], right[key]))
	);
}
