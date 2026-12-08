import { JsonConfigurationError, JsonValidationError } from './errors.js';
import { words } from './locales/index.js';
import { parseJsonValue } from './parse.js';
import type {
	JsonField,
	JsonFieldDefinition,
	JsonFieldOption,
	JsonIssueCode,
	JsonObject,
	JsonPath,
	JsonValue,
	JsonValueType,
} from './types.js';

interface Conversion {
	field: JsonFieldDefinition;
	required: string[];
	types?: ReadonlySet<JsonValueType>;
	notes: string[];
}

interface Context {
	root: JsonValue;
	activeRefs: Set<string>;
	anchors: Map<string, { value: JsonValue; path: JsonPath }>;
}

type Operation =
	| { kind: 'ref'; value: JsonValue; path: JsonPath; key: string }
	| { kind: 'allOf' | 'anyOf' | 'oneOf'; values: Conversion[] };

function fail(code: JsonIssueCode, path: JsonPath, params: Record<string, string | number> = {}): never {
	throw new JsonConfigurationError([{ code, path, params }]);
}

function object(value: JsonValue | undefined, path: JsonPath): JsonObject {
	if (value === null || typeof value !== 'object' || Array.isArray(value)) fail('invalid_schema', path);
	return value;
}

function jsonText(value: unknown): string {
	return JSON.stringify(value) ?? 'undefined';
}

function unique(values: readonly string[]): string[] {
	return [...new Set(values)];
}

function jsonEqual(left: JsonValue, right: JsonValue): boolean {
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

function uniqueOptions(options: readonly JsonFieldOption[]): JsonFieldOption[] {
	const result: JsonFieldOption[] = [];
	for (const option of options) {
		if (!result.some((existing) => jsonEqual(existing.value, option.value))) result.push(option);
	}
	return result;
}

function cloneField(field: JsonFieldDefinition): JsonFieldDefinition {
	const result = { ...field };
	if (field.fields) result.fields = field.fields.map((child) => ({ ...child }));
	if (field.items) result.items = { ...field.items };
	if (typeof field.additionalProperties === 'object') result.additionalProperties = { ...field.additionalProperties };
	return result;
}

function cloneConversion(conversion: Conversion): Conversion {
	return {
		field: cloneField(conversion.field),
		required: [...conversion.required],
		types: conversion.types ? new Set(conversion.types) : undefined,
		notes: [...conversion.notes],
	};
}

function conversionFromField(field: JsonFieldDefinition): Conversion {
	const type = field.type;
	return {
		field: cloneField(field),
		required: (field.fields ?? []).filter((child) => child.required).map((child) => child.name),
		types: type === undefined ? undefined : new Set<JsonValueType>([type === 'file' ? 'string' : type]),
		notes: [],
	};
}

function setDescription(
	field: JsonFieldDefinition,
	descriptions: readonly (string | undefined)[],
	notes: readonly string[],
) {
	const annotations = descriptions.filter((value): value is string => value !== undefined);
	const description = unique([...annotations.filter(Boolean), ...notes]).join(words.descriptionSeparator);
	if (description || (annotations.length > 0 && notes.length === 0)) field.description = description;
	else delete field.description;
}

function typeNote(types: ReadonlySet<JsonValueType> | undefined): string | undefined {
	if (!types || types.size < 2) return undefined;
	const nonNull = [...types].filter((type) => type !== 'null');
	if (types.has('null') && nonNull.length === 1) return words.schema.nullable;
	return words.schema.types(nonNull.map((type) => words.types[type]));
}

function applyRequired(field: JsonFieldDefinition, required: readonly string[]) {
	if (!required.length) return;
	const fields = [...(field.fields ?? [])];
	for (const name of required) {
		const existing = fields.find((child) => child.name === name);
		if (existing) existing.required = true;
		else
			fields.push({
				...(typeof field.additionalProperties === 'object' ? field.additionalProperties : {}),
				name,
				required: true,
			});
	}
	field.fields = fields;
}

function finalize(conversion: Conversion): JsonFieldDefinition {
	const field = cloneField(conversion.field);
	delete field.type;
	if (conversion.types?.size === 1) {
		const [type] = conversion.types;
		field.type = type;
	} else if (conversion.types?.has('null')) {
		const nonNull = [...conversion.types].filter((type) => type !== 'null');
		if (nonNull.length === 1) field.type = nonNull[0];
	}
	setDescription(
		field,
		[field.description],
		[typeNote(conversion.types), ...conversion.notes].filter((note): note is string => Boolean(note)),
	);
	applyRequired(field, conversion.required);
	return field;
}

function jsonValueType(value: JsonValue): JsonValueType {
	if (value === null) return 'null';
	if (Array.isArray(value)) return 'array';
	if (typeof value === 'object') return 'object';
	if (typeof value === 'string') return 'string';
	if (typeof value === 'number') return 'number';
	return 'boolean';
}

function optionTypes(options: readonly JsonFieldOption[] | undefined): Set<JsonValueType> | undefined {
	return options?.length ? new Set(options.map((option) => jsonValueType(option.value))) : undefined;
}

function unionTypes(conversions: readonly Conversion[]): Set<JsonValueType> | undefined {
	const result = new Set<JsonValueType>();
	for (const conversion of conversions) {
		const types = conversion.types ?? optionTypes(conversion.field.options);
		if (!types) return undefined;
		for (const type of types) result.add(type);
	}
	return result;
}

function intersectTypes(conversions: readonly Conversion[]): Set<JsonValueType> | undefined {
	const defined = conversions.filter((conversion) => conversion.types !== undefined);
	if (!defined.length) return undefined;
	const result = new Set(defined[0].types ?? []);
	for (const conversion of defined.slice(1)) {
		for (const type of result) if (!conversion.types?.has(type)) result.delete(type);
	}
	return result;
}

function mergeAdditionalAll(
	values: readonly (boolean | JsonFieldDefinition | undefined)[],
): boolean | JsonFieldDefinition | undefined {
	if (!values.some((value) => value !== undefined)) return undefined;
	if (values.includes(false)) return false;
	const schemas = values.filter((value): value is JsonFieldDefinition => typeof value === 'object');
	return schemas.length ? finalize(mergeAll(schemas.map(conversionFromField))) : true;
}

function mergeAdditionalUnion(
	values: readonly (boolean | JsonFieldDefinition | undefined)[],
	keyword: 'anyOf' | 'oneOf',
): boolean | JsonFieldDefinition | undefined {
	if (!values.some((value) => value !== undefined)) return undefined;
	if (values.some((value) => value === true || value === undefined)) return true;
	const schemas = values.filter((value): value is JsonFieldDefinition => typeof value === 'object');
	if (!schemas.length) return false;
	return finalize(mergeUnion(schemas.map(conversionFromField), keyword));
}

function mergeAll(conversions: readonly Conversion[]): Conversion {
	const result = cloneConversion(conversions[0]);
	const field = result.field;
	delete field.type;
	const notes = [...result.notes];
	const required = new Set(result.required);
	const types = intersectTypes(conversions);
	if (types?.size === 0) notes.push(words.schema.typeConflict);

	const descriptions = conversions.map((conversion) => conversion.field.description);
	for (const conversion of conversions.slice(1)) {
		notes.push(...conversion.notes);
		for (const name of conversion.required) required.add(name);
		if (field.label === undefined && conversion.field.label !== undefined) field.label = conversion.field.label;
	}

	const defaults = conversions.map((conversion) => conversion.field.default).filter((value) => value !== undefined);
	const firstDefault = defaults[0];
	if (firstDefault !== undefined) {
		field.default = firstDefault;
		if (defaults.some((value) => !jsonEqual(value, firstDefault)))
			notes.push(words.schema.compositionConstraints('allOf', jsonText(defaults)));
	}

	const formats = conversions.map((conversion) => conversion.field.format).filter((format) => format !== undefined);
	if (formats.length) {
		if (formats.every((format) => format === formats[0])) field.format = formats[0];
		else {
			delete field.format;
			notes.push(words.schema.compositionConstraints('allOf', jsonText(formats)));
		}
	}

	const minima = conversions.map((conversion) => conversion.field.minimum).filter((value) => value !== undefined);
	const maxima = conversions.map((conversion) => conversion.field.maximum).filter((value) => value !== undefined);
	const minItems = conversions.map((conversion) => conversion.field.minItems).filter((value) => value !== undefined);
	const maxItems = conversions.map((conversion) => conversion.field.maxItems).filter((value) => value !== undefined);
	if (minima.length) field.minimum = Math.max(...minima);
	if (maxima.length) field.maximum = Math.min(...maxima);
	if (minItems.length) field.minItems = Math.max(...minItems);
	if (maxItems.length) field.maxItems = Math.min(...maxItems);

	let options: JsonFieldOption[] | undefined;
	for (const conversion of conversions) {
		const current = conversion.field.options;
		if (!current) continue;
		options =
			options === undefined
				? [...current]
				: options.filter((option) => current.some((other) => jsonEqual(option.value, other.value)));
	}
	if (options !== undefined) field.options = uniqueOptions(options);

	const fields = new Map<string, JsonField>();
	for (const conversion of conversions) {
		for (const child of conversion.field.fields ?? []) {
			const existing = fields.get(child.name);
			fields.set(
				child.name,
				existing
					? { ...finalize(mergeAll([conversionFromField(existing), conversionFromField(child)])), name: child.name }
					: { ...child },
			);
		}
	}
	if (fields.size) field.fields = [...fields.values()];
	else delete field.fields;

	const items = conversions.map((conversion) => conversion.field.items).filter((item) => item !== undefined);
	if (items.length) field.items = finalize(mergeAll(items.map(conversionFromField)));
	else delete field.items;

	field.additionalProperties = mergeAdditionalAll(
		conversions.map((conversion) => conversion.field.additionalProperties),
	);
	if (field.additionalProperties === undefined) delete field.additionalProperties;
	if (conversions.some((conversion) => conversion.field.required)) field.required = true;
	else delete field.required;

	result.required = [...required];
	result.types = types;
	if (
		descriptions.some((description) => description !== descriptions[0]) &&
		descriptions.some((description) => description?.split(words.descriptionSeparator).some(words.schema.isTypeNote))
	) {
		notes.push(words.schema.compositionConstraints('allOf', jsonText(descriptions)));
		setDescription(field, [], []);
	} else setDescription(field, descriptions, []);
	result.notes = unique(notes);
	return result;
}

function nullOnly(conversion: Conversion): boolean {
	if (conversion.types) {
		return (
			conversion.types.size === 1 &&
			conversion.types.has('null') &&
			conversion.field.fields === undefined &&
			conversion.field.items === undefined
		);
	}
	const options = conversion.field.options;
	return options?.length === 1 && options[0]?.value === null;
}

function mergeUnion(conversions: readonly Conversion[], keyword: 'anyOf' | 'oneOf'): Conversion {
	const types = unionTypes(conversions);
	const base = conversions.filter((conversion) => !nullOnly(conversion));
	const working = base.length ? base : conversions;
	const field: JsonFieldDefinition = {};
	const notes =
		working.length > 1
			? working.some((conversion) => conversion.notes.length)
				? [words.schema.compositionConstraints(keyword, jsonText(working.map((conversion) => conversion.notes)))]
				: []
			: unique(conversions.flatMap((conversion) => conversion.notes));
	const descriptions = conversions.map((conversion) => conversion.field.description);
	for (const conversion of working) {
		if (field.label === undefined && conversion.field.label !== undefined) field.label = conversion.field.label;
	}

	const required = new Set(working[0]?.required ?? []);
	for (const conversion of working.slice(1)) {
		for (const name of [...required]) if (!conversion.required.includes(name)) required.delete(name);
	}

	const fields = new Map<string, JsonField>();
	for (const conversion of working) {
		for (const child of conversion.field.fields ?? []) {
			const existing = fields.get(child.name);
			fields.set(
				child.name,
				existing
					? {
							...finalize(mergeUnion([conversionFromField(existing), conversionFromField(child)], keyword)),
							name: child.name,
						}
					: { ...child },
			);
		}
	}
	for (const child of fields.values()) {
		if (required.has(child.name)) child.required = true;
		else delete child.required;
	}
	if (fields.size) field.fields = [...fields.values()];

	const defaults = working.map((conversion) => conversion.field.default);
	const firstDefault = defaults[0];
	if (firstDefault !== undefined && defaults.every((value) => value !== undefined && jsonEqual(value, firstDefault)))
		field.default = firstDefault;
	else if (defaults.some((value) => value !== undefined))
		notes.push(words.schema.compositionConstraints(keyword, jsonText(defaults)));

	const formats = working.map((conversion) => conversion.field.format);
	if (formats.length && formats.every((format) => format !== undefined && format === formats[0]))
		field.format = formats[0];
	else if (formats.some((format) => format !== undefined))
		notes.push(words.schema.compositionConstraints(keyword, jsonText(formats)));

	for (const key of ['minimum', 'maximum', 'minItems', 'maxItems'] as const) {
		const values = working.map((conversion) => conversion.field[key]);
		const first = values[0];
		if (values.every((value) => value === first)) {
			if (first !== undefined) field[key] = first;
		} else if (values.some((value) => value !== undefined))
			notes.push(words.schema.compositionConstraints(keyword, jsonText(values.map((value) => ({ [key]: value })))));
	}

	if (working.length && working.every((conversion) => conversion.field.options !== undefined)) {
		field.options = uniqueOptions(working.flatMap((conversion) => conversion.field.options ?? []));
	} else if (working.some((conversion) => conversion.field.options !== undefined))
		notes.push(
			words.schema.compositionConstraints(keyword, jsonText(working.map((conversion) => conversion.field.options))),
		);

	if (working.length && working.every((conversion) => conversion.field.items !== undefined)) {
		const items = working
			.map((conversion) => conversion.field.items)
			.filter((item): item is JsonFieldDefinition => item !== undefined);
		field.items = finalize(mergeUnion(items.map(conversionFromField), keyword));
	} else if (working.some((conversion) => conversion.field.items !== undefined))
		notes.push(
			words.schema.compositionConstraints(
				keyword,
				jsonText(working.map((conversion) => conversion.field.items ?? null)),
			),
		);

	field.additionalProperties = mergeAdditionalUnion(
		working.map((conversion) => conversion.field.additionalProperties),
		keyword,
	);
	if (field.additionalProperties === undefined) delete field.additionalProperties;
	if (working.length && working.every((conversion) => conversion.field.required)) field.required = true;

	if (working.length > 1 && descriptions.some((description) => description !== descriptions[0])) {
		notes.push(words.schema.compositionConstraints(keyword, jsonText(descriptions)));
		setDescription(field, [], []);
	} else setDescription(field, descriptions, []);
	return { field, required: [...required], types, notes };
}

function indexAnchors(value: JsonValue, path: JsonPath, anchors: Map<string, { value: JsonValue; path: JsonPath }>) {
	if (value === null || typeof value !== 'object' || Array.isArray(value)) return;
	if (Object.hasOwn(value, '$anchor')) {
		const anchor = value.$anchor;
		if (typeof anchor !== 'string' || !anchor) fail('invalid_schema', [...path, '$anchor']);
		if (anchors.has(anchor)) fail('invalid_schema', [...path, '$anchor']);
		anchors.set(anchor, { value, path });
	}
	for (const keyword of ['$defs', 'properties'] as const) {
		const children = value[keyword];
		if (children === undefined) continue;
		const entries = object(children, [...path, keyword]);
		for (const [name, child] of Object.entries(entries)) indexAnchors(child, [...path, keyword, name], anchors);
	}
	for (const keyword of ['items', 'additionalProperties', 'not'] as const) {
		const child = value[keyword];
		if (child !== undefined) indexAnchors(child, [...path, keyword], anchors);
	}
	for (const keyword of ['allOf', 'anyOf', 'oneOf'] as const) {
		const children = value[keyword];
		if (children === undefined) continue;
		if (!Array.isArray(children)) fail('invalid_schema', [...path, keyword]);
		children.forEach((child, index) => indexAnchors(child, [...path, keyword, index], anchors));
	}
}

function resolveRef(context: Context, ref: string, path: JsonPath): { value: JsonValue; path: JsonPath } {
	if (ref !== '' && !ref.startsWith('#')) fail('unsupported_schema_value', path, { keyword: '$ref' });
	if (ref.startsWith('#') && ref !== '#' && !ref.startsWith('#/')) {
		let anchor: string;
		try {
			anchor = decodeURIComponent(ref.slice(1));
		} catch {
			fail('invalid_schema', path);
		}
		const target = context.anchors.get(anchor);
		if (!target) fail('invalid_schema', path);
		return target;
	}
	let pointer: string;
	try {
		pointer = decodeURIComponent(ref.slice(1));
	} catch {
		fail('invalid_schema', path);
	}
	if (pointer === '') return { value: context.root, path: [] };
	if (!pointer.startsWith('/') || /~(?:[^01]|$)/.test(pointer))
		fail('unsupported_schema_value', path, { keyword: '$ref' });
	const tokens = pointer
		.slice(1)
		.split('/')
		.map((token) => token.replace(/~1/g, '/').replace(/~0/g, '~'));
	let value = context.root;
	const targetPath: (string | number)[] = [];
	for (const token of tokens) {
		if (Array.isArray(value)) {
			if (!/^(0|[1-9]\d*)$/.test(token)) fail('invalid_schema', path);
			const index = Number(token);
			if (index >= value.length) fail('invalid_schema', path);
			value = value[index];
			targetPath.push(index);
		} else if (value !== null && typeof value === 'object') {
			if (!Object.hasOwn(value, token)) fail('invalid_schema', path);
			value = value[token];
			targetPath.push(token);
		} else fail('invalid_schema', path);
	}
	return { value, path: targetPath };
}

function schemaType(value: JsonValue, path: JsonPath): JsonValueType {
	if (value === 'integer') return 'number';
	if (
		value === 'string' ||
		value === 'number' ||
		value === 'boolean' ||
		value === 'null' ||
		value === 'object' ||
		value === 'array'
	)
		return value;
	return fail('unsupported_schema_value', path, { keyword: 'type' });
}

function convertType(value: JsonValue, path: JsonPath): Set<JsonValueType> {
	if (Array.isArray(value)) {
		if (!value.length || !value.every((item) => typeof item === 'string') || new Set(value).size !== value.length)
			fail('invalid_schema', path);
		return new Set(value.map((item) => schemaType(item, path)));
	}
	return new Set([schemaType(value, path)]);
}

function nonNegativeInteger(value: JsonValue, path: JsonPath): number {
	if (typeof value !== 'number' || !Number.isInteger(value) || value < 0) fail('invalid_schema', path);
	return value;
}

function convertRaw(value: JsonValue, path: JsonPath, context: Context): Conversion {
	if (value === true) return { field: {}, required: [], notes: [] };
	if (value === false) fail('unsupported_schema_value', path, { value: 'false' });
	const schema = object(value, path);
	const field: JsonFieldDefinition = {};
	const notes: string[] = [];
	const operations: Operation[] = [];
	let required: string[] = [];
	let types: Set<JsonValueType> | undefined;
	let enumValues: JsonValue[] | undefined;
	let constOption: JsonFieldOption | undefined;

	for (const [keyword, item] of Object.entries(schema)) {
		const location = [...path, keyword];
		switch (keyword) {
			case '$schema':
				if (item !== 'https://json-schema.org/draft/2020-12/schema')
					fail('unsupported_schema_value', location, { keyword });
				break;
			case '$defs': {
				const definitions = object(item, location);
				for (const [name, definition] of Object.entries(definitions)) {
					if (
						typeof definition !== 'boolean' &&
						(definition === null || typeof definition !== 'object' || Array.isArray(definition))
					)
						fail('invalid_schema', [...location, name]);
				}
				break;
			}
			case '$ref': {
				if (typeof item !== 'string') fail('invalid_schema', location);
				const target = resolveRef(context, item, location);
				operations.push({ kind: 'ref', ...target, key: jsonText(target.path) });
				break;
			}
			case '$anchor':
				if (typeof item !== 'string' || !item) fail('invalid_schema', location);
				break;
			case 'type':
				types = convertType(item, location);
				break;
			case 'title':
			case 'description':
				if (typeof item !== 'string') fail('invalid_schema', location);
				if (keyword === 'title') field.label = item;
				else field.description = item;
				break;
			case 'default':
				field.default = item;
				break;
			case 'format':
				if (typeof item !== 'string') fail('invalid_schema', location);
				if (item === 'date' || item === 'date-time') field.format = item;
				else notes.push(words.schema.format(item));
				break;
			case 'minimum':
			case 'maximum':
				if (typeof item !== 'number') fail('invalid_schema', location);
				field[keyword] = item;
				break;
			case 'exclusiveMinimum':
			case 'exclusiveMaximum':
				if (typeof item !== 'number') fail('invalid_schema', location);
				notes.push(words.schema[keyword](item));
				break;
			case 'multipleOf':
				if (typeof item !== 'number' || item <= 0) fail('invalid_schema', location);
				notes.push(words.schema.multipleOf(item));
				break;
			case 'minLength':
			case 'maxLength':
				notes.push(words.schema[keyword](nonNegativeInteger(item, location)));
				break;
			case 'pattern':
				if (typeof item !== 'string') fail('invalid_schema', location);
				notes.push(words.schema.pattern(item));
				break;
			case 'minItems':
			case 'maxItems':
				field[keyword] = nonNegativeInteger(item, location);
				break;
			case 'uniqueItems':
				if (typeof item !== 'boolean') fail('invalid_schema', location);
				if (item) notes.push(words.schema.uniqueItems);
				break;
			case 'minProperties':
			case 'maxProperties':
				notes.push(words.schema[keyword](nonNegativeInteger(item, location)));
				break;
			case 'dependentRequired': {
				const dependencies = object(item, location);
				for (const [name, dependency] of Object.entries(dependencies)) {
					if (
						!Array.isArray(dependency) ||
						!dependency.every((entry) => typeof entry === 'string') ||
						new Set(dependency).size !== dependency.length
					)
						fail('invalid_schema', [...location, name]);
				}
				notes.push(words.schema.dependentRequired(jsonText(item)));
				break;
			}
			case 'enum':
				if (!Array.isArray(item) || !item.length) fail('invalid_schema', location);
				enumValues = item;
				break;
			case 'const':
				constOption = { value: item };
				break;
			case 'properties':
				field.fields = Object.entries(object(item, location)).map(([name, child]) => ({
					...finalize(convertRaw(child, [...location, name], context)),
					name,
				}));
				break;
			case 'required':
				if (
					!Array.isArray(item) ||
					!item.every((name) => typeof name === 'string') ||
					new Set(item).size !== item.length
				)
					fail('invalid_schema', location);
				required = item;
				break;
			case 'items':
				field.items = finalize(convertRaw(item, location, context));
				break;
			case 'additionalProperties':
				field.additionalProperties = typeof item === 'boolean' ? item : finalize(convertRaw(item, location, context));
				break;
			case 'allOf':
			case 'anyOf':
			case 'oneOf':
				if (!Array.isArray(item) || !item.length) fail('invalid_schema', location);
				operations.push({
					kind: keyword,
					values: item.map((child, index) => convertRaw(child, [...location, index], context)),
				});
				break;
			case 'not':
				if (item !== false) convertRaw(item, location, context);
				if (
					item === true ||
					(item !== false &&
						typeof item === 'object' &&
						item !== null &&
						!Array.isArray(item) &&
						!Object.keys(item).length)
				)
					notes.push(words.schema.notAny);
				else notes.push(words.schema.not(jsonText(item)));
				break;
			case 'discriminator': {
				const discriminator = object(item, location);
				if (typeof discriminator.propertyName !== 'string') fail('invalid_schema', [...location, 'propertyName']);
				if (discriminator.mapping !== undefined) {
					const mapping = object(discriminator.mapping, [...location, 'mapping']);
					for (const [name, target] of Object.entries(mapping)) {
						if (typeof target !== 'string') fail('invalid_schema', [...location, 'mapping', name]);
					}
				}
				notes.push(words.schema.discriminator(jsonText(item)));
				break;
			}
			default:
				fail('unsupported_schema_keyword', location, { keyword });
		}
	}

	const option = constOption;
	if (enumValues !== undefined && option !== undefined) {
		field.options = enumValues.filter((value) => jsonEqual(value, option.value)).map((value) => ({ value }));
	} else if (enumValues !== undefined) field.options = enumValues.map((value) => ({ value }));
	else if (option !== undefined) field.options = [option];

	let result: Conversion = { field, required, types, notes };
	for (const operation of operations) {
		if (operation.kind === 'ref') {
			let referenced: Conversion;
			if (context.activeRefs.has(operation.key)) {
				referenced = { field: {}, required: [], notes: [words.schema.recursiveRef(operation.key)] };
			} else {
				context.activeRefs.add(operation.key);
				try {
					referenced = convertRaw(operation.value, operation.path, context);
				} finally {
					context.activeRefs.delete(operation.key);
				}
			}
			result = mergeAll([referenced, result]);
		} else if (operation.kind === 'allOf') result = mergeAll([result, ...operation.values]);
		else result = mergeAll([result, mergeUnion(operation.values, operation.kind)]);
	}
	return result;
}

/** Converts a draft 2020-12 schema to root rendering metadata without validating instance data.
 * Resolves local JSON Pointer references and preserves validation-only constraints as description notes.
 * Throws JsonConfigurationError with schema paths for malformed data, unsupported keywords or unsupported keyword forms.
 */
export function jsonSchemaToField(schema: unknown): JsonFieldDefinition {
	let value: JsonValue;
	try {
		value = parseJsonValue(schema);
	} catch (error) {
		if (!(error instanceof JsonValidationError)) throw error;
		throw new JsonConfigurationError(error.issues.map((issue) => ({ ...issue, code: 'invalid_schema' })));
	}
	const anchors = new Map<string, { value: JsonValue; path: JsonPath }>();
	indexAnchors(value, [], anchors);
	return finalize(convertRaw(value, [], { root: value, activeRefs: new Set(), anchors }));
}
