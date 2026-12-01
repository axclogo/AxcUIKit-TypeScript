import type { JsonField, JsonFieldDefinition, JsonValue } from './core/index.js';
import { ParamEditor } from './internal/ParamEditor.js';
import { checkFields } from './core/fields.js';
import type { RenderFileInput } from './internal/context.js';
export interface ParamObjectEditorProps {
	value: JsonValue;
	onChange: (value: JsonValue) => void;
	fields?: readonly JsonField[];
	/** Metadata for any root type. Explicit fields override rootField.fields. */
	rootField?: JsonFieldDefinition;
	/** Renders the host's file picker. Required when any field has type `file`. */
	renderFileInput?: RenderFileInput;
	/** Maps a stored file reference to the name shown in read-only mode. Defaults to the reference itself. */
	getFileName?: (reference: string) => string;
	schemaMode?: 'form' | 'rows';
	allowExtraParams?: boolean;
	emptyLabel?: string;
	extraLabel?: string;
	/** Presentation state only; missing keys and order are preserved. */
	disabledKeys?: readonly string[];
	onDisabledKeysChange?: (keys: string[]) => void;
	readOnly?: boolean;
	disabled?: boolean;
	className?: string;
}
/** Edits any JSON value as a tree, emitting only complete JSON drafts. Invalid metadata throws JsonConfigurationError. */
export function ParamObjectEditor({ fields, rootField, ...props }: ParamObjectEditorProps) {
	const field = fields ? { ...rootField, fields } : rootField;
	checkFields(field, props.renderFileInput !== undefined);
	return <ParamEditor {...props} rootField={field} />;
}
