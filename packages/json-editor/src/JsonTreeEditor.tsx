import { forwardRef, type ComponentPropsWithoutRef } from 'react';
import type { JsonField, JsonFieldDefinition, JsonValue } from './core/index.js';
import { ParamEditor } from './internal/ParamEditor.js';
import { resolveRootField } from './core/fields.js';
import type { RenderFileInput } from './internal/context.js';

/** Props for the tree-only JSON editor. Native div attributes are applied to its scroll region. */
export interface JsonTreeEditorProps extends Omit<ComponentPropsWithoutRef<'div'>, 'onChange' | 'children'> {
	/** Controlled JSON value. Objects, arrays and primitive roots are supported. */
	value: JsonValue;
	/** Receives a complete JSON value after an edit that produces a valid draft. */
	onChange: (value: JsonValue) => void;
	/** Declared root object properties. Explicit fields override `rootField.fields`. */
	fields?: readonly JsonField[];
	/** Rendering metadata for any root type. */
	rootField?: JsonFieldDefinition;
	/** Renders the host's file picker. Required when any field has type `file`. */
	renderFileInput?: RenderFileInput;
	/** Maps a stored file reference to the name shown in read-only mode. Defaults to the reference itself. */
	getFileName?: (reference: string) => string;
	/** Overrides root `additionalProperties` visibility without deleting hidden values. */
	allowExtraParams?: boolean;
	/** Names the schema-free root add group. */
	emptyLabel?: string;
	/** Names the root extras group. */
	extraLabel?: string;
	/** Allows reading, copying, expansion and type inspection without emitting changes. */
	readOnly?: boolean;
	/** Disables editing and actions while preserving the current value. */
	disabled?: boolean;
}

/** Edits any JSON value as a tree, emitting only complete JSON drafts. Invalid metadata throws JsonConfigurationError. */
export const JsonTreeEditor = forwardRef<HTMLDivElement, JsonTreeEditorProps>(function JsonTreeEditor(
	{ fields, rootField, ...props },
	ref,
) {
	return (
		<ParamEditor
			{...props}
			ref={ref}
			rootField={resolveRootField(fields, rootField, props.renderFileInput !== undefined)}
		/>
	);
});
