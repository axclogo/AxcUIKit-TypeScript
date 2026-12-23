import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import type { ReportEvidence } from '@axclogo/eval';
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
	assert.equal(run('containsAny', ['x'], { title: '' }), false, 'an empty string never contains a word');
});

test('simulation evidence uses succeeded/failed and callback errors propagate', () => {
	const condition = { combinator: 'and', not: false, rules: [{ field: 'f', operator: '>=', value: 1 }] };
	const catalog = { fields: [fields.number] };
	const snapshots: ReportEvidence[] = [];
	evaluator.simulateCondition(condition, catalog, { f: 2 }, false, (evidence: ReportEvidence) =>
		snapshots.push(evidence),
	);
	assert.equal(snapshots[0].kind, 'condition');
	assert.equal(snapshots[0].outcome.status, 'succeeded');
	assert.throws(() =>
		evaluator.simulateCondition(condition, catalog, {}, false, (evidence: ReportEvidence) => snapshots.push(evidence)),
	);
	const failure = snapshots[1].outcome;
	assert.equal(failure.status, 'failed');
	if (
		failure.status !== 'failed' ||
		failure.error === null ||
		typeof failure.error !== 'object' ||
		Array.isArray(failure.error)
	)
		throw new TypeError('Expected structured evidence error');
	assert.equal(failure.error.kind, 'recordType');
	const cause = new Error('evidence failed');
	assert.throws(
		() =>
			evaluator.simulateCondition(condition, catalog, { f: 2 }, false, () => {
				throw cause;
			}),
		(error) => error === cause,
	);
});

test('conditionFields returns depth-first unique fields and reference targets regardless of short circuiting', () => {
	const condition = {
		combinator: 'and',
		not: false,
		rules: [
			{ field: 'f', operator: 'containsAny', value: ['a'] },
			{ field: 'g', operator: '>=', valueSource: 'field', value: 'threshold' },
			{ field: 'f', operator: 'notNull', value: null },
		],
	};
	const catalog = {
		fields: [
			{ name: 'f', label: 'Text', dataType: 'string' as const },
			{
				name: 'g',
				label: 'Number',
				dataType: 'number' as const,
				valueSources: ['value', 'field'] as Array<'value' | 'field'>,
			},
			{ name: 'threshold', label: 'Threshold', dataType: 'number' as const },
		],
	};
	assert.deepEqual(evaluator.conditionFields(condition, catalog, false), ['f', 'g', 'threshold']);
	assert.deepEqual(evaluator.conditionFields({ combinator: 'and', not: false, rules: [] }, catalog, true), []);
	assert.throws(() => evaluator.conditionFields({ combinator: 'and', not: false, rules: [] }, catalog, false));
	assert.throws(() => evaluator.conditionFields(condition, { fields: [] }, false));
});
