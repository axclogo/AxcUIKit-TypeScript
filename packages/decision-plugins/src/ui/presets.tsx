import type { DecisionPlugin, PluginEditorProps, PluginParameter, ResourceService } from '../types.js';
import { httpRequest, javascript, requiredText, validateHttp } from '../execute.js';
import { useState } from 'react';
import { Button, Input, Select, TextArea, Typography } from '@douyinfe/semi-ui';
import { IconPlus } from '@douyinfe/semi-icons';
import { JsonText, PluginTextAssist, Source } from './editors.js';
import { Field, Hint } from './field.js';
import { EditableList, RemoveButton } from './list.js';
import { words as l } from '../core/locales/index.js';
const methods = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'].map((m) => ({ value: m, label: m }));
const sources = [
	{ value: 'literal', label: l.literal },
	{ value: 'input', label: l.input },
];
function TextField({
	p,
	name,
	label,
	source = false,
}: {
	p: PluginEditorProps;
	name: string;
	label: string;
	source?: boolean;
}) {
	const value = p.config[name] as string,
		change = (v: string) => p.onChange({ ...p.config, [name]: v });
	return (
		<>
			<Field label={label} required tall>
				{() =>
					source ? (
						<Source value={value} label={label} onChange={change} />
					) : (
						<TextArea rows={3} aria-label={label} value={value} onChange={change} />
					)
				}
			</Field>
			{p.assist && (
				<div className="axc-plugin-indent">
					<PluginTextAssist
						assist={p.assist}
						value={value}
						onApply={change}
						target={label}
						context={{ inputs: p.inputs, outputs: p.outputs }}
					/>
				</div>
			)}
		</>
	);
}
function Params({ p, name }: { p: PluginEditorProps; name: 'query' | 'headers' }) {
	const rows = p.config[name] as PluginParameter[];
	const update = (next: PluginParameter[]) => p.onChange({ ...p.config, [name]: next });
	const inputs = Object.keys(p.inputs).map((k) => ({ value: k, label: k }));
	return (
		<EditableList
			title={l[name]}
			columns={[l.key, l.valueSource, l.value]}
			addText={l.add}
			onAdd={() => update([...rows, { key: '', source: 'literal', value: '' }])}
		>
			{rows.map((row, i) => {
				const patch = (change: Partial<PluginParameter>) =>
					update(rows.map((v, j) => (i === j ? { ...v, ...change } : v)));
				return (
					<div key={i} className="axc-plugin-row">
						<Input
							size="small"
							aria-label={l.key}
							placeholder={l.key}
							value={row.key as string}
							onChange={(key) => patch({ key })}
						/>
						<Hint label={l.valueSource}>
							{(labelId) => (
								<Select
									aria-labelledby={labelId}
									size="small"
									optionList={sources}
									value={row.source as string}
									onChange={(source) => patch({ source: source === 'input' ? 'input' : 'literal', value: '' })}
								/>
							)}
						</Hint>
						{row.source === 'input' ? (
							<Hint label={l.value}>
								{(labelId) => (
									<Select
										aria-labelledby={labelId}
										size="small"
										placeholder={l.input}
										optionList={inputs}
										value={(row.value as string) || undefined}
										onChange={(value) => patch({ value: String(value) })}
									/>
								)}
							</Hint>
						) : (
							<Input
								size="small"
								aria-label={l.value}
								placeholder={l.value}
								value={row.value as string}
								onChange={(value) => patch({ value })}
							/>
						)}
						<RemoveButton
							label={l.remove + ' · ' + ((row.key as string) || String(i + 1))}
							onClick={() => update(rows.filter((_, j) => j !== i))}
						/>
					</div>
				);
			})}
		</EditableList>
	);
}
function HttpEditor(p: PluginEditorProps) {
	return (
		<>
			<Field label={l.request} required>
				{() => (
					<div className="axc-plugin-inline">
						<Hint label={l.method}>
							{(labelId) => (
								<Select
									aria-labelledby={labelId}
									size="small"
									optionList={methods}
									value={p.config.method as string}
									onChange={(method) => p.onChange({ ...p.config, method: String(method) })}
								/>
							)}
						</Hint>
						<Input
							size="small"
							className="axc-plugin-grow"
							aria-label={l.url}
							placeholder={l.url}
							value={p.config.url as string}
							onChange={(url) => p.onChange({ ...p.config, url })}
						/>
					</div>
				)}
			</Field>
			<Params p={p} name="query" />
			<Params p={p} name="headers" />
			<Body p={p} />
		</>
	);
}
/**
 * The optional JSON body. An empty body is sent as no body, so it shows only an add action; adding starts
 * from `{}` in the JSON editor and removing clears it. Clearing the source text keeps the editor open.
 */
function Body({ p }: { p: PluginEditorProps }) {
	const body = p.config.body as string;
	const [open, setOpen] = useState(body !== '');
	const change = (next: string) => p.onChange({ ...p.config, body: next });
	if (!open && body === '')
		return (
			<Field label={l.body}>
				{() => (
					<Button
						size="small"
						theme="borderless"
						icon={<IconPlus aria-hidden />}
						aria-label={l.add + ' · ' + l.body}
						onClick={() => {
							setOpen(true);
							change('{}');
						}}
					>
						{l.add}
					</Button>
				)}
			</Field>
		);
	return (
		<Field label={l.body} tall>
			{(labelId) => (
				<div role="group" aria-labelledby={labelId} className="axc-plugin-stack">
					<JsonText value={body} onChange={change} />
					<div className="axc-plugin-inline">
						<Typography.Text type="tertiary" size="small" className="axc-plugin-grow">
							{l.bodyHint}
						</Typography.Text>
						<RemoveButton
							label={l.remove + ' · ' + l.body}
							onClick={() => {
								setOpen(false);
								change('');
							}}
						/>
					</div>
				</div>
			)}
		</Field>
	);
}
function ResourceEditor({
	id,
	service,
	...p
}: PluginEditorProps & { id: 'ai' | 'model' | 'script'; service?: ResourceService }) {
	const resources = service?.resources;
	const selected = resources?.findIndex((r) => r.id === p.config.id && r.version === p.config.version) ?? -1;
	const options = (resources ?? []).map((resource, index) => ({
		value: index,
		label: `${resource.label} · ${resource.version}`,
	}));
	return (
		<>
			<Field label={l.resource} required>
				{() => (
					<div className="axc-plugin-inline">
						<Hint label={l.resource} message={selected < 0 && resources?.length ? l.required : undefined}>
							{(labelId) => (
								<Select
									aria-labelledby={labelId}
									size="small"
									disabled={!resources?.length}
									validateStatus={selected < 0 && resources?.length ? 'error' : 'default'}
									optionList={options}
									value={selected < 0 ? undefined : selected}
									placeholder={
										p.config.id
											? `${p.config.id} · ${p.config.version}`
											: resources?.length
												? l.required
												: resources
													? l.empty
													: l.catalog
									}
									onChange={(index) => {
										const resource = resources![Number(index)];
										p.onChange({ ...p.config, id: resource.id, version: resource.version });
									}}
								/>
							)}
						</Hint>
						{service?.actions}
					</div>
				)}
			</Field>
			{id === 'ai' && <TextField p={p} name="prompt" label={l.prompt} />}
		</>
	);
}
/**
 * Create five independent browser presets. Resource catalogs and invokers are host-owned.
 * Missing integrations and invalid configurations throw TypeError; host invocation failures propagate.
 */
export function builtinDecisionPlugins(
	options: { ai?: ResourceService; model?: ResourceService; script?: ResourceService } = {},
): DecisionPlugin[] {
	const resource = (id: 'ai' | 'model' | 'script'): DecisionPlugin => {
		const service = options[id];
		const resources = service?.resources;
		const unavailable = !resources ? l.catalog : !service?.invoke ? l.executor : undefined;
		return {
			id,
			label: l[id],
			initialConfig: () => ({ id: '', version: '', ...(id === 'ai' ? { prompt: '' } : {}) }),
			unavailable,
			validate(config) {
				if (!resources) throw new TypeError(l.catalog);
				if (!resources.some((r) => r.id === config.id && r.version === config.version)) throw new TypeError(l.required);
				if (id === 'ai') requiredText(config, 'prompt');
			},
			async execute(call) {
				if (unavailable) throw new TypeError(unavailable);
				const result = await service!.invoke!(
					{ id: call.config.id as string, version: call.config.version as string },
					call,
				);
				if (id === 'ai' && typeof result !== 'string') throw new TypeError('Expected raw AI text');
				return result;
			},
			renderEditor: (p) => <ResourceEditor {...p} id={id} service={service} />,
		};
	};
	return [
		resource('ai'),
		resource('model'),
		{
			id: 'javascript',
			label: l.js,
			initialConfig: () => ({ code: 'return input;' }),
			renderEditor: (p) => <TextField p={p} name="code" label={l.code} source />,
			validate(c) {
				requiredText(c, 'code');
			},
			execute: javascript,
		},
		{
			id: 'http',
			label: l.http,
			initialConfig: () => ({ method: 'GET', url: '', headers: [], query: [], body: '' }),
			renderEditor: (p) => <HttpEditor {...p} />,
			validate: validateHttp,
			execute: httpRequest,
			requireTest: true,
		},
		resource('script'),
	];
}
