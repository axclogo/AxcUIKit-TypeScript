import type { ComponentPropsWithoutRef } from 'react';
import type { ConditionReport, HostSkipReason, Json as ReportJson, PluginReport, ReportNode } from '@axclogo/eval';

/**
 * A host decision as it should be read. UIKit shows `label` as written and never interprets it; the host chooses the
 * emphasis with `tone`.
 */
export interface HostDecision {
	/** Display text, such as the host's own word for pass or reject. */
	label: string;
	/** `success` shows the decision in light green; omitted shows it in neutral grey. */
	tone?: 'success';
}

/** Host-owned outcome of one configured strategy branch. */
export type HostBranchOutcome =
	| { status: 'evaluated'; report: ConditionReport | PluginReport }
	| { status: 'skipped'; reason: HostSkipReason; report?: ConditionReport }
	| { status: 'selectedElse' }
	| {
			status: 'failed';
			/** Host error: a string is shown as written, any other value as compact JSON. */
			error: ReportJson;
	  };

/** One configured branch in host execution order. */
export interface HostReportBranch {
	/** Stable branch identity. */
	branchId: string;
	/** Host label such as If, Else if 1 or Else. */
	label: string;
	/** Decision configured for this branch, not the final execution decision. */
	configuredDecision: HostDecision;
	/** Optional host text saying what this branch decides, shown after the decision as written. */
	description?: string;
	/** Recorded outcome; UIKit does not schedule or infer it. */
	outcome: HostBranchOutcome;
}

/** One executed strategy and its configured branches. */
export interface HostReportStrategy {
	/** Stable strategy identity. */
	strategyId: string;
	/** Persisted strategy version. */
	version: string;
	/** Display name. */
	name: string;
	/** One-based host execution order. */
	executionOrder: number;
	/** Optional host run mode label. */
	mode?: string;
	/** Host-measured strategy duration; absent means unknown. */
	durationMs?: number;
	/** Host-selected branch identity, when one was selected. */
	selectedBranchId?: string;
	/** Branches in configuration order. */
	branches: HostReportBranch[];
}

/**
 * Host/UI envelope for a completed or pending strategy execution. AxcEval does not validate this envelope;
 * the host owns scheduling, decisions, timestamps, durations and persistence.
 */
export interface HostExecutionReport {
	/** Host envelope version. */
	schemaVersion: 1;
	/** Stable execution identity. */
	executionId: string;
	/** Overall host execution state. */
	status: 'completed' | 'pending' | 'failed';
	/** Optional host timestamp. */
	startedAt?: string;
	/** Host-measured total duration; absent means unknown, not zero. */
	durationMs?: number;
	/** Final host decision, distinct from each branch's configured decision. */
	finalDecision?: HostDecision;
	/** Strategies in host execution order. */
	strategies: HostReportStrategy[];
}

/** Filters applied to a report tree while preserving matching ancestors. */
export interface ReportFilter {
	/** Show only nodes with this status; omitted means all statuses. */
	status?: ReportNode['status'];
	/** Show only evaluator-declared decisive rules and their ancestors. */
	decisiveOnly?: boolean;
	/** Hide skipped nodes and their skipped subtrees. Default true. */
	showSkipped?: boolean;
}

/** Native attributes shared by the three report views. */
export type ReportViewProps = Omit<ComponentPropsWithoutRef<'div'>, 'children'>;

/** Controlled collapsed group paths for a condition report. */
export interface ReportTreeControls {
	/** Prefix that makes report paths unique across strategies, branches and phases. */
	pathPrefix?: string;
	/** Collapsed group keys from `conditionGroupPaths`; omitted means all expanded. */
	collapsedPaths?: readonly string[];
	/** Receives the next collapsed key list. */
	onCollapsedPathsChange?: (paths: string[]) => void;
}
