import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { UIKitError } from '@axclogo/uikit/shared';
import { test } from 'node:test';
import {
	JsonConfigurationError,
	JsonValidationError,
	jsonSchemaToField,
	parseJsonValue,
	parseJsonContent,
	type JsonIssue,
	type JsonValue,
} from '../src/core';
import { words } from '../src/core/locales';

function schemaIssue(schema: unknown, issue: JsonIssue) {
	assert.throws(
		() => jsonSchemaToField(schema),
		(error) => {
			assert.ok(error instanceof UIKitError);
			assert.ok(error instanceof JsonConfigurationError);
			assert.deepEqual(error.issues, [issue]);
			assert.match(error.message, new RegExp(issue.code));
			assert.ok(words.issues[issue.code]);
			return true;
		},
	);
}

test('all JSON roots preserve values and identity, while non-JSON roots have structured issues', () => {
	const values: JsonValue[] = [{}, [], '', 'text', 0, -0, 12, false, true, null];
	for (const value of values) {
		assert.equal(parseJsonValue(value), value);
		assert.equal(parseJsonContent({ kind: 'value', value }), value);
		assert.deepEqual(
			parseJsonContent({ kind: 'text', text: Object.is(value, -0) ? '-0' : JSON.stringify(value) }),
			value,
		);
	}
	const cycle: unknown[] = [];
	cycle.push(cycle);
	for (const value of [undefined, NaN, Infinity, 1n, () => 0, Symbol(), new Date(), cycle]) {
		assert.throws(
			() => parseJsonValue(value),
			(error) => {
				assert.ok(error instanceof JsonValidationError);
				assert.deepEqual(error.issues, [{ code: 'invalidValue', path: value === cycle ? [0] : [] }]);
				return true;
			},
		);
	}
});

test('schema conversion recursively maps object, array, required, defaults, all enum values and annotations', () => {
	const schema = {
		$schema: 'https://json-schema.org/draft/2020-12/schema',
		type: 'object',
		title: 'Request',
		description: 'Request body',
		additionalProperties: false,
		required: ['records', 'undeclared'],
		properties: {
			records: {
				type: 'array',
				minItems: 1,
				maxItems: 3,
				items: {
					type: 'object',
					required: ['date'],
					properties: {
						date: { type: 'string', title: 'Date', description: 'Calendar day', format: 'date', default: '2026-11-25' },
						time: { type: 'string', format: 'date-time' },
						choice: { enum: [null, false, 0, '', { x: 1 }, [2]] },
					},
					additionalProperties: { type: 'integer', default: 2, minimum: 0, maximum: 10 },
				},
			},
		},
	};
	const before = structuredClone(schema);
	assert.deepEqual(jsonSchemaToField(schema), {
		dataType: 'object',
		label: 'Request',
		description: 'Request body',
		additionalProperties: false,
		fields: [
			{
				name: 'records',
				dataType: 'array',
				required: true,
				minItems: 1,
				maxItems: 3,
				items: {
					dataType: 'object',
					fields: [
						{
							name: 'date',
							dataType: 'string',
							label: 'Date',
							description: 'Calendar day',
							format: 'date',
							default: '2026-11-25',
							required: true,
						},
						{ name: 'time', dataType: 'string', format: 'date-time' },
						{ name: 'choice', options: [null, false, 0, '', { x: 1 }, [2]].map((value) => ({ value })) },
					],
					additionalProperties: { dataType: 'number', default: 2, minimum: 0, maximum: 10 },
				},
			},
			{ name: 'undeclared', required: true },
		],
	});
	assert.deepEqual(schema, before);
	assert.deepEqual(jsonSchemaToField(true), {});
	assert.deepEqual(jsonSchemaToField({}), {});
	assert.deepEqual(jsonSchemaToField({ description: '' }), { description: '' });
	assert.deepEqual(jsonSchemaToField({ type: 'number', default: 'host validates this' }), {
		dataType: 'number',
		default: 'host validates this',
	});
	assert.deepEqual(jsonSchemaToField({ additionalProperties: { type: 'boolean' }, required: ['x'] }), {
		additionalProperties: { dataType: 'boolean' },
		fields: [{ name: 'x', dataType: 'boolean', required: true }],
	});
	assert.deepEqual(
		jsonSchemaToField({ properties: { ['__proto__']: true, '': { type: 'null' } }, additionalProperties: true }),
		{
			fields: [{ name: '__proto__' }, { name: '', dataType: 'null' }],
			additionalProperties: true,
		},
	);
});

test('schema conversion preserves inclusive numeric and array length constraints at every level', () => {
	assert.deepEqual(jsonSchemaToField({ minimum: -1.5, maximum: 0 }), { minimum: -1.5, maximum: 0 });
	assert.deepEqual(
		jsonSchemaToField({
			type: 'array',
			minItems: 0,
			maxItems: 2,
			items: {
				type: 'array',
				minItems: 2,
				maxItems: 2,
				items: { type: 'integer', minimum: 1, maximum: 3 },
			},
		}),
		{
			dataType: 'array',
			minItems: 0,
			maxItems: 2,
			items: {
				dataType: 'array',
				minItems: 2,
				maxItems: 2,
				items: { dataType: 'number', minimum: 1, maximum: 3 },
			},
		},
	);
});

test('schema conversion resolves nested local references and applies reference siblings', () => {
	assert.deepEqual(
		jsonSchemaToField({
			$defs: {
				Id: { type: 'string', minLength: 3, description: 'Identifier' },
				Envelope: {
					type: 'object',
					properties: { id: { $ref: '#/$defs/Id', maxLength: 12 } },
					required: ['id'],
					additionalProperties: false,
				},
			},
			$ref: '#/$defs/Envelope',
			title: 'Request',
			description: 'Request body',
		}),
		{
			dataType: 'object',
			label: 'Request',
			description: 'Request body',
			additionalProperties: false,
			fields: [
				{
					name: 'id',
					dataType: 'string',
					description: 'Identifier；至少 3 个字符；最多 12 个字符',
					required: true,
				},
			],
		},
	);
	assert.deepEqual(
		jsonSchemaToField({
			$defs: { First: { $ref: '#/$defs/Second' }, Second: { type: 'integer', minimum: 1 } },
			properties: { value: { $ref: '#/$defs/First' } },
		}),
		{ fields: [{ name: 'value', dataType: 'number', minimum: 1 }] },
	);
	assert.deepEqual(jsonSchemaToField({ $defs: { 'a/b~c': { type: 'boolean' } }, $ref: '#/$defs/a~1b~0c' }), {
		dataType: 'boolean',
	});
	assert.deepEqual(jsonSchemaToField({ $defs: { 'a b': { type: 'number' } }, $ref: '#/$defs/a%20b' }), {
		dataType: 'number',
	});
	assert.deepEqual(jsonSchemaToField({ allOf: [{ type: 'string' }], $ref: '#/allOf/0' }), { dataType: 'string' });
});

test('schema conversion resolves local anchors used by nested candidate schemas', () => {
	const field = jsonSchemaToField({
		$defs: { value: { $anchor: 'value', type: 'integer', minimum: 1 } },
		type: 'object',
		properties: {
			output: { $ref: '#value' },
			completed_requirements: { type: 'array', items: { type: 'string' } },
		},
		required: ['output', 'completed_requirements'],
		additionalProperties: false,
	});
	assert.equal(field.fields?.[0]?.dataType, 'number');
	assert.equal(field.fields?.[0]?.minimum, 1);
	assert.equal(field.fields?.[0]?.required, true);
	assert.equal(field.fields?.[1]?.items?.dataType, 'string');
	assert.throws(() => jsonSchemaToField({ $ref: '#missing' }), JsonConfigurationError);
	assert.throws(
		() => jsonSchemaToField({ $defs: { first: { $anchor: 'same' }, second: { $anchor: 'same' } } }),
		JsonConfigurationError,
	);
	assert.throws(() => jsonSchemaToField({ $defs: { bad: { $anchor: 'bad anchor' } } }), JsonConfigurationError);
});

test('schema conversion keeps recursive references finite and visible', () => {
	const field = jsonSchemaToField({
		$defs: {
			Node: {
				type: 'object',
				properties: {
					value: { type: 'string' },
					next: { anyOf: [{ $ref: '#/$defs/Node' }, { type: 'null' }] },
				},
			},
		},
		$ref: '#/$defs/Node',
	});
	assert.equal(field.dataType, 'object');
	assert.match(field.fields?.[1]?.description ?? '', /递归引用/);
});

test('schema conversion merges nullable and tagged object unions conservatively', () => {
	assert.deepEqual(jsonSchemaToField({ anyOf: [{ type: 'string', minLength: 2 }, { type: 'null' }] }), {
		dataType: 'string',
		description: '允许 null；至少 2 个字符',
	});
	assert.deepEqual(jsonSchemaToField({ type: ['string', 'null'] }), { dataType: 'string', description: '允许 null' });
	assert.deepEqual(jsonSchemaToField({ anyOf: [{ const: null }, { type: 'string' }] }), {
		dataType: 'string',
		description: '允许 null',
	});
	assert.deepEqual(jsonSchemaToField({ type: ['string', 'number'] }), { description: '允许类型：字符串、数字' });
	assert.deepEqual(jsonSchemaToField({ anyOf: [{ enum: [{ x: 1 }] }, { enum: [[2]] }] }), {
		description: '允许类型：对象、数组',
		options: [{ value: { x: 1 } }, { value: [2] }],
	});
	assert.deepEqual(
		jsonSchemaToField({
			oneOf: [
				{
					type: 'object',
					properties: { kind: { const: 'text' }, text: { type: 'string', minLength: 1 } },
					required: ['kind', 'text'],
					additionalProperties: false,
				},
				{
					type: 'object',
					properties: { kind: { const: 'count' }, count: { type: 'integer', minimum: 0 } },
					required: ['kind', 'count'],
					additionalProperties: false,
				},
			],
			discriminator: { propertyName: 'kind' },
		}),
		{
			dataType: 'object',
			description: '鉴别器：{"propertyName":"kind"}；oneOf 仅合并展示，不校验恰好匹配一个分支',
			additionalProperties: false,
			fields: [
				{ name: 'kind', dataType: 'string', options: [{ value: 'text' }, { value: 'count' }], required: true },
				{ name: 'text', dataType: 'string', description: '至少 1 个字符' },
				{ name: 'count', dataType: 'number', minimum: 0 },
			],
		},
	);
	assert.deepEqual(jsonSchemaToField({ discriminator: { propertyName: 'kind', mapping: { text: '#/$defs/Text' } } }), {
		description: '鉴别器：{"propertyName":"kind","mapping":{"text":"#/$defs/Text"}}',
	});
});

test('schema conversion applies allOf intersections and preserves const and not semantics visibly', () => {
	assert.deepEqual(
		jsonSchemaToField({
			$defs: {
				Base: { type: 'object', properties: { id: { type: 'string' } }, required: ['id'] },
				Enabled: { type: 'object', properties: { enabled: { type: 'boolean' } }, required: ['enabled'] },
			},
			allOf: [
				{ $ref: '#/$defs/Base' },
				{ $ref: '#/$defs/Enabled' },
				{ type: 'object', properties: { count: { type: 'number', minimum: 0 } }, required: ['count'] },
			],
		}),
		{
			dataType: 'object',
			fields: [
				{ name: 'id', dataType: 'string', required: true },
				{ name: 'enabled', dataType: 'boolean', required: true },
				{ name: 'count', dataType: 'number', minimum: 0, required: true },
			],
		},
	);
	assert.deepEqual(
		jsonSchemaToField({
			allOf: [
				{ type: 'number', minimum: 0, maximum: 10 },
				{ minimum: 2, maximum: 8 },
			],
		}),
		{
			dataType: 'number',
			minimum: 2,
			maximum: 8,
		},
	);
	assert.deepEqual(jsonSchemaToField({ allOf: [{ enum: ['a', 'b'] }, { enum: ['b', 'c'] }] }), {
		options: [{ value: 'b' }],
	});
	assert.deepEqual(jsonSchemaToField({ const: 'only' }), { options: [{ value: 'only' }] });
	assert.deepEqual(jsonSchemaToField({ enum: ['a', 'b'], const: 'b' }), { options: [{ value: 'b' }] });
	assert.deepEqual(jsonSchemaToField({ not: { type: 'string', minLength: 2 } }), {
		description: '不得匹配 schema：{"type":"string","minLength":2}',
	});
	assert.deepEqual(jsonSchemaToField({ not: {} }), { description: '不得匹配任意值' });
	assert.deepEqual(jsonSchemaToField({ not: true }), { description: '不得匹配任意值' });
	assert.deepEqual(jsonSchemaToField({ not: false }), { description: '不得匹配 schema：false' });
});

test('schema conversion intersects closed allOf object properties and rejects impossible requirements', () => {
	const field = jsonSchemaToField({
		allOf: [
			{ type: 'object', properties: { id: { type: 'string' } }, required: ['id'], additionalProperties: false },
			{ type: 'object', properties: { id: { type: 'string', minLength: 1 }, enabled: { type: 'boolean' } } },
		],
	});
	assert.deepEqual(field, {
		dataType: 'object',
		additionalProperties: false,
		fields: [{ name: 'id', dataType: 'string', description: '至少 1 个字符', required: true }],
	});
	assert.throws(
		() =>
			jsonSchemaToField({
				allOf: [
					{ type: 'object', properties: { id: { type: 'string' } }, additionalProperties: false },
					{ type: 'object', properties: { enabled: { type: 'boolean' } }, required: ['enabled'] },
				],
			}),
		JsonConfigurationError,
	);
});

test('schema conversion keeps nested type sets through composition and ignores inert branch keywords', () => {
	const conflict = jsonSchemaToField({
		allOf: [
			{ type: 'object', properties: { value: { type: ['string', 'number'] } } },
			{ type: 'object', properties: { value: { type: 'boolean' } } },
		],
	});
	assert.equal(conflict.fields?.[0]?.dataType, undefined);
	assert.match(conflict.fields?.[0]?.description ?? '', /组合类型冲突/);
	const nullable = jsonSchemaToField({
		allOf: [
			{ type: 'object', properties: { value: { type: ['string', 'null'] } } },
			{ type: 'object', properties: { value: { type: ['number', 'null'] } } },
		],
	});
	assert.equal(nullable.fields?.[0]?.dataType, 'null');
	const mixed = jsonSchemaToField({
		anyOf: [{ type: 'object', additionalProperties: false }, { type: 'string' }],
	});
	assert.equal(mixed.dataType, undefined);
	assert.equal(mixed.additionalProperties, false);
	const enumNumber = jsonSchemaToField({
		anyOf: [
			{ enum: ['x'], minimum: 100 },
			{ type: 'number', minimum: 1 },
		],
	});
	assert.equal(enumNumber.minimum, 1);
	assert.doesNotMatch(enumNumber.description ?? '', /类型冲突/);
	assert.deepEqual(jsonSchemaToField({ allOf: [{ enum: ['x', 1] }, { type: 'integer' }] }), {
		dataType: 'number',
		options: [{ value: 1 }],
	});
	const impossible = jsonSchemaToField({ allOf: [{ const: 'x' }, { type: 'integer' }] });
	assert.deepEqual(impossible.options, []);
	assert.match(impossible.description ?? '', /组合类型冲突/);
	const enumArray = jsonSchemaToField({
		anyOf: [
			{ enum: ['x'], items: { type: 'number' }, minItems: 5 },
			{ type: 'array', items: { type: 'string' }, minItems: 1 },
		],
	});
	assert.equal(enumArray.minItems, 1);
	assert.equal(enumArray.items?.dataType, 'string');
});

test('schema conversion exposes oneOf overlap and validates pointers and patterns', () => {
	const overlap = jsonSchemaToField({ oneOf: [{ enum: ['a'] }, { enum: ['a'] }] });
	assert.deepEqual(overlap.options, []);
	assert.match(overlap.description ?? '', /oneOf 仅合并展示/);
	assert.match(overlap.description ?? '', /重叠选项已省略/);
	assert.deepEqual(jsonSchemaToField({ $defs: { Item: { type: 'string' } }, $ref: '#%2F$defs%2FItem' }), {
		dataType: 'string',
	});
	assert.throws(() => jsonSchemaToField({ type: 'string', pattern: '[' }), JsonConfigurationError);
});

test('schema conversion covers single-side enums and conflicting union annotations', () => {
	assert.deepEqual(jsonSchemaToField({ allOf: [{ enum: ['a', 'b'] }, { type: 'string' }] }), {
		dataType: 'string',
		options: [{ value: 'a' }, { value: 'b' }],
	});
	const defaults = jsonSchemaToField({
		anyOf: [
			{ type: 'number', default: 1 },
			{ type: 'number', default: 2 },
		],
	});
	assert.match(defaults.description ?? '', /anyOf 分支约束/);
	const formats = jsonSchemaToField({
		anyOf: [
			{ type: 'string', format: 'date' },
			{ type: 'string', format: 'date-time' },
		],
	});
	assert.match(formats.description ?? '', /anyOf 分支约束/);
	const descriptions = jsonSchemaToField({
		allOf: [{ type: 'string', description: '允许 null' }, { description: 'other' }],
	});
	assert.match(descriptions.description ?? '', /allOf 分支约束/);
});

test('schema conversion preserves conflicting composition constraints instead of choosing a misleading branch', () => {
	const intersection = jsonSchemaToField({
		allOf: [
			{
				type: 'string',
				default: 'first',
				format: 'date',
				enum: [{ a: 1 }, [2]],
				additionalProperties: { type: 'string' },
			},
			{
				type: 'number',
				default: 'second',
				format: 'date-time',
				enum: [[2], { a: 1 }],
				additionalProperties: { minLength: 1 },
			},
		],
	});
	assert.equal(intersection.dataType, undefined);
	assert.equal(intersection.default, undefined);
	assert.equal(intersection.format, undefined);
	assert.deepEqual(intersection.options, []);
	assert.match(intersection.description ?? '', /组合类型冲突/);
	assert.match(intersection.description ?? '', /allOf 分支约束/);
	assert.equal(intersection.additionalProperties, undefined);

	const union = jsonSchemaToField({
		anyOf: [
			{ type: 'array', minItems: 1, items: { type: 'string' }, description: 'first' },
			{ type: 'array', minItems: 2, description: 'second' },
		],
	});
	assert.equal(union.dataType, 'array');
	assert.equal(union.minItems, undefined);
	assert.equal(union.items, undefined);
	assert.match(union.description ?? '', /anyOf 分支约束/);
	assert.match(union.description ?? '', /first/);
	assert.match(union.description ?? '', /second/);

	const partialOptions = jsonSchemaToField({ anyOf: [{ enum: ['a'] }, { type: 'string' }] });
	assert.equal(partialOptions.options, undefined);
	assert.match(partialOptions.description ?? '', /anyOf 分支约束/);
	assert.deepEqual(
		jsonSchemaToField({ anyOf: [{ type: 'object', additionalProperties: false }, { type: 'object' }] }),
		{
			dataType: 'object',
			additionalProperties: true,
		},
	);
	const additionalUnion = jsonSchemaToField({
		anyOf: [
			{ type: 'object', additionalProperties: { type: 'string' } },
			{ type: 'object', additionalProperties: { type: 'number' } },
		],
	});
	assert.ok(typeof additionalUnion.additionalProperties === 'object');
	const closedOrSchema = jsonSchemaToField({
		anyOf: [
			{ type: 'object', additionalProperties: false },
			{ type: 'object', additionalProperties: { type: 'string' } },
		],
	});
	const closedAdditional = closedOrSchema.additionalProperties;
	assert.ok(typeof closedAdditional === 'object');
	assert.equal(closedAdditional.dataType, 'string');
	const itemUnion = jsonSchemaToField({
		anyOf: [
			{ type: 'array', items: { type: 'string' } },
			{ type: 'array', items: { minLength: 1 } },
		],
	});
	assert.ok(itemUnion.items);

	const nested = jsonSchemaToField({
		allOf: [
			{ type: 'object', properties: { value: { type: ['string', 'null'] } } },
			{ type: 'object', properties: { value: { type: 'string' } } },
		],
	});
	assert.equal(nested.fields?.[0]?.dataType, 'string');
	assert.equal(nested.fields?.[0]?.description, undefined);
});

test('schema conversion preserves validation-only keywords as description notes', () => {
	const field = jsonSchemaToField({
		type: 'object',
		minProperties: 1,
		maxProperties: 2,
		dependentRequired: { name: ['score'] },
		properties: {
			name: { type: 'string', minLength: 2, maxLength: 8, pattern: '^[a-z]+$' },
			score: { type: 'number', exclusiveMinimum: 0, exclusiveMaximum: 10, multipleOf: 0.5 },
			tags: { type: 'array', uniqueItems: true },
			link: { type: 'string', format: 'uri' },
		},
	});
	assert.equal(field.description, '至少 1 个属性；最多 2 个属性；依赖必填字段：{"name":["score"]}');
	assert.equal(field.fields?.[0]?.description, '至少 2 个字符；最多 8 个字符；匹配正则：^[a-z]+$');
	assert.equal(field.fields?.[1]?.description, '必须大于 0；必须小于 10；必须是 0.5 的整数倍');
	assert.equal(field.fields?.[2]?.description, '数组项不得重复');
	assert.equal(field.fields?.[3]?.description, '格式：uri');
});

const genericSchemas = JSON.parse(
	readFileSync(new URL('./fixtures/generic-schemas.json', import.meta.url), 'utf8'),
) as Record<string, unknown>;

test('generic schema fixtures cover nested references, unions, options and constraints', () => {
	const document = jsonSchemaToField(genericSchemas.document);
	assert.equal(document.dataType, 'object');
	assert.equal(document.additionalProperties, false);
	const id = document.fields?.find((field) => field.name === 'id');
	assert.equal(id?.dataType, 'string');
	assert.equal(id?.required, true);
	assert.equal(id?.description, '至少 1 个字符；最多 64 个字符');
	const entries = document.fields?.find((field) => field.name === 'entries');
	assert.equal(entries?.dataType, 'array');
	assert.equal(entries?.minItems, 1);
	assert.equal(entries?.maxItems, 3);
	assert.equal(entries?.items?.dataType, 'object');
	assert.equal(entries?.items?.additionalProperties, false);
	assert.equal(entries?.items?.fields?.find((field) => field.name === 'day')?.format, 'date');
	assert.equal(entries?.items?.fields?.find((field) => field.name === 'choice')?.options?.length, 6);
	assert.equal(entries?.items?.fields?.find((field) => field.name === 'score')?.minimum, 0);
	assert.equal(entries?.items?.fields?.find((field) => field.name === 'score')?.maximum, 10);

	const event = jsonSchemaToField(genericSchemas.event);
	assert.equal(event.dataType, 'object');
	assert.deepEqual(event.fields?.[0]?.options, [{ value: 'wait' }, { value: 'emit' }]);
	assert.equal(event.fields?.[0]?.required, true);
	assert.equal(event.fields?.[1]?.required, undefined);
	assert.equal(event.fields?.[2]?.required, undefined);
	assert.match(event.description ?? '', /oneOf 仅合并展示/);
});

test('generic schema fixtures cover recursive references and closed intersections', () => {
	const recursive = jsonSchemaToField(genericSchemas.recursive);
	assert.equal(recursive.dataType, 'object');
	assert.match(recursive.fields?.[1]?.description ?? '', /递归引用/);

	const intersection = jsonSchemaToField(genericSchemas.intersection);
	assert.equal(intersection.dataType, 'object');
	assert.equal(intersection.additionalProperties, false);
	assert.deepEqual(
		intersection.fields?.map(({ name, required }) => ({ name, required })),
		[{ name: 'id', required: true }],
	);
});

test('every unsupported keyword is rejected at its exact schema path, including nested schemas', () => {
	for (const keyword of [
		'$dynamicRef',
		'$id',
		'$dynamicAnchor',
		'$vocabulary',
		'$comment',
		'if',
		'then',
		'else',
		'prefixItems',
		'contains',
		'minContains',
		'maxContains',
		'unevaluatedItems',
		'unevaluatedProperties',
		'patternProperties',
		'propertyNames',
		'dependentSchemas',
		'examples',
		'readOnly',
		'writeOnly',
		'deprecated',
		'contentEncoding',
		'contentMediaType',
		'contentSchema',
		'custom',
	]) {
		schemaIssue(
			{ type: 'object', properties: { list: { items: { [keyword]: {} } } } },
			{
				code: 'unsupportedSchemaKeyword',
				path: ['properties', 'list', 'items', keyword],
				params: { keyword },
			},
		);
	}
	schemaIssue(
		{ additionalProperties: { contains: {} } },
		{ code: 'unsupportedSchemaKeyword', path: ['additionalProperties', 'contains'], params: { keyword: 'contains' } },
	);
	schemaIssue(
		{ anyOf: [{ type: 'string' }, { custom: true }] },
		{ code: 'unsupportedSchemaKeyword', path: ['anyOf', 1, 'custom'], params: { keyword: 'custom' } },
	);
	schemaIssue(
		{ not: { custom: true } },
		{ code: 'unsupportedSchemaKeyword', path: ['not', 'custom'], params: { keyword: 'custom' } },
	);
	// Data annotations may legitimately contain names that are schema keywords.
	assert.deepEqual(jsonSchemaToField({ default: { oneOf: [] }, enum: [{ $ref: 'literal' }] }), {
		default: { oneOf: [] },
		options: [{ value: { $ref: 'literal' } }],
	});
});

test('local references reject external, unresolved and invalid targets at exact schema paths', () => {
	schemaIssue(
		{ $defs: { Bad: { type: 'object', properties: { value: { custom: true } } } }, $ref: '#/$defs/Bad' },
		{
			code: 'unsupportedSchemaKeyword',
			path: ['$defs', 'Bad', 'properties', 'value', 'custom'],
			params: { keyword: 'custom' },
		},
	);
	schemaIssue(
		{ $ref: 'other.json#/$defs/Item' },
		{ code: 'unsupportedSchemaValue', path: ['$ref'], params: { keyword: '$ref' } },
	);
	schemaIssue({ $ref: '#/$defs/Missing' }, { code: 'invalidSchema', path: ['$ref'] });
	schemaIssue({ allOf: [{ type: 'string' }], $ref: '#/allOf/01' }, { code: 'invalidSchema', path: ['$ref'] });
	schemaIssue({ $ref: '#item' }, { code: 'invalidSchema', path: ['$ref'] });
	schemaIssue(
		{ $defs: { Never: false }, $ref: '#/$defs/Never' },
		{ code: 'unsupportedSchemaValue', path: ['$defs', 'Never'], params: { value: 'false' } },
	);
});

test('malformed schemas and unsupported keyword forms fail without silently changing their meaning', () => {
	for (const [schema, path] of [
		[null, []],
		[[], []],
		['text', []],
		[{ properties: [] }, ['properties']],
		[{ properties: { x: 1 } }, ['properties', 'x']],
		[{ title: 1 }, ['title']],
		[{ description: false }, ['description']],
		[{ required: 'x' }, ['required']],
		[{ required: [1] }, ['required']],
		[{ required: ['x', 'x'] }, ['required']],
		[{ enum: [] }, ['enum']],
		[{ enum: null }, ['enum']],
		[{ items: [] }, ['items']],
		[{ additionalProperties: null }, ['additionalProperties']],
		[{ default: NaN }, ['default']],
		[{ minimum: '0' }, ['minimum']],
		[{ minimum: null }, ['minimum']],
		[{ maximum: false }, ['maximum']],
		[{ maximum: [] }, ['maximum']],
		[{ minItems: -1 }, ['minItems']],
		[{ minItems: 1.5 }, ['minItems']],
		[{ minItems: '1' }, ['minItems']],
		[{ maxItems: null }, ['maxItems']],
		[{ maxItems: {} }, ['maxItems']],
		[{ maxItems: NaN }, ['maxItems']],
		[{ type: [] }, ['type']],
		[{ type: ['string', 'string'] }, ['type']],
		[{ type: ['string', 1] }, ['type']],
		[{ $defs: [] }, ['$defs']],
		[{ $defs: { Item: 1 } }, ['$defs', 'Item']],
		[{ $ref: 1 }, ['$ref']],
		[{ anyOf: [] }, ['anyOf']],
		[{ oneOf: {} }, ['oneOf']],
		[{ allOf: [null] }, ['allOf', 0]],
		[{ discriminator: {} }, ['discriminator', 'propertyName']],
		[{ discriminator: { propertyName: 'kind', mapping: { a: 1 } } }, ['discriminator', 'mapping', 'a']],
		[{ minLength: -1 }, ['minLength']],
		[{ maxLength: 1.5 }, ['maxLength']],
		[{ pattern: 1 }, ['pattern']],
		[{ exclusiveMinimum: false }, ['exclusiveMinimum']],
		[{ exclusiveMaximum: null }, ['exclusiveMaximum']],
		[{ multipleOf: 0 }, ['multipleOf']],
		[{ uniqueItems: 'true' }, ['uniqueItems']],
		[{ minProperties: -1 }, ['minProperties']],
		[{ maxProperties: 1.5 }, ['maxProperties']],
		[{ dependentRequired: { a: 'b' } }, ['dependentRequired', 'a']],
		[{ dependentRequired: { a: ['b', 'b'] } }, ['dependentRequired', 'a']],
	] as const)
		schemaIssue(schema, { code: 'invalidSchema', path });
	for (const [schema, keyword] of [
		[{ type: 'file' }, 'type'],
		[{ $schema: 'older-draft' }, '$schema'],
	] as const)
		schemaIssue(schema, { code: 'unsupportedSchemaValue', path: [keyword], params: { keyword } });
	schemaIssue({ items: false }, { code: 'unsupportedSchemaValue', path: ['items'], params: { value: 'false' } });
	schemaIssue(false, { code: 'unsupportedSchemaValue', path: [], params: { value: 'false' } });
	const cycle: Record<string, unknown> = {};
	cycle.items = cycle;
	schemaIssue(cycle, { code: 'invalidSchema', path: ['items'] });
});
