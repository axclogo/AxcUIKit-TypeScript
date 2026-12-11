import type { Issue } from '@axclogo/uikit/shared';

/** A finite JSON value. Object keys are literal and are never interpreted as paths. */
export type JsonValue = null | boolean | number | string | JsonObject | JsonValue[];
/** A JSON object with string keys and JSON values. */
export type JsonObject = { [key: string]: JsonValue };
/** Controlled editor content: a JSON value or unparsed source text. */
export type JsonContent = { kind: 'value'; value: JsonValue } | { kind: 'text'; text: string };
/** JSON value types understood by the tree editor. */
export type JsonValueType = 'string' | 'number' | 'boolean' | 'null' | 'object' | 'array';
/** A JSON value type or the host-owned file reference type. */
export type JsonFieldType = JsonValueType | 'file';

/** One selectable JSON value and its optional display label. */
export interface JsonFieldOption {
	/** The serializable option value. */
	value: JsonValue;
	/** Optional visible label. Non-string values are JSON-formatted by default. */
	label?: string;
}

/** Rendering metadata for a root value, object property, or array element. */
export interface JsonFieldDefinition {
	/** Visible field label. Defaults to the property name or array position. */
	label?: string;
	/** Help text associated with the value control. */
	description?: string;
	/** Declared JSON data type. Existing values of another type remain editable. */
	dataType?: JsonFieldType;
	/** Displays a required marker. The application validates required values. */
	required?: boolean;
	/** Placeholder value and explicit Add default. Refreshing metadata never writes it. */
	default?: JsonValue;
	/** Allowed values for the select control. */
	options?: readonly JsonFieldOption[];
	/** Uses a multiline text control for strings. */
	multiline?: boolean;
	/** Selects an array of option values. */
	multiple?: boolean;
	/** Groups this object property into the collapsed advanced section. Presentation only; valid only on entries of `fields`. */
	advanced?: boolean;
	/** Uses a date or date-time picker for string values. */
	format?: 'date' | 'date-time';
	/** Inclusive lower bound for number drafts. */
	minimum?: number;
	/** Inclusive upper bound for number drafts. */
	maximum?: number;
	/** Minimum number of elements in an array draft. */
	minItems?: number;
	/** Maximum number of elements in an array draft. */
	maxItems?: number;
	/** Named properties of an object. */
	fields?: readonly JsonField[];
	/** Metadata applied to every array element. */
	items?: JsonFieldDefinition;
	/** Controls extra-property editing, without deleting or validating existing values. */
	additionalProperties?: boolean | JsonFieldDefinition;
}

/** Rendering metadata for one named object property. */
export interface JsonField extends JsonFieldDefinition {
	/** Literal object key. */
	name: string;
}

/** Stable, language-neutral reasons reported by JSON parsing and editor configuration. */
export type JsonIssueCode =
	| 'invalidJson'
	| 'invalidValue'
	| 'invalidSchema'
	| 'unsupportedSchemaKeyword'
	| 'unsupportedSchemaValue'
	| 'duplicateField'
	| 'invalidAdvancedField'
	| 'missingFileInput';

/** One structured JSON issue using the shared UIKit issue path and payload shape. */
export type JsonIssue = Issue<JsonIssueCode>;
