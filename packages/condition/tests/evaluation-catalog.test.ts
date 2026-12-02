import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { evaluationCatalog, operatorsFor, validateCondition, type ConditionField } from '../src/core/index.js';
const names = (field: ConditionField) => operatorsFor(field).map((operator) => operator.name);
test('text fields and free-text arrays offer containsAny and containsAll as word lists', () => {
	for (const field of [
		{ name: 'title', label: 'T' },
		{ name: 'tags', label: 'G', dataType: 'array' },
	] as ConditionField[]) {
		const all = operatorsFor(field);
		assert.deepEqual(
			all.filter((operator) => operator.name.startsWith('containsA')),
			[
				{ name: 'containsAny', valueShape: 'list' },
				{ name: 'containsAll', valueShape: 'list' },
			],
		);
		assert.deepEqual(
			validateCondition(
				{ combinator: 'and', not: false, rules: [{ field: field.name, operator: 'containsAll', value: ['a', 'b'] }] },
				{ fields: [field] },
			),
			[],
		);
		assert.deepEqual(
			validateCondition(
				{ combinator: 'and', not: false, rules: [{ field: field.name, operator: 'containsAny', value: 'a' }] },
				{ fields: [field] },
			).map((issue) => issue.code),
			['type'],
		);
	}
	assert.ok(
		!names({ name: 'o', label: 'O', dataType: 'array', values: [{ value: 'a', label: 'A' }] }).includes('containsAny'),
	);
});
test('evaluationCatalog resolves operators, strips labels and leaves the input untouched', () => {
	const custom: ConditionField = {
		name: 'c',
		label: 'C',
		operators: [{ name: 'near', valueShape: 'range', label: 'Near' }],
	};
	const catalog = { fields: [{ name: 'title', label: 'T' } as ConditionField, custom], maxLevels: 3 };
	const result = evaluationCatalog(catalog);
	assert.equal(result.maxLevels, 3);
	assert.deepEqual(result.fields[1].operators, [{ name: 'near', valueShape: 'range' }]);
	assert.ok(result.fields[0].operators?.some((operator) => operator.name === 'containsAny'));
	assert.equal(catalog.fields[0].operators, undefined);
	assert.equal(custom.operators?.[0].label, 'Near');
});
const wasm = new URL('../../../demo/dist/eval/axc_eval_wasm_bg.wasm', import.meta.url);
test(
	'the real Eval wasm evaluates string containsAny and containsAll case-insensitively',
	{ skip: !existsSync(wasm) },
	async () => {
		const evalApi = (await import(new URL('../../../demo/dist/eval/axc_eval_wasm.js', import.meta.url).href)) as {
			initSync: (input: { module: Buffer }) => unknown;
			simulateCondition: (...args: unknown[]) => { matched: boolean };
		};
		evalApi.initSync({ module: readFileSync(wasm) });
		const field: ConditionField = { name: 'title', label: 'T' };
		const run = (operator: string, words: string[], catalog = evaluationCatalog({ fields: [field] })) =>
			evalApi.simulateCondition(
				{ combinator: 'and', not: false, rules: [{ field: 'title', operator, value: words }] },
				catalog,
				{ title: 'Hello World' },
				false,
			).matched;
		assert.equal(run('containsAny', ['zzz', 'WORLD']), true);
		assert.equal(run('containsAny', ['zzz']), false);
		assert.equal(run('containsAll', ['hello', 'world']), true);
		assert.equal(run('containsAll', ['hello', 'zzz']), false);
		assert.throws(() => run('containsAny', ['a'], { fields: [field] }), 'the raw catalog is rejected by Eval');
	},
);

test('object fields offer only the emptiness operators', () => {
	assert.deepEqual(operatorsFor({ name: 'meta', label: 'Meta', dataType: 'object' }), [
		{ name: 'null', valueShape: 'none' },
		{ name: 'notNull', valueShape: 'none' },
	]);
});
