import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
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
			assert.ok(error instanceof TypeError);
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
				assert.deepEqual(error.issues, [{ code: 'invalid_value', path: value === cycle ? [0] : [], params: {} }]);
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
		type: 'object',
		label: 'Request',
		description: 'Request body',
		additionalProperties: false,
		fields: [
			{
				name: 'records',
				type: 'array',
				required: true,
				minItems: 1,
				maxItems: 3,
				items: {
					type: 'object',
					fields: [
						{
							name: 'date',
							type: 'string',
							label: 'Date',
							description: 'Calendar day',
							format: 'date',
							default: '2026-11-25',
							required: true,
						},
						{ name: 'time', type: 'string', format: 'date-time' },
						{ name: 'choice', options: [null, false, 0, '', { x: 1 }, [2]].map((value) => ({ value })) },
					],
					additionalProperties: { type: 'number', default: 2, minimum: 0, maximum: 10 },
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
		type: 'number',
		default: 'host validates this',
	});
	assert.deepEqual(jsonSchemaToField({ additionalProperties: { type: 'boolean' }, required: ['x'] }), {
		additionalProperties: { type: 'boolean' },
		fields: [{ name: 'x', type: 'boolean', required: true }],
	});
	assert.deepEqual(
		jsonSchemaToField({ properties: { ['__proto__']: true, '': { type: 'null' } }, additionalProperties: true }),
		{
			fields: [{ name: '__proto__' }, { name: '', type: 'null' }],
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
			type: 'array',
			minItems: 0,
			maxItems: 2,
			items: {
				type: 'array',
				minItems: 2,
				maxItems: 2,
				items: { type: 'number', minimum: 1, maximum: 3 },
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
			type: 'object',
			label: 'Request',
			description: 'Request body',
			additionalProperties: false,
			fields: [
				{
					name: 'id',
					type: 'string',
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
		{ fields: [{ name: 'value', type: 'number', minimum: 1 }] },
	);
	assert.deepEqual(jsonSchemaToField({ $defs: { 'a/b~c': { type: 'boolean' } }, $ref: '#/$defs/a~1b~0c' }), {
		type: 'boolean',
	});
	assert.deepEqual(jsonSchemaToField({ $defs: { 'a b': { type: 'number' } }, $ref: '#/$defs/a%20b' }), {
		type: 'number',
	});
	assert.deepEqual(jsonSchemaToField({ allOf: [{ type: 'string' }], $ref: '#/allOf/0' }), { type: 'string' });
});

test('schema conversion resolves local anchors used by Engine task candidate schemas', () => {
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
	assert.equal(field.fields?.[0]?.type, 'number');
	assert.equal(field.fields?.[0]?.minimum, 1);
	assert.equal(field.fields?.[0]?.required, true);
	assert.equal(field.fields?.[1]?.items?.type, 'string');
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
	assert.equal(field.type, 'object');
	assert.match(field.fields?.[1]?.description ?? '', /递归引用/);
});

test('schema conversion merges nullable and tagged object unions conservatively', () => {
	assert.deepEqual(jsonSchemaToField({ anyOf: [{ type: 'string', minLength: 2 }, { type: 'null' }] }), {
		type: 'string',
		description: '允许 null；至少 2 个字符',
	});
	assert.deepEqual(jsonSchemaToField({ type: ['string', 'null'] }), { type: 'string', description: '允许 null' });
	assert.deepEqual(jsonSchemaToField({ anyOf: [{ const: null }, { type: 'string' }] }), {
		type: 'string',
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
			type: 'object',
			description: '鉴别器：{"propertyName":"kind"}；oneOf 仅合并展示，不校验恰好匹配一个分支',
			additionalProperties: false,
			fields: [
				{ name: 'kind', type: 'string', options: [{ value: 'text' }, { value: 'count' }], required: true },
				{ name: 'text', type: 'string', description: '至少 1 个字符' },
				{ name: 'count', type: 'number', minimum: 0 },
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
			type: 'object',
			fields: [
				{ name: 'id', type: 'string', required: true },
				{ name: 'enabled', type: 'boolean', required: true },
				{ name: 'count', type: 'number', minimum: 0, required: true },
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
			type: 'number',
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
		type: 'object',
		additionalProperties: false,
		fields: [{ name: 'id', type: 'string', description: '至少 1 个字符', required: true }],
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
	assert.equal(conflict.fields?.[0]?.type, undefined);
	assert.match(conflict.fields?.[0]?.description ?? '', /组合类型冲突/);
	const nullable = jsonSchemaToField({
		allOf: [
			{ type: 'object', properties: { value: { type: ['string', 'null'] } } },
			{ type: 'object', properties: { value: { type: ['number', 'null'] } } },
		],
	});
	assert.equal(nullable.fields?.[0]?.type, 'null');
	const mixed = jsonSchemaToField({
		anyOf: [{ type: 'object', additionalProperties: false }, { type: 'string' }],
	});
	assert.equal(mixed.type, undefined);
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
		type: 'number',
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
	assert.equal(enumArray.items?.type, 'string');
});

test('schema conversion exposes oneOf overlap and validates pointers and patterns', () => {
	const overlap = jsonSchemaToField({ oneOf: [{ enum: ['a'] }, { enum: ['a'] }] });
	assert.deepEqual(overlap.options, []);
	assert.match(overlap.description ?? '', /oneOf 仅合并展示/);
	assert.match(overlap.description ?? '', /重叠选项已省略/);
	assert.deepEqual(jsonSchemaToField({ $defs: { Item: { type: 'string' } }, $ref: '#%2F$defs%2FItem' }), {
		type: 'string',
	});
	assert.throws(() => jsonSchemaToField({ type: 'string', pattern: '[' }), JsonConfigurationError);
});

test('schema conversion covers single-side enums and conflicting union annotations', () => {
	assert.deepEqual(jsonSchemaToField({ allOf: [{ enum: ['a', 'b'] }, { type: 'string' }] }), {
		type: 'string',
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
	assert.equal(intersection.type, undefined);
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
	assert.equal(union.type, 'array');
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
			type: 'object',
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
	assert.equal(closedAdditional.type, 'string');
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
	assert.equal(nested.fields?.[0]?.type, 'string');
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

test('schema conversion handles representative Engine tool declaration and runtime task schemas', () => {
	const toolSchema = {
		$schema: 'https://json-schema.org/draft/2020-12/schema',
		$defs: {
			TaskId: { type: 'string', minLength: 1, maxLength: 64 },
			TaskStatus: { enum: ['pending', 'running', 'completed', 'failed'] },
			TaskResult: {
				type: 'object',
				properties: { summary: { type: 'string' }, artifactId: { type: ['string', 'null'] } },
				required: ['summary'],
				additionalProperties: false,
			},
		},
		type: 'object',
		properties: {
			taskId: { $ref: '#/$defs/TaskId' },
			status: { $ref: '#/$defs/TaskStatus' },
			result: { anyOf: [{ $ref: '#/$defs/TaskResult' }, { type: 'null' }] },
			priority: { type: 'number', minimum: 0, maximum: 10, multipleOf: 1 },
			note: { anyOf: [{ type: 'string', maxLength: 200 }, { type: 'null' }], not: { const: '' } },
		},
		required: ['taskId', 'status'],
		additionalProperties: false,
	};
	const toolField = jsonSchemaToField(toolSchema);
	assert.deepEqual(
		toolField.fields?.map(({ name, type, required }) => ({ name, type, required })),
		[
			{ name: 'taskId', type: 'string', required: true },
			{ name: 'status', type: undefined, required: true },
			{ name: 'result', type: 'object', required: undefined },
			{ name: 'priority', type: 'number', required: undefined },
			{ name: 'note', type: 'string', required: undefined },
		],
	);
	assert.equal(toolField.fields?.[0]?.description, '至少 1 个字符；最多 64 个字符');
	assert.equal(toolField.fields?.[2]?.description, '允许 null');
	assert.match(toolField.fields?.[4]?.description ?? '', /允许 null/);
	assert.match(toolField.fields?.[4]?.description ?? '', /最多 200 个字符/);
	assert.match(toolField.fields?.[4]?.description ?? '', /不得匹配/);

	const runtimeSchema = {
		oneOf: [
			{
				type: 'object',
				properties: { kind: { const: 'wait' }, seconds: { type: 'number', exclusiveMinimum: 0 } },
				required: ['kind', 'seconds'],
				additionalProperties: false,
			},
			{
				type: 'object',
				properties: { kind: { const: 'emit' }, event: { type: 'string', pattern: '^task\\.' } },
				required: ['kind', 'event'],
				additionalProperties: false,
			},
		],
		discriminator: { propertyName: 'kind' },
	};
	const runtimeField = jsonSchemaToField(runtimeSchema);
	assert.equal(runtimeField.type, 'object');
	assert.deepEqual(runtimeField.fields?.[0]?.options, [{ value: 'wait' }, { value: 'emit' }]);
	assert.equal(runtimeField.fields?.[0]?.required, true);
	assert.equal(runtimeField.fields?.[1]?.required, undefined);
	assert.equal(runtimeField.fields?.[2]?.required, undefined);
});

test('committed Engine tool schema corpus converts without unsupported keywords', () => {
	const rows = JSON.parse(readFileSync(new URL('./fixtures/engine-tool-schemas.json', import.meta.url), 'utf8')) as {
		plugin: string;
		tool: string;
		schema: unknown;
	}[];
	assert.equal(rows.length, 151);
	const converted = new Map<string, ReturnType<typeof jsonSchemaToField>>();
	for (const row of rows) {
		const field = jsonSchemaToField(row.schema);
		converted.set(`${row.plugin}.${row.tool}`, field);
	}
	const fileRead = converted.get('builtin_tools.file_read');
	assert.equal(fileRead?.fields?.[0]?.name, 'path');
	assert.equal(fileRead?.fields?.[0]?.required, true);
	const ranges = fileRead?.fields?.find((field) => field.name === 'ranges');
	assert.equal(ranges?.type, 'array');
	assert.equal(ranges?.items?.minItems, 2);
	assert.equal(ranges?.items?.maxItems, 2);
	const delegate = converted.get('collaboration.delegate_task');
	assert.equal(delegate?.fields?.find((field) => field.name === 'objective')?.required, true);
	assert.equal(delegate?.fields?.find((field) => field.name === 'output_schema')?.type, 'object');
	const patch = converted.get('video_editing.video_editing_apply')?.fields?.find((field) => field.name === 'patch');
	assert.equal(patch?.items?.type, 'object');
	assert.match(patch?.items?.description ?? '', /oneOf 仅合并展示/);
});

test('committed Engine dynamic task schemas retain their candidate and approval shapes', () => {
	const rows = JSON.parse(
		readFileSync(new URL('./fixtures/engine-task-schemas.json', import.meta.url), 'utf8'),
	) as Record<string, unknown>;
	assert.deepEqual(Object.keys(rows), ['candidate_anchor', 'candidate_artifact', 'replacement', 'reconciliation']);
	const converted = new Map<string, ReturnType<typeof jsonSchemaToField>>();
	for (const [name, schema] of Object.entries(rows)) converted.set(name, jsonSchemaToField(schema));
	const candidate = converted.get('candidate_anchor');
	assert.equal(candidate?.fields?.find((field) => field.name === 'output')?.type, 'number');
	assert.equal(candidate?.fields?.find((field) => field.name === 'output')?.minimum, 1);
	assert.equal(candidate?.fields?.find((field) => field.name === 'completed_requirements')?.type, 'array');
	assert.equal(converted.get('candidate_artifact')?.fields?.find((field) => field.name === 'output')?.type, 'object');
	assert.equal(converted.get('replacement')?.type, 'object');
	assert.equal(converted.get('reconciliation')?.type, 'object');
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
				code: 'unsupported_schema_keyword',
				path: ['properties', 'list', 'items', keyword],
				params: { keyword },
			},
		);
	}
	schemaIssue(
		{ additionalProperties: { contains: {} } },
		{ code: 'unsupported_schema_keyword', path: ['additionalProperties', 'contains'], params: { keyword: 'contains' } },
	);
	schemaIssue(
		{ anyOf: [{ type: 'string' }, { custom: true }] },
		{ code: 'unsupported_schema_keyword', path: ['anyOf', 1, 'custom'], params: { keyword: 'custom' } },
	);
	schemaIssue(
		{ not: { custom: true } },
		{ code: 'unsupported_schema_keyword', path: ['not', 'custom'], params: { keyword: 'custom' } },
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
			code: 'unsupported_schema_keyword',
			path: ['$defs', 'Bad', 'properties', 'value', 'custom'],
			params: { keyword: 'custom' },
		},
	);
	schemaIssue(
		{ $ref: 'other.json#/$defs/Item' },
		{ code: 'unsupported_schema_value', path: ['$ref'], params: { keyword: '$ref' } },
	);
	schemaIssue({ $ref: '#/$defs/Missing' }, { code: 'invalid_schema', path: ['$ref'], params: {} });
	schemaIssue(
		{ allOf: [{ type: 'string' }], $ref: '#/allOf/01' },
		{ code: 'invalid_schema', path: ['$ref'], params: {} },
	);
	schemaIssue({ $ref: '#item' }, { code: 'invalid_schema', path: ['$ref'], params: {} });
	schemaIssue(
		{ $defs: { Never: false }, $ref: '#/$defs/Never' },
		{ code: 'unsupported_schema_value', path: ['$defs', 'Never'], params: { value: 'false' } },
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
		schemaIssue(schema, { code: 'invalid_schema', path, params: {} });
	for (const [schema, keyword] of [
		[{ type: 'file' }, 'type'],
		[{ $schema: 'older-draft' }, '$schema'],
	] as const)
		schemaIssue(schema, { code: 'unsupported_schema_value', path: [keyword], params: { keyword } });
	schemaIssue({ items: false }, { code: 'unsupported_schema_value', path: ['items'], params: { value: 'false' } });
	schemaIssue(false, { code: 'unsupported_schema_value', path: [], params: { value: 'false' } });
	const cycle: Record<string, unknown> = {};
	cycle.items = cycle;
	schemaIssue(cycle, { code: 'invalid_schema', path: ['items'], params: {} });
});
