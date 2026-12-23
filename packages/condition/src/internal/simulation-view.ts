import type { IssuePath } from '../core/issues.js';
import type { ConditionSimulation, ConditionTrace, DecisiveRule } from '../core/simulation.js';
import type { ConditionRule, ConditionValue } from '../core/types.js';

const pathKey = (path: IssuePath) => JSON.stringify(path);

/** Indexes every group and rule path in a condition tree. */
export function indexConditionNodes(value: ConditionValue) {
	return collectNodes(value);
}
const samePath = (a: IssuePath, b: IssuePath) => a.length === b.length && a.every((key, index) => key === b[index]);

function decisiveRules(trace: ConditionTrace): DecisiveRule[] {
	if (trace.kind === 'skipped') return [];
	if (trace.kind === 'rule') return [{ path: trace.path, matched: trace.matched }];
	const executed = trace.children.filter((child) => child.kind !== 'skipped');
	const decisive =
		trace.combinator === 'and' ? executed.find((child) => !child.matched) : executed.find((child) => child.matched);
	return decisive ? decisiveRules(decisive) : executed.flatMap(decisiveRules);
}

function collectNodes(
	value: ConditionValue,
	target = new Map<string, ConditionValue | ConditionRule>(),
	path: IssuePath = [],
) {
	target.set(pathKey(path), value);
	value.rules.forEach((node, index) => {
		const childPath = [...path, 'rules', index];
		target.set(pathKey(childPath), node);
		if ('rules' in node) collectNodes(node, target, childPath);
	});
	return target;
}

/**
 * Indexes condition nodes and verifies that an externally produced simulation describes exactly this condition.
 * Throws `TypeError` for missing paths, mismatched node kinds, fields, operators, group logic or child order.
 */
export function conditionSimulationNodes(value: ConditionValue, result: ConditionSimulation) {
	const nodes = indexConditionNodes(value);
	const visit = (trace: ConditionTrace, parent?: 'and' | 'or') => {
		const node = nodes.get(pathKey(trace.path));
		if (!node) throw new TypeError('Condition simulation path does not exist: ' + JSON.stringify(trace.path));
		if (trace.kind === 'group') {
			if (!('rules' in node) || trace.combinator !== node.combinator || trace.negated !== node.not)
				throw new TypeError('Condition simulation group does not match: ' + JSON.stringify(trace.path));
			if (trace.matched !== (trace.negated ? !trace.rawMatched : trace.rawMatched))
				throw new TypeError('Condition simulation negation does not match: ' + JSON.stringify(trace.path));
			if (trace.children.length !== node.rules.length)
				throw new TypeError('Condition simulation children do not match: ' + JSON.stringify(trace.path));
			const stop = trace.shortCircuitAt;
			if (stop !== undefined && (!Number.isInteger(stop) || stop < 0 || stop >= trace.children.length))
				throw new TypeError('Condition simulation short-circuit position is invalid: ' + JSON.stringify(trace.path));
			const executed = trace.children.filter((child) => child.kind !== 'skipped');
			const expectedRaw =
				trace.combinator === 'and' ? executed.every((child) => child.matched) : executed.some((child) => child.matched);
			if (trace.rawMatched !== expectedRaw)
				throw new TypeError(
					'Condition simulation group result does not match its children: ' + JSON.stringify(trace.path),
				);
			if (stop !== undefined) {
				const expectedBefore = trace.combinator === 'and';
				for (let index = 0; index < stop; index++) {
					const child = trace.children[index];
					if (child.kind === 'skipped' || child.matched !== expectedBefore)
						throw new TypeError('Condition simulation stopped after the wrong child: ' + JSON.stringify(trace.path));
				}
				const stopped = trace.children[stop];
				if (stopped.kind === 'skipped' || stopped.matched === expectedBefore)
					throw new TypeError(
						'Condition simulation short-circuit child has the wrong result: ' + JSON.stringify(trace.path),
					);
			}
			trace.children.forEach((child, index) => {
				const shouldSkip = stop !== undefined && index > stop;
				if ((child.kind === 'skipped') !== shouldSkip)
					throw new TypeError(
						'Condition simulation skipped children do not match its short-circuit position: ' +
							JSON.stringify(trace.path),
					);
				if (!samePath(child.path, [...trace.path, 'rules', index]))
					throw new TypeError('Condition simulation child path does not match: ' + JSON.stringify(child.path));
				if (
					child.kind === 'skipped' &&
					child.reason !== (trace.combinator === 'and' ? 'andShortCircuit' : 'orShortCircuit')
				)
					throw new TypeError('Condition simulation skip reason does not match: ' + JSON.stringify(child.path));
				visit(child, trace.combinator);
			});
			return;
		}
		if ('rules' in node)
			throw new TypeError('Condition simulation rule path names a group: ' + JSON.stringify(trace.path));
		if (trace.kind === 'rule' && (trace.field !== node.field || trace.operator !== node.operator))
			throw new TypeError('Condition simulation rule does not match: ' + JSON.stringify(trace.path));
		if (trace.kind === 'skipped' && parent === undefined)
			throw new TypeError('Condition simulation root cannot be skipped');
	};
	visit(result.trace);
	if (result.trace.kind === 'skipped' || result.matched !== result.trace.matched)
		throw new TypeError('Condition simulation result does not match its trace');
	const expected = decisiveRules(result.trace);
	if (
		result.decisiveRules.length !== expected.length ||
		result.decisiveRules.some(
			(decisive, index) =>
				!samePath(decisive.path, expected[index].path) || decisive.matched !== expected[index].matched,
		)
	)
		throw new TypeError('Condition simulation decisive rules do not match its trace');
	return nodes;
}
