export type JsonValue = null | boolean | number | string | JsonObject | JsonValue[];
export type JsonObject = { [key: string]: JsonValue };
export type JsonContent = { kind: 'value'; value: JsonValue } | { kind: 'text'; text: string };
export type JsonValueType = 'string' | 'number' | 'boolean' | 'null' | 'object' | 'array';
export type JsonFieldType = JsonValueType | 'file';

export interface JsonFieldOption {
	value: JsonValue;
	label?: string;
}

/** Rendering metadata for a root value, object property, or array element. */
export interface JsonFieldDefinition {
	label?: string;
	description?: string;
	type?: JsonFieldType;
	/** Displays a required marker. The application validates required values. */
	required?: boolean;
	default?: JsonValue;
	options?: readonly JsonFieldOption[];
	multiline?: boolean;
	multiple?: boolean;
	/** Groups this object property into the collapsed advanced section. Presentation only; valid only on entries of `fields`. */
	advanced?: boolean;
	format?: 'date' | 'date-time';
	/** Inclusive lower bound for number drafts. */
	minimum?: number;
	/** Inclusive upper bound for number drafts. */
	maximum?: number;
	/** Minimum number of elements in an array draft. */
	minItems?: number;
	/** Maximum number of elements in an array draft. */
	maxItems?: number;
	fields?: readonly JsonField[];
	items?: JsonFieldDefinition;
	/** Controls extra-property editing, without deleting or validating existing values. */
	additionalProperties?: boolean | JsonFieldDefinition;
}

export interface JsonField extends JsonFieldDefinition {
	name: string;
}

export type JsonIssueCode =
	| 'invalid_json'
	| 'invalid_value'
	| 'invalid_schema'
	| 'unsupported_schema_keyword'
	| 'unsupported_schema_value'
	| 'duplicate_field'
	| 'invalid_advanced_field'
	| 'missing_file_input';
export type JsonPath = readonly (string | number)[];

export interface JsonIssue {
	code: JsonIssueCode;
	path: JsonPath;
	params: Readonly<Record<string, string | number>>;
}
