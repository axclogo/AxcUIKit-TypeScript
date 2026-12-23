import type { Json, PluginReport, ReportEvidenceCallback } from '@axclogo/eval';
import type { JsonObject } from '@axclogo/uikit/json-editor';
import type { PluginEvidence, PluginEvaluation, PluginEvaluator, PluginReportEvidence } from './types.js';

/** AxcEval module surface consumed by UIKit's plugin adapter. */
export type EvalModule = {
	conditionFields: (condition: Json, catalog: Json, allowEmpty: boolean) => Json;
	pluginFields: (plan: Json, catalog: Json) => Json;
	pluginInput: (bindings: Json, catalog: Json, record: Json) => Json;
	validatePlugin: (plan: Json, catalog: Json) => void;
	projectPluginOutputs: (plugin: string, outputs: Json, result: Json) => Json;
	evaluatePlugin: (
		plan: Json,
		catalog: Json,
		record: Record<string, Json>,
		reply: Json | undefined,
		evidence?: ReportEvidenceCallback | null,
	) => Json;
	reportPlugin: (
		plan: Json,
		catalog: Json,
		record: Record<string, Json>,
		reply?: Json,
		evidence?: ReportEvidenceCallback | null,
	) => PluginReport;
};

const json = (value: unknown) => value as Json;
const jsonObject = (value: object) => value as Record<string, Json>;

/** Adapts an AxcEval runtime module to UIKit's typed plugin executor contract. */
export function createPluginEvaluator(module: EvalModule): PluginEvaluator {
	return {
		conditionFields: (condition, catalog, allowEmpty) =>
			module.conditionFields(json(condition), json(catalog), allowEmpty) as string[],
		pluginFields: (plan, catalog) => module.pluginFields(json(plan), json(catalog)) as string[],
		pluginInput: (bindings, catalog, record) =>
			module.pluginInput(json(bindings), json(catalog), json(record)) as JsonObject,
		validatePlugin: (plan, catalog) => module.validatePlugin(json(plan), json(catalog)),
		projectPluginOutputs: (plugin, outputs, result) =>
			module.projectPluginOutputs(plugin, json(outputs), json(result)) as JsonObject,
		evaluatePlugin: (plan, catalog, record, reply, evidence) =>
			module.evaluatePlugin(
				json(plan),
				json(catalog),
				jsonObject(record),
				reply === undefined ? undefined : json(reply),
				evidence ? (snapshot) => evidence(snapshot as PluginEvidence) : undefined,
			) as PluginEvaluation,
		reportPlugin: (plan, catalog, record, reply, evidence) =>
			module.reportPlugin(
				json(plan),
				json(catalog),
				jsonObject(record),
				reply === undefined ? undefined : json(reply),
				evidence ? (snapshot) => evidence(snapshot as PluginReportEvidence) : undefined,
			),
	};
}
