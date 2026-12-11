import type { IssuePath } from '@axclogo/uikit/shared';
import { JsonConfigurationError } from './errors.js';
import type { JsonField, JsonFieldDefinition } from './types.js';

function checkFields(
	field: JsonFieldDefinition | undefined,
	hasFileInput: boolean,
	path: IssuePath = [],
	property = false,
) {
	if (!field) return;
	if (field.advanced !== undefined && !property)
		throw new JsonConfigurationError([{ code: 'invalidAdvancedField', path, params: { prop: 'advanced' } }]);
	if (field.dataType === 'file' && !hasFileInput)
		throw new JsonConfigurationError([{ code: 'missingFileInput', path, params: { prop: 'renderFileInput' } }]);
	const names = new Set<string>();
	for (const child of field.fields ?? []) {
		const location = [...path, 'fields', child.name];
		if (names.has(child.name))
			throw new JsonConfigurationError([{ code: 'duplicateField', path: location, params: { name: child.name } }]);
		names.add(child.name);
		checkFields(child, hasFileInput, location, true);
	}
	if (field.items) checkFields(field.items, hasFileInput, [...path, 'items']);
	if (typeof field.additionalProperties === 'object')
		checkFields(field.additionalProperties, hasFileInput, [...path, 'additionalProperties']);
}

/** Merges explicit fields into the root definition and throws JsonConfigurationError for invalid field metadata. */
export function resolveRootField(
	fields: readonly JsonField[] | undefined,
	rootField: JsonFieldDefinition | undefined,
	hasFileInput: boolean,
): JsonFieldDefinition | undefined {
	const field = fields ? { ...rootField, fields } : rootField;
	checkFields(field, hasFileInput);
	return field;
}
