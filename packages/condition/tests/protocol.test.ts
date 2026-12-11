import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { Ajv2020 } from 'ajv/dist/2020.js';
import {
	ConditionValidationError,
	conditionAssistRequest,
	conditionSchema,
	formatIssue,
	parseCondition,
	parseConditionResult,
	validateCondition,
	type ConditionCatalog,
	type ConditionOptions,
	type ConditionIssue,
	type ConditionIssueCode,
} from '../src/core/index.js';

interface Fixture {
	catalog: ConditionCatalog;
	cases: Array<{
		name: string;
		catalog?: Partial<ConditionCatalog>;
		options?: ConditionOptions;
		value: unknown;
		issues: ConditionIssue[];
	}>;
}
const read = <T>(name: string): T =>
	JSON.parse(readFileSync(new URL(`../protocol/${name}`, import.meta.url), 'utf8')) as T;
const conditions = read<Fixture>('condition.fixtures.json');
const codes = read<string[]>('issue-codes.json');
const ajv = new Ajv2020({ strict: true, allowUnionTypes: true, validateFormats: false });

/** One sample issue per code, with params, so every message runs. */
const samples: { [C in ConditionIssueCode]: ConditionIssue & { code: C } } = {
	type: { code: 'type', path: [], params: { expected: 'number' } },
	unknownKey: { code: 'unknownKey', path: ['id'], params: { key: 'id' } },
	required: { code: 'required', path: [] },
	empty: { code: 'empty', path: [] },
	duplicate: { code: 'duplicate', path: [], params: { value: 'v' } },
	combinator: { code: 'combinator', path: [] },
	tooDeep: { code: 'tooDeep', path: [], params: { max: 3 } },
	negationDisabled: { code: 'negationDisabled', path: [] },
	unknownField: { code: 'unknownField', path: [], params: { field: 'f' } },
	unknownOperator: { code: 'unknownOperator', path: [], params: { operator: 'o' } },
	fieldRefInvalid: { code: 'fieldRefInvalid', path: [] },
	fieldRefRequired: { code: 'fieldRefRequired', path: [] },
	rangeLength: { code: 'rangeLength', path: [] },
	rangeOrder: { code: 'rangeOrder', path: [] },
	option: { code: 'option', path: [], params: { value: 'v' } },
	date: { code: 'date', path: [] },
	datetime: { code: 'datetime', path: [] },
	regex: { code: 'regex', path: [] },
};
test('issue codes are frozen: same set and order in protocol/issue-codes.json and the samples', () => {
	assert.deepEqual(Object.keys(samples), codes);
});
test('every issue code has a Chinese message that shows its params', () => {
	for (const issue of Object.values(samples)) {
		const message = formatIssue(issue);
		assert.match(message, /[\u4e00-\u9fff]/, issue.code);
		if (issue.code !== 'type')
			for (const param of Object.values(issue.params ?? {})) assert.ok(message.includes(String(param)), issue.code);
	}
	assert.equal(formatIssue(samples.type), '必须是数字');
	assert.equal(formatIssue(samples.tooDeep), '条件组最多嵌套 3 层');
});
test('every issue code is pinned by at least one fixture', () => {
	const seen = new Set<string>(conditions.cases.flatMap((c) => c.issues.map((issue) => issue.code)));
	assert.deepEqual(
		codes.filter((code) => !seen.has(code)),
		[],
	);
});

for (const fixture of conditions.cases)
	test(`condition fixture: ${fixture.name}`, () => {
		const catalog = { ...conditions.catalog, ...fixture.catalog };
		assert.deepEqual(validateCondition(fixture.value, catalog, fixture.options), fixture.issues);
		if (fixture.issues.length)
			assert.throws(
				() => parseCondition(fixture.value, catalog, fixture.options),
				(error) =>
					error instanceof ConditionValidationError && assert.deepEqual(error.issues, fixture.issues) === undefined,
			);
		else assert.equal(parseCondition(fixture.value, catalog, fixture.options), fixture.value);
		if (!fixture.issues.length && !fixture.options?.allowEmpty)
			assert.equal(ajv.validate(conditionSchema(catalog), fixture.value), true, 'valid cases also pass the schema');
	});
test('model candidates throw structured issues and prefix value paths', () => {
	const catalog: ConditionCatalog = { fields: [{ name: 'count', label: 'Count', dataType: 'number' }] };
	for (const [input, issues] of [
		[
			{
				explanation: 'e',
				value: { combinator: 'and', not: false, rules: [{ field: 'count', operator: '=', value: 'x' }] },
			},
			[{ code: 'type', path: ['value', 'rules', 0, 'value'], params: { expected: 'number' } }],
		],
		['not json', [{ code: 'type', path: [], params: { expected: 'object' } }]],
	] as const)
		assert.throws(
			() => parseConditionResult(input, catalog),
			(error) => error instanceof ConditionValidationError && assert.deepEqual(error.issues, issues) === undefined,
		);
});

test('assist prompts are Chinese, list only enabled fields and mention a disabled negation', () => {
	const catalog: ConditionCatalog = {
		fields: [
			{ name: 'on', label: '启用' },
			{ name: 'off', label: '停用', disabled: true },
		],
		allowNot: false,
		maxLevels: 2,
	};
	const current = { combinator: 'and' as const, not: false, rules: [] };
	const { prompt, response_schema, model } = conditionAssistRequest({
		model: 'm',
		requirement: '只要启用的',
		current,
		catalog,
	});
	assert.equal(model, 'm');
	assert.ok(prompt.includes('用户需求：只要启用的') && prompt.includes('最大组层数：2'));
	assert.ok(prompt.includes('不支持条件组取反，not 必须为 false。'));
	assert.ok(prompt.includes('"on"') && !prompt.includes('"off"'));
	assert.ok(response_schema.$defs);
	const allowed = conditionAssistRequest({
		model: 'm',
		requirement: 'x',
		current,
		catalog: { fields: catalog.fields },
	});
	assert.ok(!allowed.prompt.includes('不支持条件组取反'));
	assert.throws(
		() => conditionAssistRequest({ model: ' ', requirement: '', current, catalog }),
		(error) =>
			error instanceof ConditionValidationError &&
			error.issues.map((issue) => issue.path[0]).join() === 'model,requirement',
	);
});
