import type { ReactNode } from 'react';
import type { JsonObject, JsonValue } from '@axclogo/uikit/json-editor';
import type { Json, PluginReport, ReportEvidence } from '@axclogo/eval';
import type {
	AssistTransport,
	ConditionCatalog,
	ConditionFieldsExecutor,
	ConditionSimulation,
	ConditionValue,
} from '@axclogo/uikit/condition';

export type { PluginReport } from '@axclogo/eval';

/** One HTTP query or header row. `value` is literal text or an input argument name. */
export type PluginParameter = { key: string; source: 'literal' | 'input'; value: string };
/** One scalar output projected from a plugin result into the postcondition catalog. */
export type PluginOutput = {
	/** Identifier exposed as `plugin.<key>`. */
	key: string;
	/** JSONPath selecting one scalar value from the plugin result. */
	path: string;
	/** Required scalar type of the selected value. */
	type: 'string' | 'number' | 'boolean';
};
/** Persisted version-one decision plan. Editor and execution drafts are not part of this protocol. */
export interface PluginPlan {
	/** Protocol version. */
	version: 1;
	/** ID of the selected `DecisionPlugin`. */
	plugin: string;
	/** JSON configuration owned and validated by the selected plugin. */
	config: JsonObject;
	/** Catalog field name to plugin input name bindings. */
	inputs: Record<string, string>;
	/** Output projections available to the postcondition. */
	outputs: PluginOutput[];
	/** Optional gate evaluated before plugin invocation. */
	precondition: ConditionValue | null;
	/** Required gate evaluated after output projection. */
	postcondition: ConditionValue;
}
/** Inputs supplied to a plugin-owned configuration editor. */
export interface PluginEditorProps {
	/** Current JSON configuration; update it immutably through `onChange`. */
	config: JsonObject;
	/** Emits the complete next configuration object. */
	onChange: (config: JsonObject) => void;
	/** Available record input bindings, keyed by catalog field name. */
	inputs: Readonly<Record<string, string>>;
	/** Current output projections. */
	outputs: readonly PluginOutput[];
	/** Optional host model access for authoring assistance. */
	assist?: AssistTransport;
}
/** One plugin invocation with its cancellation signal. */
export type PluginInvocation = {
	/** Validated JSON configuration. */
	config: JsonObject;
	/** Mapped JSON input object. */
	input: JsonObject;
	/** Aborted when the host cancels or the invocation becomes stale. */
	signal: AbortSignal;
};
/** A selectable decision plugin and its host-owned execution integration. */
export interface DecisionPlugin {
	/** Stable non-empty identifier, unique within the enabled registry. */
	id: string;
	/** Human-readable editor label. */
	label: string;
	/** Creates the initial JSON configuration for a new plan. */
	initialConfig: () => JsonObject;
	/** Renders configuration controls; return stable component elements to preserve editor state. */
	renderEditor: (props: PluginEditorProps) => ReactNode;
	/** Throws when the configuration cannot be tested, executed or saved. */
	validate: (config: JsonObject) => void;
	/** Executes one invocation and resolves finite JSON, or rejects with the original cause. */
	execute: (call: PluginInvocation) => Promise<JsonValue>;
	/** Visible reason why the integration is unavailable; the descriptor remains selectable. */
	unavailable?: string;
	/** Requires a successful direct test before the editor enables Save. */
	requireTest?: boolean;
}
/** One host-owned resource selection. The ID and version identify an exact revision. */
export interface PluginResource {
	/** Resource identifier. */
	id: string;
	/** Resource version. */
	version: string;
	/** Human-readable resource label. */
	label: string;
}
/** Host integration for AI, model or script resources. */
export interface ResourceService {
	/** Current resource catalog; omit it when no catalog integration is connected. */
	resources?: readonly PluginResource[];
	/** Optional host-owned actions rendered beside the resource picker. */
	actions?: ReactNode;
	/** Executes the selected resource; credentials and transport remain host-owned. */
	invoke?: (resource: { id: string; version: string }, call: PluginInvocation) => Promise<JsonValue>;
}
/** Correlated reply returned to the evaluator after one plugin attempt. */
export type PluginReply =
	{ status: 'ok'; requestId: string; result: JsonValue } | { status: 'failed'; requestId: string; error: JsonValue };
/** Outcome of one Eval plugin phase. */
export type PluginEvaluation =
	| { status: 'skipped'; pre: ConditionSimulation }
	| { status: 'needPlugin'; requestId: string; input: JsonObject; pre: ConditionSimulation | null }
	| {
			status: 'decided';
			requestId: string;
			pre: ConditionSimulation | null;
			matched: boolean;
			outputs: JsonObject;
			post: ConditionSimulation;
	  };
/** Evaluator evidence for one plugin attempt. */
export interface PluginEvidence {
	/** Evidence kind discriminator. */
	kind: 'plugin';
	/** Evaluator-assigned snapshot identifier. */
	snapshotId: string;
	/** Complete evaluator input snapshot, including plan, catalog, record, reply and optional report operation. */
	input: Json;
	/** Successful simulation/report result or the structured evaluator failure. */
	outcome: { status: 'succeeded'; result: PluginEvaluation | PluginReport } | { status: 'failed'; error: JsonValue };
}
/** Evidence tagged so sample outputs cannot be mistaken for live plugin results. */
export interface PluginRunEvidence extends PluginEvidence {
	/** Origin of the result used for this evaluation. */
	resultSource: 'plugin' | 'sample';
}
/** Report evidence emitted by `reportPlugin`. */
export type PluginReportEvidence = Omit<ReportEvidence, 'kind' | 'outcome'> & {
	kind: 'plugin';
	outcome: { status: 'succeeded'; result: PluginReport } | { status: 'failed'; error: JsonValue };
};

/** Host-provided Eval capabilities used by the editor and runtime. */
export interface PluginEvaluator {
	/** Lists every original record field referenced by a condition, including field-reference targets. */
	conditionFields: ConditionFieldsExecutor;
	/** Lists every original record field required by both plugin phases and input bindings. */
	pluginFields: (plan: PluginPlan, catalog: ConditionCatalog) => string[];
	/** Maps record fields into plugin input arguments. */
	pluginInput: (bindings: Record<string, string>, catalog: ConditionCatalog, record: JsonObject) => JsonObject;
	/** Validates a complete plan before saving. */
	validatePlugin: (plan: PluginPlan, catalog: ConditionCatalog) => void;
	/** Projects declared scalar outputs from a raw plugin result. */
	projectPluginOutputs: (plugin: string, outputs: PluginOutput[], raw: JsonValue) => JsonObject;
	/** Evaluates the precondition or completes the correlated postcondition phase. */
	evaluatePlugin: (
		plan: PluginPlan,
		catalog: ConditionCatalog,
		record: JsonObject,
		reply?: PluginReply,
		evidence?: (snapshot: PluginEvidence) => void,
	) => PluginEvaluation;
	/** Produces a read-only report for one plugin phase without invoking the plugin. */
	reportPlugin: (
		plan: PluginPlan,
		catalog: ConditionCatalog,
		record: JsonObject,
		reply?: PluginReply,
		evidence?: (snapshot: PluginReportEvidence) => void,
	) => PluginReport;
}
