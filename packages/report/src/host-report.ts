import type { HostExecutionReport } from './types.js';

/**
 * Checks the identities the types cannot express: strategy IDs are unique, branch IDs are unique within their
 * strategy, and `selectedBranchId` names one of the strategy's branches. Throws `TypeError` on the first violation.
 */
export function assertHostReport(report: HostExecutionReport) {
	const strategies = new Set<string>();
	for (const strategy of report.strategies) {
		if (strategies.has(strategy.strategyId)) throw new TypeError(`Duplicate strategy id "${strategy.strategyId}"`);
		strategies.add(strategy.strategyId);
		const branches = new Set<string>();
		for (const branch of strategy.branches) {
			if (branches.has(branch.branchId))
				throw new TypeError(`Duplicate branch id "${branch.branchId}" in strategy "${strategy.strategyId}"`);
			branches.add(branch.branchId);
		}
		if (strategy.selectedBranchId !== undefined && !branches.has(strategy.selectedBranchId))
			throw new TypeError(
				`Selected branch "${strategy.selectedBranchId}" does not exist in strategy "${strategy.strategyId}"`,
			);
	}
}
