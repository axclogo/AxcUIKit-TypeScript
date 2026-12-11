import type { ConditionCatalog } from './types.js';

/**
 * Adapts the public catalog to Eval 0.4's external protocol, which names field options `values`.
 * UIKit's public `ConditionField` contract remains `options`; use this only at an Eval call boundary.
 */
export function conditionCatalogForEval(catalog: ConditionCatalog): ConditionCatalog {
	return {
		...catalog,
		fields: catalog.fields.map((field) => {
			const { options, ...rest } = field;
			return options === undefined ? rest : { ...rest, values: options };
		}),
	} as ConditionCatalog;
}
