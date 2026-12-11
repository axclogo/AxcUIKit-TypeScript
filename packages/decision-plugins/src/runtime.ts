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
/** Add namespaced output fields for the postcondition, preserving the original field catalog. */
export function pluginFields(fields: ConditionField[], plan: PluginPlan): ConditionField[] {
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
type EvalPluginReply =
	{ status: 'ok'; requestId: string; result: JsonValue } | { status: 'failed'; requestId: string; error: JsonValue };
type EvalEvaluator = Omit<PluginEvaluator, 'evaluatePlugin'> & {
	evaluatePlugin: (
		plan: PluginPlan,
		catalog: ConditionCatalog,
		record: JsonObject,
		reply?: EvalPluginReply,
		evidence?: Parameters<PluginEvaluator['evaluatePlugin']>[4],
	) => PluginEvaluation;
};

/** Adapts UIKit's public `done` reply to Eval 0.4's external `ok` protocol. */
function replyForEval(reply: PluginReply): EvalPluginReply {
	return reply.status === 'done' ? { ...reply, status: 'ok' } : reply;
}

/** Run one record through both Eval phases. A failed plugin emits failure evidence and preserves its cause. */
export async function runPluginDecision(options: {
	plan: PluginPlan;
	catalog: ConditionCatalog;
	record: JsonObject;
	plugins: ReadonlyMap<string, DecisionPlugin>;
	evaluator: PluginEvaluator;
	signal: AbortSignal;
	onEvidence?: (snapshot: PluginRunEvidence) => void;
	sampleOutput?: { value: JsonValue };
}) {
	const { plan, catalog, record, plugins, evaluator, signal, onEvidence, sampleOutput } = options;
	const evidence: Parameters<PluginEvaluator['evaluatePlugin']>[4] = onEvidence
		? (snapshot) => onEvidence({ ...snapshot, resultSource: sampleOutput ? 'sample' : 'plugin' })
		: undefined;
	signal.throwIfAborted();
	const evalCatalog = conditionCatalogForEval(catalog);
	const evalEvaluator = evaluator as EvalEvaluator;
	const start = evalEvaluator.evaluatePlugin(plan, evalCatalog, record, undefined, evidence);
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
		reply = { status: 'done', requestId: start.requestId, result: value };
	} catch (cause) {
		if (signal.aborted) throw cause;
		failure = { cause };
		reply = {
			status: 'failed',
			requestId: start.requestId,
			error: cause instanceof Error ? { name: cause.name, message: cause.message } : String(cause),
		};
	}
	let done;
	try {
		done = evalEvaluator.evaluatePlugin(plan, evalCatalog, record, replyForEval(reply), evidence);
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
