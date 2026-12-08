# JSON editor

A controlled React editor for any JSON value: object, array, string, number, boolean or null. `ParamObjectEditor` renders a tree; `JsonObjectEditor` adds JSON source mode. The editors are built from Semi UI components and their text is Chinese.

## Install

```sh
npm install @axclogo/uikit @douyinfe/semi-ui @douyinfe/semi-icons
```

React, React DOM, `@douyinfe/semi-ui` and `@douyinfe/semi-icons` (2.79.0) are peer dependencies. The host imports `semi.min.css` once, provides its own `LocaleProvider`, and switches dark mode with `body[theme-mode="dark"]`; the library neither imports Semi CSS nor wraps providers. Import the editors from `@axclogo/uikit/json-editor`, React-free parsing from `@axclogo/uikit/json-editor/core` and the layout stylesheet from `@axclogo/uikit/json-editor/styles.css`. Source mode loads `@axclogo/uikit/json-editor/codemirror` (CodeMirror) lazily the first time it is shown, so the tree editor never loads CodeMirror at import time.

```tsx
import { useState } from 'react';
import { JsonObjectEditor, type JsonContent, type JsonField } from '@axclogo/uikit/json-editor';
import '@axclogo/uikit/json-editor/styles.css';
const fields: JsonField[] = [
	{ name: 'verbose', label: '详细日志', type: 'boolean' },
	{ name: 'timeouts', type: 'object', fields: [{ name: 'seconds', type: 'number', default: 3, required: true }] },
	{ name: 'tags', type: 'array', items: { type: 'string', description: '标签', default: 'new' } },
];
export function Settings() {
	const [content, setContent] = useState<JsonContent>({ kind: 'value', value: { verbose: false, timeouts: {} } });
	return <JsonObjectEditor content={content} onChange={setContent} fields={fields} />;
}
```

## Tree editing

`ParamObjectEditor` takes `value: JsonValue` and `onChange(value: JsonValue)`. Every root type supports tree editing and changing its type. The root cannot be removed. A blank new object row is local until named. An unfinished rename, duplicate key or invalid number stays in the tree and delays emission until fixed. Existing empty-string keys are preserved; use source mode to create new empty-string keys. Empty containers, empty strings, zero, false and null are preserved. Numeric and array-length constraint violations are reported as invalid drafts in the field UI; the complete JSON value remains editable and is still emitted.

`JsonFieldDefinition` is rendering metadata for any value. `JsonField` adds `name` for an object property. `fields` describes root object properties. `rootField` describes any root, including arrays and primitives; explicit `fields` overrides `rootField.fields`. For example, `rootField={{ type: 'array', items: { type: 'number', default: 0 } }}` edits an array of numbers. No metadata is required for schema-free editing.

Definitions recursively support:

- `fields`: named properties of an object. Missing declared fields appear without being persisted.
- `items`: one definition for every array element, including object or array elements.
- `label`, `description`, `type`, `required`, `options`, `default`, `multiline`, `multiple`, and `format` at each level.
- `minimum`, `maximum`, `minItems`, and `maxItems` for inclusive numeric bounds and array element counts.
- `additionalProperties`: `true` or omitted permits schema-free extra properties; `false` hides their tree controls while preserving data; a definition applies metadata to every extra property.

`required` only displays a red `*` immediately left of the name, with a `必填` tooltip. Type mismatches remain editable with their actual JSON type. Numeric and array-length constraints appear beside the field name; violations turn the constraint red, mark the value control invalid where one exists, and show a tooltip. Hosts own required/type/enum/format/business validation and decide whether a reported draft may be accepted. `options` accepts any JSON value (including null and structured values); labels are optional. Existing out-of-list values remain selectable. `multiple` selects an array of option values. Defaults appear as primitive placeholders and are applied only through explicit Add actions, including adding array elements. Refreshing values or metadata never writes defaults.

`format: 'date' | 'date-time'` shows a Semi `DatePicker`. Values outside the format (invalid strings, offsets) stay as supplied until the user picks a date.

`allowExtraParams` overrides root `additionalProperties` visibility only; it never deletes hidden values. `emptyLabel` names the schema-free root add group; `extraLabel` names the root extras group. Nested metadata controls its own extra properties. Identity, focus and expansion survive equal-value refreshes and ordinary external updates.

## Advanced fields

`advanced: true` on an entry of `fields` (root or nested object) groups it into one section row titled `高级配置（N）`, collapsed by default and placed after the regular fields. It is presentation only: values, `onChange` output, key order and validation do not change, and required advanced fields keep their red `*`. When a collapsed section contains invalid values, its title turns red and a tooltip reports how many entries need fixing; no row is added. The expanded state is local UI state and is never emitted.

`advanced` is valid only on object properties. On a root definition, `items` or an `additionalProperties` template it throws `JsonConfigurationError` (a `TypeError`) with the issue code `invalid_advanced_field`. JSON Schema has no standard keyword for this and `jsonSchemaToField` does not invent one, so schema conversion never sets `advanced`; add it to the converted fields in host code.

## JSON source

`JsonContent = { kind: 'value'; value: JsonValue } | { kind: 'text'; text: string }` distinguishes values from source text, including a string root from its JSON-encoded source. Keep the entire `onChange` result, including invalid text. `onValidValueChange(value, content)` follows `onChange` for user edits producing any valid JSON value. Mode switches alone do not call it.

`defaultMode` sets the initial mode; `mode` controls it. `onModeChange` reports allowed switches. Invalid source displays in JSON mode and blocks parameters. An invalid tree draft blocks an editable switch to JSON. Switching to JSON formats once with two-space indentation. Switching to parameters preserves the original source until the tree is edited. These rules apply equally to every root type.

`readOnly` permits reading, copying, expansion and mode switches without emitting changes. `disabled` stops editing and actions, including mode switches. `jsonHeight` and `jsonPlaceholder` configure the source control. Typed host props are trusted; use core parsers for unknown input.

## JSON Schema conversion

```tsx
import { jsonSchemaToField } from '@axclogo/uikit/json-editor/core';

const rootField = jsonSchemaToField({
	$schema: 'https://json-schema.org/draft/2020-12/schema',
	type: 'object',
	properties: {
		entries: {
			type: 'array',
			items: {
				type: 'object',
				properties: {
					day: { type: 'string', format: 'date', title: 'Day' },
				},
				required: ['day'],
				additionalProperties: false,
			},
		},
	},
	additionalProperties: false,
});
// <JsonObjectEditor rootField={rootField} content={content} onChange={setContent} />
// For property definitions alone: rootField.fields.
```

`jsonSchemaToField(schema: unknown): JsonFieldDefinition` is a React-free, synchronous structural conversion for a [JSON Schema draft 2020-12](https://json-schema.org/draft/2020-12/json-schema-core) subset. It checks supported schema shapes, not instance data or business constraints. It resolves local JSON Pointer references without fetching resources, never applies defaults to data and never validates defaults against type/enum. The returned definition covers the root so that root arrays, scalar annotations and additionalProperties are retained.

Supported keywords/forms:

- `$schema`: optional exact `https://json-schema.org/draft/2020-12/schema` dialect declaration; no version field is emitted.
- `$defs`, `$ref`: local JSON Pointer and `$anchor` references, including nested references and `$ref` siblings. Definitions are converted on demand; repeated recursive references become visible description notes.
- `type`: one JSON type or a nonempty unique type array. `integer` uses a number control. Nullable single-type unions retain the non-null control and note null; broader unions omit a misleading single type.
- `anyOf`, `oneOf`: nullable and object variants are merged conservatively. Object fields are unioned, options are unioned when every branch has them, and only properties required by every non-null branch remain required. `oneOf` always adds a visible limitation note; overlapping enum options are omitted because the editor does not enforce exactly-one-branch matching.
- `allOf`: numeric/array bounds use the strictest intersection and enum options are intersected. Open object fields are unioned; closed object branches intersect their allowed property names, and impossible required combinations throw `unsupported_schema_value`.
- `properties`, `required`: recursively converted `fields` and required markers. Names absent from properties receive definitions, using additionalProperties metadata when supplied.
- `items`: one recursively converted schema for all elements.
- `additionalProperties`: boolean or recursively converted schema, controlling extra-property presentation only.
- `enum`, `const`: nonempty enums and single const values become JSON-valued options without coercion; using both intersects their values.
- `not`: validated and preserved as a visible description note, including `not: {}`.
- `discriminator`: validated annotation, preserved as a visible description note.
- `title`, `description`: string label/description annotations.
- `default`: any finite JSON value, preserved as metadata.
- `format`: `date` or `date-time` renders a Semi DatePicker; other format names are preserved as description notes.
- `minimum`, `maximum`: finite JSON numbers, preserved as inclusive numeric bounds.
- `minItems`, `maxItems`: non-negative integers, preserved as inclusive array element-count bounds.

Validation-only keywords without dedicated field metadata are also preserved as human-readable description notes: `minLength`, `maxLength`, `pattern`, `exclusiveMinimum`, `exclusiveMaximum`, `multipleOf`, `uniqueItems`, `minProperties`, `maxProperties`, and `dependentRequired`. `pattern` is compiled during conversion and malformed expressions throw. The host still owns validation; notes never claim that the editor enforced these constraints. Object, array and numeric applicators from union branches are ignored when that branch cannot admit the corresponding type.

An empty schema or boolean `true` produces unconstrained metadata. Boolean `false` schemas are unsupported when rendered, because the editor does not represent an always-rejecting validator; `additionalProperties: false` and `not: false` retain their specific meanings.

**Every encountered keyword outside the supported list throws; none are silently ignored.** Unsupported keywords include:

- External/dynamic references and resource metadata: `$dynamicRef`, `$id`, `$dynamicAnchor`, `$vocabulary`.
- Conditionals: `if`, `then`, `else`.
- Other applicators: `prefixItems`, `contains`, `minContains`, `maxContains`, `unevaluatedItems`, `unevaluatedProperties`, `patternProperties`, `propertyNames`, `dependentSchemas`.
- Other annotations: `examples`, `readOnly`, `writeOnly`, `deprecated`, `$comment`.
- Content keywords: `contentEncoding`, `contentMediaType`, `contentSchema`, and custom keywords.

Unsupported forms include external `$ref` values, other dialects, tuple `items` arrays, and rendered false schemas. Malformed supported structures also throw. Unsupported names inside default/enum **data** are ordinary literal keys, not schema keywords.

Failures throw `JsonConfigurationError extends TypeError` with `issues: readonly JsonIssue[]`. Each issue has `{ code, path, params }`; paths identify schema locations (for example `['properties', 'rows', 'items', 'contains']`). `unsupported_schema_keyword` includes `params.keyword`; `unsupported_schema_value` identifies unsupported forms; `invalid_schema` identifies malformed/non-JSON schema data. The converter stops at the first conversion failure; non-JSON input can contain multiple parser issues.

## File fields

`type: 'file'` stores an opaque string reference. File objects, uploading, lifetime management and display names belong to the host. Pass the host's picker through the typed `renderFileInput` prop of `ParamObjectEditor` or `JsonObjectEditor`; there is no fallback control. A file field without `renderFileInput` throws `JsonConfigurationError` (a `TypeError`) with `missing_file_input`, a metadata path and `{ prop: 'renderFileInput' }`, including in read-only, disabled and source views.

```ts
type RenderFileInput = (props: FileInputProps) => ReactNode;
interface FileInputProps {
	label: string;
	describedBy?: string;
	path?: readonly (string | number)[];
	value: string | undefined;
	onChange: (reference: string) => void;
	readOnly?: boolean;
	disabled?: boolean;
}
```

`value: undefined` means a missing field, distinct from an empty reference. `path` is the current JSON value path; it is undefined while this value or an ancestor belongs to an unnamed object draft. Call `onChange` only with a reference string. Honor `disabled`. In read-only mode the editor does not call `renderFileInput`: it shows the file name with `Typography.Text`, taken from the optional `getFileName(reference)` prop (default: the reference). A value of another JSON type is displayed as that actual type for host correction, not coerced into a reference.
This example keeps files in memory with Semi's `Upload`. A persistent application replaces the map with its own file service and durable references.

```tsx
import { useState } from 'react';
import { Button, Upload } from '@douyinfe/semi-ui';
import { ParamObjectEditor, type FileInputProps, type JsonValue } from '@axclogo/uikit/json-editor';
const files = new Map<string, string>();
function renderFileInput({ label, value, onChange, disabled }: FileInputProps) {
	return (
		<Upload
			action="#"
			showUploadList={false}
			disabled={disabled}
			beforeUpload={({ file }) => {
				const reference = crypto.randomUUID();
				files.set(reference, file.name);
				onChange(reference);
				return { shouldUpload: false };
			}}
		>
			<Button size="small" aria-label={label} disabled={disabled}>
				{value === undefined ? '选择文件' : files.get(value)}
			</Button>
		</Upload>
	);
}
export function AttachmentEditor() {
	const [value, setValue] = useState<JsonValue>({});
	return (
		<ParamObjectEditor
			value={value}
			onChange={setValue}
			fields={[{ name: 'attachment', type: 'file' }]}
			renderFileInput={renderFileInput}
			getFileName={(reference) => files.get(reference) ?? reference}
		/>
	);
}
```

## Appearance

The tree is one aligned grid with a header: an expand/collapse triangle, then the parameter name, its type and its value. Declared field names are fixed text; only the names of extra parameters are editable. A new parameter shows only its key `Input` (placeholder 参数名). Key errors (duplicate or missing), invalid numbers and constraint violations mark the relevant control or constraint with an error and show the message in a tooltip on hover or focus; they never add a row. Constraints use compact text such as `≥ 0、≤ 1` or `≥ 2 项、≤ 2 项` beside the field name, with the full text in its tooltip. A `description` sits behind an info icon with a tooltip and is linked to the value control through `aria-describedby`. Declared types appear as text; a type `Select` appears only for free-form values or to repair a value outside its declared type. Add, delete and expand actions are borderless `Button`s with icons and tooltips; adding to a collapsed container expands it. Booleans use `Switch`, option lists use a searchable `Select`, multi-line text uses `TextArea`, and the 参数/JSON switch is a `RadioGroup type="button"`.
The stylesheet only lays components out; colors and borders come from Semi tokens, so dark mode follows `body[theme-mode="dark"]`. The CodeMirror source view follows the same attribute. `readOnly` shows option values as text and file names with `Typography.Text`.

## Parsing outside React

```ts
import { JsonValidationError, parseJsonContent, parseJsonValue } from '@axclogo/uikit/json-editor/core';

const value = parseJsonValue([false, null, 0, '']);
try {
	parseJsonContent({ kind: 'text', text: '{"timeouts":[1e999]}' });
} catch (error) {
	if (!(error instanceof JsonValidationError)) throw error;
	// { code: 'invalid_value', path: ['timeouts', 0], params: {} }
}
```

`parseJsonValue` accepts finite JSON data at any root and preserves input identity. `parseJsonContent` additionally parses source with JavaScript JSON.parse; repeated source names have last-value semantics. `invalid_json` reports syntax errors; `invalid_value` reports non-JSON values, cycles, sparse entries or non-finite numbers. Empty source is invalid; the JSON string `""` is valid. Incorrect configuration uses structured TypeErrors: `duplicate_field` identifies repeated sibling field names; `missing_file_input` identifies file fields without `renderFileInput`; `invalid_advanced_field` identifies `advanced` outside an object property. These join the three Schema issue codes above. No version field or editor-only state is persisted.

The parameter grid preserves readable column widths in narrow containers and scrolls horizontally within its own frame. The named scroll region can receive keyboard focus; arrow keys scroll it when no editor control is focused.
