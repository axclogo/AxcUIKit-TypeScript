import type { IssuePath } from './issues.js';
import type { ConditionCatalog, ConditionValue } from './types.js';

/** One record offered to the condition simulator. `id` must be non-empty and unique within the list. */
export interface ConditionSample {
	/** Non-empty identifier controlled by `selectedSampleId`. */
	id: string;
	/** Visible sample picker label. */
	label: string;
	/** Record passed unchanged to the evaluator. */
	record: Record<string, unknown>;
}

/** An evaluated condition group in an `@axclogo/eval` simulation trace. */
export interface ConditionGroupTrace {
	/** Group node discriminator. */
	kind: 'group';
	/** Path of this group within the condition value. */
	path: IssuePath;
	/** Logical combination used before negation. */
	combinator: 'and' | 'or';
	/** Whether the group result was negated. */
	negated: boolean;
	/** Result before applying negation. */
	rawMatched: boolean;
	/** Final result after applying negation. */
	matched: boolean;
	/** Zero-based child index where evaluation stopped, if short-circuited. */
	shortCircuitAt?: number;
	/** Executed or skipped child nodes in rule order. */
	children: ConditionTrace[];
}

/** An evaluated leaf rule in an `@axclogo/eval` simulation trace. */
export interface ConditionRuleTrace {
	/** Rule node discriminator. */
	kind: 'rule';
	/** Path of this rule within the condition value. */
	path: IssuePath;
	/** Catalog field evaluated by the rule. */
	field: string;
	/** Operator applied to the field. */
	operator: string;
	/** Result returned by the evaluator for this rule. */
	matched: boolean;
}

/** A node that normal short-circuit execution did not evaluate. */
export interface ConditionSkippedTrace {
	/** Skipped node discriminator. */
	kind: 'skipped';
	/** Path of the node that was not evaluated. */
	path: IssuePath;
	/** Parent short-circuit condition that skipped this node. */
	reason: 'andShortCircuit' | 'orShortCircuit';
}

/** One node in the exact execution trace returned by `@axclogo/eval`. */
export type ConditionTrace = ConditionGroupTrace | ConditionRuleTrace | ConditionSkippedTrace;

/** An evaluated rule whose result contributed to the root result. */
export interface DecisiveRule {
	/** Path of the rule that contributed to the root result. */
	path: IssuePath;
	/** Result of the decisive rule. */
	matched: boolean;
}

/** Result returned by `@axclogo/eval`'s `simulateCondition`. */
export interface ConditionSimulation {
	/** Final root result. */
	matched: boolean;
	/** Exact execution tree, including short-circuited nodes. */
	trace: ConditionTrace;
	/** Rules that contributed to the final result. */
	decisiveRules: DecisiveRule[];
}

/** Input snapshot emitted by `@axclogo/eval` for one simulation attempt. */
export interface ConditionEvidenceInput {
	/** Evaluator operation discriminator. */
	operation: 'simulate';
	/** Condition passed to the evaluator. */
	condition: ConditionValue;
	/** Evaluator catalog passed to the engine. */
	catalog: ConditionCatalog;
	/** Original record used for the simulation. */
	record: Record<string, unknown>;
	/** Whether an empty root condition was accepted. */
	allowEmpty: boolean;
}

/** Optional evidence snapshot emitted by `@axclogo/eval` for one simulation. */
export interface ConditionEvidence {
	/** Evaluator-assigned snapshot identifier. */
	snapshotId: string;
	/** Evidence kind discriminator. */
	kind: 'condition';
	/** Complete evaluator input snapshot. */
	input: ConditionEvidenceInput;
	/** Successful simulation result or the evaluator's original failure. */
	outcome: { status: 'succeeded'; result: ConditionSimulation } | { status: 'failed'; error: unknown };
}

/** Structural type of `@axclogo/eval`'s `conditionFields` export. */
export type ConditionFieldsExecutor = (
	condition: ConditionValue,
	catalog: ConditionCatalog,
	allowEmpty: boolean,
) => string[];

/**
 * Structural type of `@axclogo/eval`'s `simulateCondition` export. It validates and evaluates one record,
 * returning the real execution trace. It throws the evaluator's structured error for invalid inputs.
 */
export type ConditionSimulationExecutor = (
	condition: ConditionValue,
	catalog: ConditionCatalog,
	record: Record<string, unknown>,
	allowEmpty: boolean,
	evidenceCallback?: (evidence: ConditionEvidence) => void,
) => ConditionSimulation;
