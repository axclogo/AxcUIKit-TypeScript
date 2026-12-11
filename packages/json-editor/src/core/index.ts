/** @packageDocumentation React-free JSON parsing, schema conversion and shared issue contracts. */
export { UIKitError, type Issue, type IssuePath } from '@axclogo/uikit/shared';
export { JsonConfigurationError, JsonValidationError } from './errors.js';
export { parseJsonContent, parseJsonValue } from './parse.js';
export type {
	JsonContent,
	JsonField,
	JsonFieldDefinition,
	JsonFieldType,
	JsonFieldOption,
	JsonIssue,
	JsonIssueCode,
	JsonObject,
	JsonValue,
	JsonValueType,
} from './types.js';
export { jsonSchemaToField } from './schema.js';
