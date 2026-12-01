import { Radio, RadioGroup, Spin, Typography } from '@douyinfe/semi-ui';
import { lazy, Suspense, useId, useMemo, useState } from 'react';
import { JsonValidationError, parseJsonContent, type JsonContent, type JsonValue } from './core/index.js';
import type { ParamObjectEditorProps } from './ParamObjectEditor.js';
import { ParamEditor } from './internal/ParamEditor.js';
import { checkFields } from './core/fields.js';
import { words } from './core/locales/index.js';
import { useThemeMode } from './internal/theme.js';

export type JsonObjectEditorMode = 'params' | 'json';

export interface JsonObjectEditorProps extends Omit<ParamObjectEditorProps, 'value' | 'onChange'> {
	content: JsonContent;
	onChange: (content: JsonContent) => void;
	onValidValueChange?: (value: JsonValue, content: JsonContent) => void;
	mode?: JsonObjectEditorMode;
	defaultMode?: JsonObjectEditorMode;
	onModeChange?: (mode: JsonObjectEditorMode) => void;
	jsonHeight?: number | string;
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
export function JsonObjectEditor({
	content,
	onChange,
	onValidValueChange,
	mode,
	defaultMode = 'params',
	onModeChange,
	jsonHeight = 220,
	jsonPlaceholder = '{}',
	className,
	fields,
	rootField,
	...paramProps
}: JsonObjectEditorProps) {
	const theme = useThemeMode();
	const field = fields ? { ...rootField, fields } : rootField;
	checkFields(field, paramProps.renderFileInput !== undefined);
	const issuesId = useId();
	const [paramsValid, setParamsValid] = useState(true);
	const parsed = useMemo(() => tryParse(content), [content]);
	const [localMode, setLocalMode] = useState<JsonObjectEditorMode>(defaultMode);
	const showing = parsed.error ? 'json' : (mode ?? localMode);
	if (mode === undefined && localMode === 'params' && parsed.error) setLocalMode('json');

	const source = content.kind === 'text' ? content.text : JSON.stringify(content.value, null, 2);
	const editable = !paramProps.disabled && !paramProps.readOnly;
	const changeMode = (next: JsonObjectEditorMode) => {
		if (next === showing) return;
		if (next === 'json' && editable) {
			const text = JSON.stringify(parsed.value, null, 2);
			if (content.kind !== 'text' || text !== content.text) onChange({ kind: 'text', text });
		}
		if (mode === undefined) setLocalMode(next);
		onModeChange?.(next);
	};

	return (
		<div className={className ? 'axc-json ' + className : 'axc-json'}>
			<div className="axc-json-modes">
				<RadioGroup
					type="button"
					buttonSize="small"
					aria-label={words.params + ' / ' + words.json}
					value={showing}
					onChange={(event) => changeMode(event.target.value as JsonObjectEditorMode)}
				>
					<Radio value="params" disabled={paramProps.disabled || Boolean(parsed.error)}>
						{words.params}
					</Radio>
					<Radio value="json" disabled={paramProps.disabled || (showing === 'params' && editable && !paramsValid)}>
						{words.json}
					</Radio>
				</RadioGroup>
			</div>
			{showing === 'params' && parsed.value !== undefined ? (
				<ParamEditor
					onDraftValidityChange={setParamsValid}
					{...paramProps}
					rootField={field}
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
							theme={theme}
							describedBy={parsed.error ? issuesId : undefined}
							value={source}
							height={jsonHeight}
							placeholder={jsonPlaceholder}
							disabled={paramProps.disabled}
							readOnly={paramProps.readOnly}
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
}
