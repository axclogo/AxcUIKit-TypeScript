import { forwardRef, useEffect, useRef, useState, type ComponentPropsWithoutRef, type ReactNode } from 'react';
import { Button, Checkbox, Select, Spin, TextArea, Typography } from '@douyinfe/semi-ui';
import type { Issue, IssuePath } from '@axclogo/uikit/shared';
import {
	ConditionEditor,
	ConditionAssist,
	conditionCatalogForEval,
	emptyCondition,
	type AssistTransport,
	type ConditionCatalog,
	type ConditionValue,
} from '@axclogo/uikit/condition';
import { words as l } from '../core/locales/index.js';
import type { DecisionPlugin, PluginEvaluator, PluginRunEvidence, PluginPlan, PluginReport } from '../types.js';
import type { JsonObject, JsonValue } from '@axclogo/uikit/json-editor';
import {
	isIdentifier,
	newPluginPlan,
	pluginConditionFields,
	recordInputs,
	indexDecisionPlugins,
	runPluginReport,
} from '../runtime.js';
import { JsonView } from './editors.js';
import { Field, Hint } from './field.js';
import { OutputBindings } from './mappings.js';
/** Props for the controlled plugin decision editor. Native section attributes apply to its root. */
export interface PluginDecisionEditorProps extends Omit<ComponentPropsWithoutRef<'section'>, 'children' | 'onChange'> {
	/** Controlled version-one plan. */
	value: PluginPlan;
	/** Receives the complete immutable plan after each edit. */
	onChange: (plan: PluginPlan) => void;
	/** Enables Save and receives the plan after plugin and evaluator validation succeed. */
	onSave?: (plan: PluginPlan) => void;
	/** Fields available to both condition gates and record input bindings. */
	catalog: ConditionCatalog;
	/** Enabled plugin descriptors; keep these stable across unrelated renders. */
	plugins: readonly DecisionPlugin[];
	/** Host Eval implementation used for validation, projection and both decision phases. */
	evaluator: PluginEvaluator;
	/** Records available to direct plugin tests and decision simulations. Optional in configuration-only mode. */
	samples?: readonly { id: string; label: string; record: JsonObject }[];
	/** Optional host model access for authoring assistance. */
	assist?: AssistTransport;
	/** Receives evaluator snapshots tagged as live plugin or sample results. */
	onEvidence?: (snapshot: PluginRunEvidence) => void;
	/** Host validation problems relative to the complete plan root; they annotate controls without changing `value`. */
	additionalIssues?: readonly Issue[];
	/** Set false for configuration-only authoring: hide every test/simulation entry and never call plugin execution. */
	allowExecution?: boolean;
	/** Optional rich renderer for a completed report phase; defaults to the read-only JSON view. */
	renderReport?: (report: PluginReport) => ReactNode;
}
const startsWith = (path: IssuePath, prefix: IssuePath) =>
	path.length >= prefix.length && prefix.every((key, index) => path[index] === key);
const partIssues = (issues: readonly Issue[], part: 'precondition' | 'postcondition') =>
	issues.filter((issue) => startsWith(issue.path, [part])).map((issue) => ({ ...issue, path: issue.path.slice(1) }));
const issueText = (issue: Issue) => (issue.message?.trim() ? issue.message : issue.code);
function sameInputs(a: Readonly<Record<string, string>>, b: Readonly<Record<string, string>>) {
	const keys = Object.keys(a);
	return keys.length === Object.keys(b).length && keys.every((key) => Object.hasOwn(b, key) && b[key] === a[key]);
}
function message(e: unknown) {
	return e instanceof Error ? e.message : typeof e === 'string' ? e : JSON.stringify(e);
}
function project(evaluator: PluginEvaluator, plan: PluginPlan, raw: JsonValue) {
	try {
		return { outputs: evaluator.projectPluginOutputs(plan.plugin, plan.outputs, raw) };
	} catch (e) {
		return { error: message(e) };
	}
}
const sources = [
	{ value: 'live', label: l.live },
	{ value: 'mock', label: l.mock },
];
type TestResult = { key: string; raw: JsonValue };
type RunResult = Awaited<ReturnType<typeof runPluginReport>>;
/** Edit a controlled version-one plan. Save validates the complete rule. Standalone tests do not invoke either gate. */
export const PluginDecisionEditor = forwardRef<HTMLElement, PluginDecisionEditorProps>(
	function PluginDecisionEditor(p, ref) {
		const {
			value,
			onChange,
			onSave,
			catalog,
			plugins,
			evaluator,
			samples = [],
			assist,
			onEvidence,
			additionalIssues = [],
			allowExecution = true,
			renderReport,
			className,
			style,
			...htmlProps
		} = p;

		// Plugins read the record directly: every eligible catalog field is bound under its own name.
		const inputs = recordInputs(catalog.fields);
		const plan = sameInputs(p.value.inputs, inputs) ? p.value : { ...p.value, inputs };
		const registry = indexDecisionPlugins(p.plugins),
			plugin = registry.get(plan.plugin);
		const [sampleId, setSample] = useState(samples[0]?.id ?? '');
		const sample = samples.find((s) => s.id === sampleId);
		const [tested, setTested] = useState<TestResult>(),
			[report, setReport] = useState<{ key: string; value: RunResult }>(),
			[feedback, setFeedback] = useState(''),
			[error, setError] = useState('');
		const [source, setSource] = useState<'live' | 'mock'>('live'),
			[mock, setMock] = useState('null');
		const [busy, setBusy] = useState(false);
		const pending = useRef<AbortController | null>(null);
		const testKey = JSON.stringify([plan.plugin, plan.config, plan.inputs, sampleId, sample?.record, catalog]);
		const runKey = JSON.stringify([
			testKey,
			plan.outputs,
			plan.precondition,
			plan.postcondition,
			source,
			source === 'mock' ? mock : null,
		]);
		useEffect(() => {
			setBusy(false);
			setFeedback('');
			setError('');
			setReport(undefined);
			return () => {
				pending.current?.abort();
				pending.current = null;
			};
		}, [runKey, plugin, evaluator, allowExecution]);
		useEffect(() => {
			setTested(undefined);
		}, [testKey, plugin, evaluator]);
		const patch = (next: Partial<PluginPlan>) => onChange({ ...plan, ...next });
		const testedNow = tested?.key === testKey ? tested : undefined;
		const preview = testedNow ? project(evaluator, plan, testedNow.raw) : undefined;
		const postFields = pluginConditionFields(catalog.fields, plan).map((field, index) => ({
			...field,
			// Source fields keep their labels; plugin outputs name the plugin result they come from.
			label: index < catalog.fields.length ? field.label : l.outputs + ' · ' + field.name.slice('plugin.'.length),
		}));
		const counts = new Map<string, number>();
		for (const f of postFields) counts.set(f.name, (counts.get(f.name) ?? 0) + 1);
		const badOutputs = new Set(
			plan.outputs.flatMap((o, i) => (!isIdentifier(o.key) || (counts.get('plugin.' + o.key) ?? 0) > 1 ? [i] : [])),
		);
		const invalidNames = badOutputs.size > 0 || [...counts.values()].some((n) => n > 1);
		function condition(value: ConditionValue, part: 'precondition' | 'postcondition') {
			const props = {
				...catalog,
				fields: part === 'precondition' ? catalog.fields : postFields,
				value,
				onChange: (v: ConditionValue) => patch({ [part]: v }),
				additionalIssues: partIssues(additionalIssues, part),
			};
			return assist ? <ConditionAssist {...props} assist={assist} /> : <ConditionEditor {...props} />;
		}
		async function task(simulate: boolean) {
			if (!allowExecution) return;
			const controller = new AbortController();
			pending.current = controller;
			setBusy(true);
			setError('');
			setFeedback('');
			setReport(undefined);
			if (!simulate) setTested(undefined);
			try {
				if (simulate) {
					const value = await runPluginReport({
						plan,
						catalog,
						record: sample!.record,
						plugins: registry,
						evaluator,
						signal: controller.signal,
						onEvidence,
						sampleOutput: source === 'mock' ? { value: JSON.parse(mock) } : undefined,
					});
					if (!controller.signal.aborted) setReport({ key: runKey, value });
				} else {
					plugin!.validate(plan.config);
					const input = evaluator.pluginInput(plan.inputs, conditionCatalogForEval(catalog), sample!.record);
					const raw = await plugin!.execute({ config: plan.config, input, signal: controller.signal });
					if (!controller.signal.aborted) setTested({ key: testKey, raw });
				}
			} catch (e) {
				if (!controller.signal.aborted) setError(message(e));
			} finally {
				if (pending.current === controller) {
					pending.current = null;
					setBusy(false);
				}
			}
		}
		function save() {
			setError('');
			setFeedback('');
			try {
				plugin!.validate(plan.config);
				evaluator.validatePlugin(plan, conditionCatalogForEval(catalog));
			} catch (e) {
				setError(message(e));
				return;
			}
			onSave!(plan);
			setFeedback(l.saved);
		}
		const modes = [
			...(plugin ? [] : [{ value: plan.plugin, label: plan.plugin, disabled: true }]),
			...p.plugins.map((v) => ({ value: v.id, label: v.label })),
		];
		const saveButton = onSave && (
			<Button
				size="small"
				theme="borderless"
				type="primary"
				className="axc-plugin-save"
				disabled={
					!!plugin?.unavailable ||
					invalidNames ||
					busy ||
					additionalIssues.length > 0 ||
					(allowExecution && (!!preview?.error || (plugin?.requireTest && !testedNow)))
				}
				onClick={save}
			>
				{l.save}
			</Button>
		);
		const planIssues = additionalIssues.filter((issue) => {
			if (startsWith(issue.path, ['precondition'])) return !plugin || !plan.precondition;
			if (startsWith(issue.path, ['postcondition'])) return !plugin || invalidNames;
			return true;
		});
		const failure = (text: string) => (
			<div role="alert">
				<Typography.Text type="danger" size="small">
					{text}
				</Typography.Text>
			</div>
		);
		return (
			<section
				{...htmlProps}
				ref={ref}
				className={['axc-plugin-editor', className].filter(Boolean).join(' ')}
				data-has-issues={planIssues.length ? '' : undefined}
				style={style}
			>
				{planIssues.length > 0 && (
					<Hint message={planIssues.map(issueText).join(l.issueSeparator)}>
						<span
							className="axc-plugin-issue-root"
							role="img"
							tabIndex={0}
							aria-label={planIssues.map(issueText).join(l.issueSeparator)}
						>
							*
						</span>
					</Hint>
				)}
				<div className="axc-plugin-section">
					<div className="axc-plugin-body">
						<Field label={l.mode}>
							{() => (
								<Hint label={l.mode}>
									{(labelId) => (
										<Select
											aria-labelledby={labelId}
											size="small"
											optionList={modes}
											value={plan.plugin}
											onChange={(id) => onChange({ ...newPluginPlan(registry.get(String(id))!), inputs })}
										/>
									)}
								</Hint>
							)}
						</Field>
					</div>
				</div>
				{!plugin ? (
					failure(l.missing + ' · ' + plan.plugin)
				) : (
					<>
						<div className="axc-plugin-section">
							<div className="axc-plugin-head" data-bare={plan.precondition ? undefined : ''}>
								<Checkbox
									checked={plan.precondition !== null}
									onChange={(e) => patch({ precondition: e.target.checked ? emptyCondition() : null })}
								>
									{l.pre}
								</Checkbox>
							</div>
							{plan.precondition && (
								<div className="axc-plugin-body">{condition(plan.precondition, 'precondition')}</div>
							)}
						</div>
						<div className="axc-plugin-section">
							<div className="axc-plugin-head">
								<Typography.Text strong>{plugin.label}</Typography.Text>
							</div>
							<div className="axc-plugin-body">
								{Object.keys(inputs).length > 0 && (
									<div className="axc-plugin-available">
										<span>{l.available}</span>
										{Object.keys(inputs).map((name) => (
											<code key={name}>{'input.' + name}</code>
										))}
									</div>
								)}
								{plugin.renderEditor({
									config: plan.config,
									onChange: (config) => patch({ config }),
									inputs: plan.inputs,
									outputs: plan.outputs,
									assist,
								})}
								{plugin.unavailable && failure(plugin.unavailable)}
								{allowExecution && (
									<Field label={l.sample} required>
										{() => (
											<div className="axc-plugin-inline">
												<Hint label={l.sample}>
													{(labelId) => (
														<Select
															aria-labelledby={labelId}
															size="small"
															placeholder={l.sample}
															optionList={samples.map((s) => ({ value: s.id, label: s.label }))}
															value={sampleId || undefined}
															onChange={(id) => setSample(String(id))}
														/>
													)}
												</Hint>
												<Button
													size="small"
													theme="borderless"
													disabled={!sample || busy || !!plugin.unavailable || additionalIssues.length > 0}
													onClick={() => void task(false)}
												>
													{l.test}
												</Button>
											</div>
										)}
									</Field>
								)}
								{allowExecution && testedNow && (
									<Field label={l.response} tall>
										{() => <JsonView value={testedNow.raw} label={l.response} />}
									</Field>
								)}
								<OutputBindings outputs={plan.outputs} change={(outputs) => patch({ outputs })} invalid={badOutputs} />
								{allowExecution &&
									preview &&
									(preview.error === undefined ? (
										<Field label={l.preview} tall>
											{() => <JsonView value={preview.outputs} label={l.preview} />}
										</Field>
									) : (
										failure(preview.error)
									))}
							</div>
						</div>
						<div className="axc-plugin-section">
							<div className="axc-plugin-head">
								<Typography.Text strong>{l.post}</Typography.Text>
							</div>
							<div className="axc-plugin-body">
								{invalidNames ? failure(l.outputNames) : condition(plan.postcondition, 'postcondition')}
							</div>
						</div>
						{(allowExecution || onSave) && (
							<div className="axc-plugin-bar">
								{allowExecution && (
									<Field label={l.source}>
										{() => (
											<div className="axc-plugin-inline">
												<Hint label={l.source}>
													{(labelId) => (
														<Select
															aria-labelledby={labelId}
															size="small"
															optionList={sources}
															value={source}
															onChange={(v) => setSource(v as 'live' | 'mock')}
														/>
													)}
												</Hint>
												<Button
													size="small"
													theme="borderless"
													type="primary"
													disabled={
														busy ||
														!sample ||
														(source === 'live' && !!plugin.unavailable) ||
														invalidNames ||
														additionalIssues.length > 0
													}
													onClick={() => void task(true)}
												>
													{l.run}
												</Button>
												{busy && (
													<Button
														size="small"
														theme="borderless"
														onClick={() => {
															pending.current?.abort();
															pending.current = null;
															setBusy(false);
														}}
													>
														{l.cancel}
													</Button>
												)}
												<span className="axc-plugin-spacer" />
												{plugin.requireTest && !testedNow && (
													<Typography.Text type="tertiary" size="small">
														{l.tested}
													</Typography.Text>
												)}
												{saveButton}
											</div>
										)}
									</Field>
								)}
								{!allowExecution && saveButton}
							</div>
						)}
						{allowExecution && source === 'mock' && (
							<Field label={l.raw} tall>
								{() => <TextArea rows={3} aria-label={l.raw} value={mock} onChange={setMock} />}
							</Field>
						)}
						{allowExecution && busy && (
							<div role="status" className="axc-plugin-busy">
								<Spin size="small" />
								<Typography.Text type="tertiary" size="small">
									{l.pending}
								</Typography.Text>
							</div>
						)}
						{error && failure(error)}
						{feedback && (
							<div role="status">
								<Typography.Text type="success" size="small">
									{feedback}
								</Typography.Text>
							</div>
						)}
						{allowExecution && report?.key === runKey && (
							<div className="axc-plugin-section">
								<div className="axc-plugin-head">
									<Typography.Title heading={6}>
										{report.value.status === 'skipped'
											? l.skipped
											: report.value.status === 'needPlugin'
												? l.needPlugin
												: report.value.matched
													? l.matched
													: l.unmatched}{' '}
										· {source === 'mock' ? l.mock : l.live}
									</Typography.Title>
								</div>
								<div className="axc-plugin-body">
									{renderReport ? renderReport(report.value) : <JsonView value={report.value} label={l.result} />}
								</div>
							</div>
						)}
					</>
				)}
			</section>
		);
	},
);
