import { forwardRef, type ComponentPropsWithoutRef } from 'react';
import type { ConditionCatalog, ConditionValue } from '../core/types.js';
import type { ConditionSimulation } from '../core/simulation.js';
import { conditionSimulationNodes } from '../internal/simulation-view.js';
import { SimulationResult } from '../internal/SimulationResult.js';

/** Props for a read-only view of one externally produced condition execution result. */
export interface ConditionSimulationResultProps
	extends ConditionCatalog, Omit<ComponentPropsWithoutRef<'div'>, 'children' | 'onChange' | 'onError'> {
	/** Condition definition that produced the result. */
	value: ConditionValue;
	/** Completed `@axclogo/eval` simulation result. UIKit never evaluates it. */
	result: ConditionSimulation;
	/** Optional record used for the execution; enables left/right value annotations. */
	record?: Record<string, unknown>;
}

/**
 * Read-only presentation of an external condition simulation. Shows the same outcome, decisive rules and exact
 * short-circuit trace as `ConditionSimulator`, plus record values and pre/post-negation group results.
 * Throws `TypeError` when the result paths or node metadata do not match `value`.
 */
export const ConditionSimulationResult = forwardRef<HTMLDivElement, ConditionSimulationResultProps>(
	function ConditionSimulationResult(
		{ value, result, record, fields, maxLevels, allowNot, className, style, ...htmlProps },
		ref,
	) {
		// Group limits do not alter an already completed trace; consume them so they never reach the DOM.
		void maxLevels;
		void allowNot;
		const nodes = conditionSimulationNodes(value, result);
		return (
			<div
				{...htmlProps}
				ref={ref}
				className={['axc-condition-simulation-result', 'axc-panel', className].filter(Boolean).join(' ')}
				style={style}
			>
				<SimulationResult result={result} nodes={nodes} fields={fields} record={record} details />
			</div>
		);
	},
);
