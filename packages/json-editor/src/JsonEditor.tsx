import { Radio, RadioGroup, Spin, Typography } from '@douyinfe/semi-ui';
import { forwardRef, lazy, Suspense, useId, useMemo, useState } from 'react';
import { JsonValidationError, parseJsonContent, type JsonContent, type JsonValue } from './core/index.js';
import type { JsonTreeEditorProps } from './JsonTreeEditor.js';
import { ParamEditor } from './internal/ParamEditor.js';
import { resolveRootField } from './core/fields.js';
import { words } from './core/locales/index.js';

/** Editing modes supported by `JsonEditor`. */
export type JsonEditorMode = 'params' | 'json';

/** Props for the combined tree and JSON source editor. Native div attributes are applied to its outer frame. */
export interface JsonEditorProps extends Omit<JsonTreeEditorProps, 'value' | 'onChange' | 'content'> {
	/** Controlled value or source text, including malformed source. */
	content: JsonContent;
	/** Receives value or source content after every user edit. */
	onChange: (content: JsonContent) => void;
	/** Follows `onChange` for edits that produce valid JSON. Mode switches do not call it. */
	onValidValueChange?: (value: JsonValue, content: JsonContent) => void;
	/** Controlled editing mode. Invalid source is always displayed in JSON mode. */
	mode?: JsonEditorMode;
	/** Initial editing mode when `mode` is omitted. Defaults to `params`. */
	defaultMode?: JsonEditorMode;
	/** Reports mode changes requested through the mode switch. */
	onModeChange?: (mode: JsonEditorMode) => void;
	/** Fixed source editor height. Defaults to 220px. */
	jsonHeight?: number | string;
	/** Source editor placeholder. Defaults to `{}`. */
	jsonPlaceholder?: string;
}

// The CodeMirror adapter loads only when source mode is first shown, so the tree editor never pays for it.
const SourceEditor = lazy(() =>
	import('@axclogo/uikit/json-editor/codemirror').then((module) => ({ default: module.CodeMirrorSourceEditor })),
);

function tryParse(content: JsonContent) {
	if (content.kind === 'value') return { value: content.value };
	try {
		return { value: parseJsonContent(content) };
	} catch (error) {
		if (error instanceof JsonValidationError) return { error };
		throw error;
	}
}

/** Edits any JSON value as a tree or source, retaining malformed text. Invalid field configuration, including a file field without `renderFileInput`, throws JsonConfigurationError. */
export const JsonEditor = forwardRef<HTMLDivElement, JsonEditorProps>(function JsonEditor(
	{
		content,
		onChange,
		onValidValueChange,
		mode,
		defaultMode = 'params',
		onModeChange,
		jsonHeight = 220,
		jsonPlaceholder = '{}',
		fields,
		rootField,
		renderFileInput,
		getFileName,
		allowExtraParams,
		emptyLabel,
		extraLabel,
		readOnly,
		disabled,
		className,
		style,
		...htmlProps
	},
	ref,
) {
	const field = resolveRootField(fields, rootField, renderFileInput !== undefined);
	const issuesId = useId();
	const [paramsValid, setParamsValid] = useState(true);
	const parsed = useMemo(() => tryParse(content), [content]);
	const [localMode, setLocalMode] = useState<JsonEditorMode>(defaultMode);
	const showing = parsed.error ? 'json' : (mode ?? localMode);
	if (mode === undefined && localMode === 'params' && parsed.error) setLocalMode('json');

	const source = content.kind === 'text' ? content.text : JSON.stringify(content.value, null, 2);
	const editable = !disabled && !readOnly;
	const changeMode = (next: JsonEditorMode) => {
		if (next === 'json' && editable) {
			const text = JSON.stringify(parsed.value, null, 2);
			if (content.kind !== 'text' || text !== content.text) onChange({ kind: 'text', text });
		}
		if (mode === undefined) setLocalMode(next);
		onModeChange?.(next);
	};
	const paramProps = {
		rootField: field,
		renderFileInput,
		getFileName,
		allowExtraParams,
		emptyLabel,
		extraLabel,
		readOnly,
		disabled,
	};

	return (
		<div {...htmlProps} ref={ref} className={className ? 'axc-json ' + className : 'axc-json'} style={style}>
			<div className="axc-json-modes">
				<RadioGroup
					type="button"
					buttonSize="small"
					aria-label={words.params + ' / ' + words.json}
					value={showing}
					onChange={(event) => changeMode(event.target.value as JsonEditorMode)}
				>
					<Radio value="params" disabled={disabled || Boolean(parsed.error)}>
						{words.params}
					</Radio>
					<Radio value="json" disabled={disabled || (showing === 'params' && editable && !paramsValid)}>
						{words.json}
					</Radio>
				</RadioGroup>
			</div>
			{showing === 'params' && parsed.value !== undefined ? (
				<ParamEditor
					onDraftValidityChange={setParamsValid}
					{...paramProps}
					value={parsed.value}
					onChange={(value) => {
						const next: JsonContent = { kind: 'value', value };
						onChange(next);
						onValidValueChange?.(value, next);
					}}
				/>
			) : (
				<div className="axc-json-source">
					<Suspense fallback={<Spin />}>
						<SourceEditor
							label={words.json}
							describedBy={parsed.error ? issuesId : undefined}
							value={source}
							height={jsonHeight}
							placeholder={jsonPlaceholder}
							disabled={disabled}
							readOnly={readOnly}
							invalid={Boolean(parsed.error)}
							onChange={(text) => {
								const next: JsonContent = { kind: 'text', text };
								onChange(next);
								if (onValidValueChange) {
									const value = tryParse(next).value;
									if (value !== undefined) onValidValueChange(value, next);
								}
							}}
						/>
					</Suspense>
					{parsed.error && (
						<div id={issuesId}>
							{parsed.error.issues.map((issue, index) => (
								<div key={index} role="alert">
									<Typography.Text type="danger" size="small">
										{words.issues[issue.code]}
									</Typography.Text>
								</div>
							))}
						</div>
					)}
				</div>
			)}
		</div>
	);
});
