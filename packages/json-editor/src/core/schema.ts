import { JsonConfigurationError, JsonValidationError } from './errors.js';
import { words } from './locales/index.js';
import { parseJsonValue } from './parse.js';
import type {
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
	path: JsonPath;
	fields?: Map<string, Conversion>;
	item?: Conversion;
	additionalProperties?: boolean | Conversion;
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
	return { ...field };
}

function cloneConversion(conversion: Conversion): Conversion {
	const result: Conversion = {
		field: cloneField(conversion.field),
		required: [...conversion.required],
		types: conversion.types ? new Set(conversion.types) : undefined,
		notes: [...conversion.notes],
		path: [...conversion.path],
	};
	if (conversion.fields)
		result.fields = new Map([...conversion.fields].map(([name, child]) => [name, cloneConversion(child)]));
	if (conversion.item) result.item = cloneConversion(conversion.item);
	if (typeof conversion.additionalProperties === 'object')
		result.additionalProperties = cloneConversion(conversion.additionalProperties);
	else if (conversion.additionalProperties !== undefined) result.additionalProperties = conversion.additionalProperties;
	return result;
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

function conversionTypes(conversion: Conversion): ReadonlySet<JsonValueType> | undefined {
	const options = optionTypes(conversion.field.options);
	if (!conversion.types) return options;
	if (!options) return conversion.types;
	return new Set([...conversion.types].filter((type) => options.has(type)));
}

function allowsType(conversion: Conversion, type: JsonValueType): boolean {
	const types = conversionTypes(conversion);
	return types === undefined || types.has(type);
}

function allowsOptionType(types: ReadonlySet<JsonValueType> | undefined, type: JsonValueType): boolean {
	return types === undefined || types.has(type);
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
	if (conversion.fields && allowsType(conversion, 'object')) {
		field.fields = [...conversion.fields].map(([name, child]) => ({ ...finalize(child), name }));
	}
	if (conversion.item && allowsType(conversion, 'array')) field.items = finalize(conversion.item);
	if (conversion.additionalProperties !== undefined && allowsType(conversion, 'object')) {
		field.additionalProperties =
			typeof conversion.additionalProperties === 'object'
				? finalize(conversion.additionalProperties)
				: conversion.additionalProperties;
	}
	if (!allowsType(conversion, 'number')) {
		delete field.minimum;
		delete field.maximum;
	}
	if (!allowsType(conversion, 'array')) {
		delete field.minItems;
		delete field.maxItems;
	}
	setDescription(
		field,
		[field.description],
		[typeNote(conversion.types), ...conversion.notes].filter((note): note is string => Boolean(note)),
	);
	if (allowsType(conversion, 'object')) applyRequired(field, conversion.required);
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
	return options === undefined ? undefined : new Set(options.map((option) => jsonValueType(option.value)));
}

function unionTypes(conversions: readonly Conversion[]): Set<JsonValueType> | undefined {
	const result = new Set<JsonValueType>();
	for (const conversion of conversions) {
		const types = conversionTypes(conversion);
		if (!types) return undefined;
		for (const type of types) result.add(type);
	}
	return result;
}

function intersectTypes(conversions: readonly Conversion[]): Set<JsonValueType> | undefined {
	const defined = conversions
		.map((conversion) => conversionTypes(conversion))
		.filter((types): types is ReadonlySet<JsonValueType> => types !== undefined);
	if (!defined.length) return undefined;
	const result = new Set(defined[0]);
	for (const types of defined.slice(1)) {
		for (const type of result) if (!types.has(type)) result.delete(type);
	}
	return result;
}

function mergeAdditionalAll(values: readonly (boolean | Conversion | undefined)[]): boolean | Conversion | undefined {
	if (!values.some((value) => value !== undefined)) return undefined;
	if (values.includes(false)) return false;
	const schemas = values.filter((value): value is Conversion => typeof value === 'object');
	return schemas.length ? mergeAll(schemas) : true;
}

function mergeAdditionalUnion(
	values: readonly (boolean | Conversion | undefined)[],
	keyword: 'anyOf' | 'oneOf',
): boolean | Conversion | undefined {
	if (!values.some((value) => value !== undefined)) return undefined;
	if (values.some((value) => value === true || value === undefined)) return true;
	const schemas = values.filter((value): value is Conversion => typeof value === 'object');
	if (!schemas.length) return false;
	return mergeUnion(schemas, keyword);
}

function mergeAll(conversions: readonly Conversion[]): Conversion {
	const result = cloneConversion(conversions[0]);
	const field = result.field;
	delete field.type;
	delete field.fields;
	delete field.items;
	delete field.additionalProperties;
	delete result.fields;
	delete result.item;
	const notes = [...result.notes];
	const required = new Set(result.required);
	const types = intersectTypes(conversions);
	if (types?.size === 0) notes.push(words.schema.typeConflict);

	const descriptions = conversions.map((conversion) => conversion.field.description);
	const labels = conversions.map((conversion) => conversion.field.label).filter((label) => label !== undefined);
	if (labels.length && labels.every((label) => label === labels[0])) field.label = labels[0];
	else if (labels.length > 1) {
		delete field.label;
		notes.push(words.schema.compositionConstraints('allOf', jsonText(labels)));
	}
	for (const conversion of conversions.slice(1)) {
		notes.push(...conversion.notes);
		for (const name of conversion.required) required.add(name);
	}

	const defaults = conversions.map((conversion) => conversion.field.default).filter((value) => value !== undefined);
	if (defaults.length && defaults.every((value) => jsonEqual(value, defaults[0]))) field.default = defaults[0];
	else if (defaults.length > 1) {
		delete field.default;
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

	const numeric = conversions.filter((conversion) => allowsType(conversion, 'number'));
	const arrays = conversions.filter((conversion) => allowsType(conversion, 'array'));
	const minima = numeric.map((conversion) => conversion.field.minimum).filter((value) => value !== undefined);
	const maxima = numeric.map((conversion) => conversion.field.maximum).filter((value) => value !== undefined);
	const minItems = arrays.map((conversion) => conversion.field.minItems).filter((value) => value !== undefined);
	const maxItems = arrays.map((conversion) => conversion.field.maxItems).filter((value) => value !== undefined);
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
	if (options !== undefined) {
		field.options = uniqueOptions(options.filter((option) => allowsOptionType(types, jsonValueType(option.value))));
	}

	const objects = conversions.filter((conversion) => allowsType(conversion, 'object'));
	const closed = objects.filter((conversion) => conversion.additionalProperties === false);
	const firstFields = closed[0]?.fields ? [...closed[0].fields.keys()] : [];
	const allowedNames = closed.length
		? new Set(firstFields.filter((name) => closed.every((conversion) => conversion.fields?.has(name))))
		: undefined;
	if (allowedNames && [...required].some((name) => !allowedNames.has(name))) {
		fail('unsupported_schema_value', result.path, { value: 'allOf' });
	}
	const fields = new Map<string, Conversion>();
	for (const conversion of objects) {
		for (const [name, child] of conversion.fields ?? []) {
			if (allowedNames && !allowedNames.has(name)) continue;
			const existing = fields.get(name);
			fields.set(name, existing ? mergeAll([existing, child]) : cloneConversion(child));
		}
	}
	if (fields.size) result.fields = fields;

	const items = arrays.map((conversion) => conversion.item).filter((item): item is Conversion => item !== undefined);
	if (items.length) result.item = mergeAll(items);
	result.additionalProperties = mergeAdditionalAll(objects.map((conversion) => conversion.additionalProperties));
	if (conversions.some((conversion) => conversion.field.required)) field.required = true;
	else delete field.required;

	result.required = [...required];
	result.types = conversions.some((conversion) => conversion.types !== undefined) ? types : undefined;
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
	const types = conversionTypes(conversion);
	if (types) return types.size === 1 && types.has('null');
	const options = conversion.field.options;
	return options?.length === 1 && options[0]?.value === null;
}

function mergeUnion(conversions: readonly Conversion[], keyword: 'anyOf' | 'oneOf'): Conversion {
	const types = unionTypes(conversions);
	const base = conversions.filter((conversion) => !nullOnly(conversion));
	const working = base.length ? base : conversions;
	const field: JsonFieldDefinition = {};
	const notes = unique(conversions.flatMap((conversion) => conversion.notes));
	const descriptions = conversions.map((conversion) => conversion.field.description);
	const labels = working.map((conversion) => conversion.field.label).filter((label) => label !== undefined);
	if (labels.length && labels.every((label) => label === labels[0])) field.label = labels[0];
	else if (labels.length > 1) notes.push(words.schema.compositionConstraints(keyword, jsonText(labels)));

	const required = new Set(working[0]?.required ?? []);
	for (const conversion of working.slice(1)) {
		for (const name of [...required]) if (!conversion.required.includes(name)) required.delete(name);
	}

	const objects = working.filter((conversion) => allowsType(conversion, 'object'));
	const fields = new Map<string, Conversion>();
	for (const conversion of objects) {
		for (const [name, child] of conversion.fields ?? []) {
			const existing = fields.get(name);
			fields.set(name, existing ? mergeUnion([existing, child], keyword) : cloneConversion(child));
		}
	}
	for (const [name, child] of fields) {
		if (required.has(name)) child.field.required = true;
		else delete child.field.required;
	}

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

	const numeric = working.filter((conversion) => allowsType(conversion, 'number'));
	const arrays = working.filter((conversion) => allowsType(conversion, 'array'));
	for (const key of ['minimum', 'maximum'] as const) {
		const values = numeric.map((conversion) => conversion.field[key]);
		const first = values[0];
		if (values.length && values.every((value) => value === first)) {
			if (first !== undefined) field[key] = first;
		} else if (values.some((value) => value !== undefined))
			notes.push(words.schema.compositionConstraints(keyword, jsonText(values.map((value) => ({ [key]: value })))));
	}
	for (const key of ['minItems', 'maxItems'] as const) {
		const values = arrays.map((conversion) => conversion.field[key]);
		const first = values[0];
		if (values.length && values.every((value) => value === first)) {
			if (first !== undefined) field[key] = first;
		} else if (values.some((value) => value !== undefined))
			notes.push(words.schema.compositionConstraints(keyword, jsonText(values.map((value) => ({ [key]: value })))));
	}

	if (working.length && working.every((conversion) => conversion.field.options !== undefined)) {
		const options = uniqueOptions(
			working.flatMap((conversion) =>
				(conversion.field.options ?? []).filter((option) =>
					allowsOptionType(conversionTypes(conversion), jsonValueType(option.value)),
				),
			),
		);
		const overlapping =
			keyword === 'oneOf'
				? options.filter(
						(option) =>
							working.filter((conversion) =>
								conversion.field.options?.some((candidate) => jsonEqual(candidate.value, option.value)),
							).length > 1,
					)
				: [];
		field.options = options.filter(
			(option) => !overlapping.some((candidate) => jsonEqual(candidate.value, option.value)),
		);
		if (overlapping.length) notes.push(words.schema.oneOfOverlap(jsonText(overlapping.map((option) => option.value))));
	} else if (working.some((conversion) => conversion.field.options !== undefined))
		notes.push(
			words.schema.compositionConstraints(keyword, jsonText(working.map((conversion) => conversion.field.options))),
		);

	const items = arrays.map((conversion) => conversion.item).filter((item): item is Conversion => item !== undefined);
	const mergedItems = arrays.length && items.length === arrays.length ? mergeUnion(items, keyword) : undefined;
	if (!mergedItems && items.length)
		notes.push(
			words.schema.compositionConstraints(keyword, jsonText(arrays.map((conversion) => conversion.item ?? null))),
		);

	const additionalProperties = mergeAdditionalUnion(
		objects.map((conversion) => conversion.additionalProperties),
		keyword,
	);
	if (working.length && working.every((conversion) => conversion.field.required)) field.required = true;

	if (working.length > 1 && descriptions.some((description) => description !== descriptions[0])) {
		notes.push(words.schema.compositionConstraints(keyword, jsonText(descriptions)));
		setDescription(field, [], []);
	} else setDescription(field, descriptions, []);
	return {
		field,
		required: [...required],
		types,
		notes,
		path: [...(working[0]?.path ?? conversions[0]?.path ?? [])],
		fields: fields.size ? fields : undefined,
		item: mergedItems,
		additionalProperties,
	};
}

function validateAnchor(value: JsonValue | undefined, path: JsonPath): string {
	if (typeof value !== 'string' || !/^[A-Za-z_][-A-Za-z0-9._]*$/.test(value)) fail('invalid_schema', path);
	return value;
}

function indexAnchors(value: JsonValue, path: JsonPath, anchors: Map<string, { value: JsonValue; path: JsonPath }>) {
	if (value === null || typeof value !== 'object' || Array.isArray(value)) return;
	if (Object.hasOwn(value, '$anchor')) {
		const anchor = validateAnchor(value.$anchor, [...path, '$anchor']);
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
	let pointer: string;
	try {
		pointer = decodeURIComponent(ref.slice(1));
	} catch {
		fail('invalid_schema', path);
	}
	if (pointer === '') return { value: context.root, path: [] };
	if (!pointer.startsWith('/')) {
		const target = context.anchors.get(pointer);
		if (!target) fail('invalid_schema', path);
		return target;
	}
	if (/~(?:[^01]|$)/.test(pointer)) fail('unsupported_schema_value', path, { keyword: '$ref' });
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
	if (value === true) return { field: {}, required: [], notes: [], path };
	if (value === false) fail('unsupported_schema_value', path, { value: 'false' });
	const schema = object(value, path);
	const field: JsonFieldDefinition = {};
	const notes: string[] = [];
	const operations: Operation[] = [];
	let required: string[] = [];
	let types: Set<JsonValueType> | undefined;
	let enumValues: JsonValue[] | undefined;
	let constOption: JsonFieldOption | undefined;
	let fields: Map<string, Conversion> | undefined;
	let itemSchema: Conversion | undefined;
	let additionalProperties: boolean | Conversion | undefined;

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
				validateAnchor(item, location);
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
				try {
					new RegExp(item);
				} catch {
					fail('invalid_schema', location);
				}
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
				fields = new Map(
					Object.entries(object(item, location)).map(([name, child]) => [
						name,
						convertRaw(child, [...location, name], context),
					]),
				);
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
				itemSchema = convertRaw(item, location, context);
				break;
			case 'additionalProperties':
				additionalProperties = typeof item === 'boolean' ? item : convertRaw(item, location, context);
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

	let result: Conversion = { field, required, types, notes, path, fields, item: itemSchema, additionalProperties };
	for (const operation of operations) {
		if (operation.kind === 'ref') {
			let referenced: Conversion;
			if (context.activeRefs.has(operation.key)) {
				referenced = {
					field: {},
					required: [],
					notes: [words.schema.recursiveRef(operation.key)],
					path: operation.path,
				};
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
		else {
			result = mergeAll([result, mergeUnion(operation.values, operation.kind)]);
			if (operation.kind === 'oneOf') result.notes = unique([...result.notes, words.schema.oneOfLimit]);
		}
	}
	return result;
}

/** Converts a draft 2020-12 subset to root rendering metadata without validating instance data.
 * Local JSON Pointer and anchor references are resolved; recursive references degrade to visible notes.
 * Composition is merged conservatively, but oneOf exclusivity and mixed-type applicability still require host validation.
 * Validation-only constraints remain description notes. Malformed or unsupported forms throw JsonConfigurationError with schema paths.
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
