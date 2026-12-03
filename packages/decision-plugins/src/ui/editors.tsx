import { lazy, Suspense } from 'react';
import { Spin, TextArea } from '@douyinfe/semi-ui';
import { AxcAssistAction, type AxcAssistResult, type AxcAssistTransport } from '@axclogo/uikit/condition';
import { words } from '../core/locales/index.js';
import { useThemeMode } from './theme.js';
const Code = lazy(async () => ({ default: (await import('@axclogo/uikit/code-editor')).CodeEditor }));
const Json = lazy(async () => ({
	default: (await import('@axclogo/uikit/json-editor/codemirror')).CodeMirrorSourceEditor,
}));
const JsonEditor = lazy(async () => ({ default: (await import('@axclogo/uikit/json-editor')).JsonObjectEditor }));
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
			<Json
				readOnly
				value={JSON.stringify(value, null, 2)}
				label={label}
				theme={theme}
				onChange={() => {}}
				height={140}
			/>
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
function textCandidate(input: unknown): AxcAssistResult<string> {
	if (
		!input ||
		typeof input !== 'object' ||
		!('explanation' in input) ||
		typeof input.explanation !== 'string' ||
		!('value' in input) ||
		typeof input.value !== 'string' ||
		Object.keys(input).length !== 2
	)
		throw new TypeError('Expected { explanation: string, value: string }');
	return { explanation: input.explanation, value: input.value };
}
/** Offer a reviewed text draft for a plugin-owned field. Only adoption calls onApply. */
export function PluginTextAssist({
	assist,
	context,
	value,
	onApply,
	target,
}: {
	assist: AxcAssistTransport;
	context: unknown;
	value: string;
	onApply: (text: string) => void;
	target: string;
}) {
	const current = { target, context, value };
	return (
		<AxcAssistAction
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
}
