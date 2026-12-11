/** A JSON Schema (draft 2020-12) document. */
export type ConditionSchema = Record<string, unknown>;

/**
 * Value type of a field. `array` is a set of strings; `object` is edited as plain text.
 * Values are typed accordingly: `number` → JS number, `boolean` → JS boolean, everything else → string.
 */
export type ConditionDataType = 'string' | 'number' | 'boolean' | 'date' | 'datetime' | 'enum' | 'array' | 'object';

/** `none`: no value (`null`); `scalar`: one value; `list`: non-empty unique array; `range`: `[from, to]` with from ≤ to. */
export type ConditionValueShape = 'none' | 'scalar' | 'list' | 'range';

/** A selectable option. Option values are always strings. */
export interface ConditionOption {
	/** Stored option value; always a string. */
	value: string;
	/** Visible option label. */
	label: string;
	/** Hides the option from selection and makes stored use invalid. */
	disabled?: boolean;
}

/**
 * An operator the editor can offer. Axc validates the value shape only; evaluating
 * the operator is the host's job. `label` overrides the built-in Chinese label for `name`.
 */
export interface ConditionOperator {
	/** Stable operator identifier stored in a rule. */
	name: string;
	/** Value cardinality expected by this operator. */
	valueShape: ConditionValueShape;
	/** Visible label overriding the built-in Chinese text. */
	label?: string;
}

/** Properties shared by every `ConditionField` variant. */
export interface ConditionFieldBase {
	/** Visible field label in selectors and validation labels. */
	label: string;
	/** Optional explanatory text for host-rendered field documentation. */
	description?: string;
	/** Unique field key, used verbatim. Dots are not interpreted as paths. */
	name: string;
	/** Shows the field but prevents selecting it or referencing it. */
	disabled?: boolean;
	/** Replaces the built-in operator list for this field. */
	operators?: ConditionOperator[];
	/** Defaults to fixed values only. Include `'field'` to allow comparing with another field of the same type. */
	valueSources?: Array<'value' | 'field'>;
}

/**
 * A field the host offers for conditions.
 *
 * `values` (an option list) is only allowed on string-valued types (`string`, `enum`, `array`),
 * because option values are strings. Declaring it on `number`, `boolean`, `date`, `datetime`
 * or `object` is a type error and a runtime `TypeError`.
 */
export type ConditionField = ConditionFieldBase &
	(
		| { dataType: 'number' | 'boolean' | 'date' | 'datetime' | 'object'; options?: never }
		| {
				dataType?: 'string' | 'enum' | 'array';
				/** For `array`, turns the field into an option set (hasAny/hasAll/hasNone). */
				options?: ConditionOption[];
		  }
	);

/** A leaf rule. It carries no editor IDs. A missing `valueSource` means `value` is a fixed value. */
export interface ConditionRule {
	/** Catalog field compared by this rule. */
	field: string;
	/** Operator offered for the selected field. */
	operator: string;
	/** Fixed value or referenced field name, according to `valueSource`. */
	value: unknown;
	/** Omit for a fixed value; `field` treats `value` as another field name. */
	valueSource?: 'field';
}

/** A group. The root and nested groups share this shape; `not` negates the whole group. */
export interface ConditionValue {
	/** Logical combination of child rules and groups. */
	combinator: 'and' | 'or';
	/** Negates the result of the whole group. */
	not: boolean;
	/** Ordered child nodes. Nested groups are never empty. */
	rules: Array<ConditionRule | ConditionValue>;
}

/** Field catalog and group limits shared by the editor, parser and JSON Schema builder. */
export interface ConditionCatalog {
	/** Selectable fields. Names must be unique and are used verbatim in rules. */
	fields: ConditionField[];
	/** Maximum group depth including the root. Default 5. Must be a positive integer. */
	maxLevels?: number;
	/** Default true. When false, `not: true` is rejected and the editor hides the toggle. */
	allowNot?: boolean;
}

/** A model the host can call. `id` is opaque to Axc. */
export interface ModelOption {
	/** Opaque model identifier passed back to the host transport. */
	id: string;
	/** Visible model label. */
	label: string;
	/** Optional provider group displayed above the model. */
	provider?: string;
}

/** Inputs for building one condition-assistance request. */
export interface ConditionAssistRequestOptions {
	/** Opaque model identifier from `AssistTransport.models`. */
	model: string;
	/** Non-empty natural-language requirement. */
	requirement: string;
	/** Current editable condition included as context for the model. */
	current: ConditionValue;
	/** Field catalog and group limits used for both the prompt and response schema. */
	catalog: ConditionCatalog;
}

/** What Axc hands to the host for one model call. Axc never performs network requests itself. */
export interface AssistRequest {
	/** Selected opaque model identifier. */
	model: string;
	/** Fully rendered natural-language prompt. */
	prompt: string;
	/** JSON Schema 2020-12 that the parsed model response must satisfy. */
	response_schema: ConditionSchema;
}

/**
 * Host-provided model access. `generate` must resolve to already-parsed JSON (not text, not an HTTP envelope).
 * `signal` aborts when the user cancels or the request becomes stale; whether the provider stops work is up to the host.
 */
export interface AssistTransport {
	/** Models offered in the assistant picker. */
	models: ModelOption[];
	/** Host model call returning already-parsed JSON, not text or an HTTP envelope. */
	generate: (request: AssistRequest, signal: AbortSignal) => Promise<unknown>;
}

/** A validated assist candidate. It is only written back when the user applies it. */
export interface AssistResult<T> {
	/** Model-authored explanation shown during candidate review. */
	explanation: string;
	/** Parsed candidate value; applying it is a separate user action. */
	value: T;
}
