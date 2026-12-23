import {
	conditionCatalogForEval,
	emptyCondition,
	type ConditionCatalog,
	type ConditionField,
} from '@axclogo/uikit/condition';
import type {
	DecisionPlugin,
	PluginEvaluation,
	PluginEvaluator,
	PluginEvidence,
	PluginReport,
	PluginRunEvidence,
	PluginPlan,
	PluginReply,
} from './types.js';
import type { JsonObject, JsonValue } from '@axclogo/uikit/json-editor';
/** Index explicitly enabled plugins by ID. Duplicate or blank identifiers are configuration errors. */
export function indexDecisionPlugins(plugins: readonly DecisionPlugin[]): ReadonlyMap<string, DecisionPlugin> {
	const result = new Map<string, DecisionPlugin>();
	for (const plugin of plugins) {
		if (!plugin.id.trim() || result.has(plugin.id)) throw new TypeError('Invalid or duplicate plugin id: ' + plugin.id);
		result.set(plugin.id, plugin);
	}
	return result;
}
/** Create an editable draft. The empty postcondition must be completed before execution. */
export function newPluginPlan(plugin: DecisionPlugin): PluginPlan {
	return {
		version: 1,
		plugin: plugin.id,
		config: plugin.initialConfig(),
		inputs: {},
		outputs: [],
		precondition: null,
		postcondition: emptyCondition(),
	};
}
const identifier = /^[A-Za-z_][A-Za-z0-9_]*$/;
/** True when `name` can be used as a plugin input or output key. */
export const isIdentifier = (name: string) => identifier.test(name);
/** Bind every enabled catalog field whose name is an identifier to a plugin input of the same name. */
export function recordInputs(fields: readonly ConditionField[]): Record<string, string> {
	return Object.fromEntries(fields.filter((f) => !f.disabled && isIdentifier(f.name)).map((f) => [f.name, f.name]));
}
/** Build the editor catalog for postconditions, preserving original fields and adding namespaced outputs. */
export function pluginConditionFields(fields: ConditionField[], plan: PluginPlan): ConditionField[] {
	const outputs: ConditionField[] = plan.outputs.map((o) => ({
		name: 'plugin.' + o.key,
		label: 'plugin.' + o.key,
		dataType: o.type,
		valueSources: ['value', 'field'],
	}));
	if (plan.plugin === 'ai')
		outputs.unshift({
			name: 'plugin.text',
			label: 'plugin.text',
			dataType: 'string',
			valueSources: ['value', 'field'],
		});
	return [...fields, ...outputs];
}
/** Options shared by simulation and report plugin execution. */
export interface PluginRunOptions {
	/** Plan used unchanged in both phases. */
	plan: PluginPlan;
	/** Public field catalog adapted at the Eval boundary. */
	catalog: ConditionCatalog;
	/** Original record used unchanged in both phases. */
	record: JsonObject;
	/** Host-enabled plugin registry. */
	plugins: ReadonlyMap<string, DecisionPlugin>;
	/** Cancels the host-side plugin invocation. */
	signal: AbortSignal;
	/** Receives evaluator evidence tagged with its result source. */
	onEvidence?: (snapshot: PluginRunEvidence) => void;
	/** Uses a sample output instead of invoking the plugin. */
	sampleOutput?: { value: JsonValue };
}

type PhaseEvaluator<Result extends PluginEvaluation | PluginReport> = (
	plan: PluginPlan,
	catalog: ConditionCatalog,
	record: JsonObject,
	reply: PluginReply | undefined,
	evidence?: (snapshot: PluginEvidence) => void,
) => Result;

/** Shared host-side plugin invocation for simulation and report evaluators. */
async function runPhases<Result extends PluginEvaluation | PluginReport>(
	options: PluginRunOptions,
	evaluate: PhaseEvaluator<Result>,
) {
	const { plan, catalog, record, plugins, signal, onEvidence, sampleOutput } = options;
	const evidence = onEvidence
		? (snapshot: PluginEvidence) => onEvidence({ ...snapshot, resultSource: sampleOutput ? 'sample' : 'plugin' })
		: undefined;
	signal.throwIfAborted();
	const evalCatalog = conditionCatalogForEval(catalog);
	const start = evaluate(plan, evalCatalog, record, undefined, evidence);
	if (start.status === 'skipped') return start;
	if (start.status !== 'needPlugin') throw new TypeError('Expected plugin request');
	let reply: PluginReply;
	let failure: { cause: unknown } | undefined;
	try {
		const plugin = plugins.get(plan.plugin);
		if (!plugin) throw new TypeError('Plugin is not enabled: ' + plan.plugin);
		plugin.validate(plan.config);
		if (!sampleOutput && plugin.unavailable) throw new TypeError(plugin.unavailable);
		const value = sampleOutput
			? sampleOutput.value
			: await plugin.execute({ config: plan.config, input: start.input, signal });
		signal.throwIfAborted();
		reply = { status: 'ok', requestId: start.requestId, result: value };
	} catch (cause) {
		if (signal.aborted) throw cause;
		failure = { cause };
		reply = {
			status: 'failed',
			requestId: start.requestId,
			error: cause instanceof Error ? { name: cause.name, message: cause.message } : String(cause),
		};
	}
	let done: Result;
	try {
		done = evaluate(plan, evalCatalog, record, reply, evidence);
	} catch (error) {
		if (failure)
			throw new AggregateError([failure.cause, error], error instanceof Error ? error.message : String(error), {
				cause: failure.cause,
			});
		throw error;
	}
	if (done.status !== 'decided') throw new TypeError('Expected completed plugin decision');
	return done;
}

/** Run one record through both Eval simulation phases. A failed plugin emits failure evidence and preserves its cause. */
export function runPluginDecision(options: PluginRunOptions & { evaluator: PluginEvaluator }) {
	const { evaluator, ...rest } = options;
	return runPhases<PluginEvaluation>(rest, evaluator.evaluatePlugin);
}

/** Run one record through both Eval report phases without a second evaluation of the same attempt. */
export function runPluginReport(options: PluginRunOptions & { evaluator: PluginEvaluator }) {
	const { evaluator, ...rest } = options;
	return runPhases<PluginReport>(rest, (plan, catalog, record, reply, evidence) =>
		evaluator.reportPlugin(plan, catalog, record, reply, evidence),
	);
}
