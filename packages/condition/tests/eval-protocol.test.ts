import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { test } from 'node:test';
import { evaluator } from '../../../tests/setup/eval.js';
import {
	conditionCatalogForEval,
	operatorsFor,
	type ConditionField,
	type ConditionOperator,
} from '../src/core/index.js';
/** AxcEval's frozen built-in operator table, keyed by data type. */
const table = createRequire(import.meta.url)('@axclogo/eval/operators.json') as Record<string, ConditionOperator[]>;
// Eval keys a field shape by data type; arrays with an option list and typed arrays have their own keys.
const fields: Record<string, ConditionField | null> = {
	string: { name: 'f', label: 'F', dataType: 'string' },
	number: { name: 'f', label: 'F', dataType: 'number' },
	date: { name: 'f', label: 'F', dataType: 'date' },
	datetime: { name: 'f', label: 'F', dataType: 'datetime' },
	boolean: { name: 'f', label: 'F', dataType: 'boolean' },
	enum: { name: 'f', label: 'F', dataType: 'enum', options: [{ value: 'a', label: 'A' }] },
	array: { name: 'f', label: 'F', dataType: 'array' },
	arrayWithValues: { name: 'f', label: 'F', dataType: 'array', options: [{ value: 'a', label: 'A' }] },
	object: { name: 'f', label: 'F', dataType: 'object' },
	// UIKit has no editor for typed arrays (objects with a value property); the type stays Eval-only.
	typedArray: null,
};
test('the Eval boundary maps options to values without changing the public field', () => {
	const field: ConditionField = {
		name: 'kind',
		label: 'Kind',
		dataType: 'enum',
		options: [{ value: 'a', label: 'A' }],
	};
	const adapted = conditionCatalogForEval({ fields: [field] }).fields[0] as unknown as Record<string, unknown>;
	assert.equal(Object.hasOwn(field, 'values'), false);
	assert.equal(Object.hasOwn(field, 'options'), true);
	assert.equal(Object.hasOwn(adapted, 'options'), false);
	assert.deepEqual(adapted.values, field.options);
});

test('every built-in operator list matches the AxcEval operator table in name, order and value shape', () => {
	assert.deepEqual(Object.keys(table).sort(), Object.keys(fields).sort(), 'a new Eval data type needs a decision here');
	for (const [type, field] of Object.entries(fields)) {
		if (!field) continue;
		assert.deepEqual(operatorsFor(field), table[type], type);
		// Eval also reports each operator's optional label (null for built-ins).
		const resolved = (
			evaluator.operatorsFor(conditionCatalogForEval({ fields: [field] }).fields[0]) as ConditionOperator[]
		).map(({ name, valueShape }) => ({
			name,
			valueShape,
		}));
		assert.deepEqual(resolved, table[type], 'Eval resolves ' + type + ' the same way');
	}
});
test('Eval accepts a UIKit catalog as is, including host operators with labels', () => {
	const catalog = {
		fields: [
			{ name: 'title', label: '标题' },
			{
				name: 'distance',
				label: '距离',
				dataType: 'number' as const,
				operators: [{ name: '>', valueShape: 'scalar' as const, label: '远于' }],
			},
		],
	};
	evaluator.validateCatalog(catalog);
	const run = (operator: string, value: unknown, record: Record<string, unknown> = { title: 'Hello World' }) =>
		(
			evaluator.simulateCondition(
				{ combinator: 'and', not: false, rules: [{ field: 'title', operator, value }] },
				catalog,
				record,
				false,
			) as { matched: boolean }
		).matched;
	assert.equal(run('containsAny', ['zzz', 'WORLD']), true, 'case-insensitive substring');
	assert.equal(run('containsAny', ['zzz']), false);
	assert.equal(run('containsAll', ['hello', 'world']), true);
	assert.equal(run('containsAll', ['hello', 'zzz']), false);
	assert.equal(run('containsAny', ['a'], { title: null }), false, 'a null value never contains a word');
	assert.throws(() => run('containsAny', []), 'an empty word list is invalid');
	assert.throws(() => run('containsAny', 'a'), 'a single string is not a word list');
	assert.throws(() => run('isZero', null), 'operators outside the field list are rejected');
});
