import { forwardRef, lazy, Suspense, type ComponentPropsWithoutRef } from 'react';
import { Spin, TextArea } from '@douyinfe/semi-ui';
import {
	AssistAction,
	ConditionValidationError,
	type AssistResult,
	type AssistTransport,
	type ConditionIssue,
} from '@axclogo/uikit/condition';
import { words } from '../core/locales/index.js';
import { useThemeMode } from './theme.js';
const Code = lazy(async () => ({ default: (await import('@axclogo/uikit/code-editor')).CodeEditor }));
const Json = lazy(async () => ({
	default: (await import('@axclogo/uikit/json-editor/codemirror')).CodeMirrorSourceEditor,
}));
const JsonEditor = lazy(async () => ({ default: (await import('@axclogo/uikit/json-editor')).JsonEditor }));
/**
 * Edit JSON text with the JSON editor's parameter tree and source modes. Tree edits are stored as JSON text
 * with two-space indentation; source text, including invalid text, is stored as typed.
 */
export function JsonText({ value, onChange }: { value: string; onChange: (text: string) => void }) {
	return (
		<Suspense fallback={<Spin size="small" />}>
			<JsonEditor
				content={{ kind: 'text', text: value }}
				onChange={(content) =>
					onChange(content.kind === 'text' ? content.text : JSON.stringify(content.value, null, 2))
				}
			/>
		</Suspense>
	);
}
export function JsonView({ value, label }: { value: unknown; label: string }) {
	const theme = useThemeMode();
	return (
		<Suspense fallback={<Spin size="small" />}>
			<Json readOnly value={JSON.stringify(value, null, 2)} label={label} theme={theme} onChange={() => {}} />
		</Suspense>
	);
}
export function Source({ value, label, onChange }: { value: string; label: string; onChange: (s: string) => void }) {
	const theme = useThemeMode();
	return (
		<Suspense fallback={<Spin size="small" />}>
			<Code label={label} value={value} theme={theme} onChange={onChange} />
		</Suspense>
	);
}
function textCandidate(input: unknown): AssistResult<string> {
	const issues: ConditionIssue[] = [];
	if (!input || typeof input !== 'object' || Array.isArray(input))
		throw new ConditionValidationError([{ code: 'type', path: [], params: { expected: 'object' } }]);
	const record = input as Record<string, unknown>;
	for (const key of Object.keys(record))
		if (key !== 'explanation' && key !== 'value') issues.push({ code: 'unknownKey', path: [key], params: { key } });
	for (const key of ['explanation', 'value'] as const) {
		if (typeof record[key] !== 'string') issues.push({ code: 'type', path: [key], params: { expected: 'string' } });
		else if (key === 'explanation' && !record[key].trim()) issues.push({ code: 'required', path: [key] });
	}
	if (issues.length) throw new ConditionValidationError(issues);
	return { explanation: record.explanation as string, value: record.value as string };
}
/** Props for assistance on one plugin-owned text field. */
export interface PluginTextAssistProps extends Omit<ComponentPropsWithoutRef<'div'>, 'children'> {
	/** Host-side model access; no network request is made by UIKit. */
	assist: AssistTransport;
	/** Host-defined context describing the field and available plugin data. */
	context: unknown;
	/** Current field text. */
	value: string;
	/** Called only after the user adopts a reviewed candidate. */
	onApply: (text: string) => void;
	/** Human-readable field name used in the request and preview label. */
	target: string;
}
/** Offer a reviewed text draft for a plugin-owned field. Only adoption calls onApply. */
export const PluginTextAssist = forwardRef<HTMLDivElement, PluginTextAssistProps>(function PluginTextAssist(
	{ assist, context, value, onApply, target, className, style, ...htmlProps },
	ref,
) {
	const current = { target, context, value };
	return (
		<AssistAction
			{...htmlProps}
			ref={ref}
			className={className}
			style={style}
			transport={assist}
			current={current}
			label={words.assist}
			build={(model, requirement) => ({
				model,
				prompt: JSON.stringify({ target, context, current: value, requirement }),
				response_schema: {
					type: 'object',
					additionalProperties: false,
					required: ['explanation', 'value'],
					properties: { explanation: { type: 'string' }, value: { type: 'string' } },
				},
			})}
			parse={textCandidate}
			validate={() => []}
			preview={(text, change) => <TextArea rows={3} aria-label={target} value={text} onChange={change} />}
			onApply={onApply}
		/>
	);
});
