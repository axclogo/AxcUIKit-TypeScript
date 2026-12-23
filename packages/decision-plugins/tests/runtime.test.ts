import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
	newPluginPlan,
	pluginConditionFields,
	indexDecisionPlugins,
	runPluginDecision,
	type DecisionPlugin,
	type PluginEvaluation,
	type PluginEvaluator,
	type JsonValue,
	type PluginReply,
} from '../src/index.js';
import { httpRequest, javascript, requiredText, validateHttp } from '../src/execute.js';
const catalog = { fields: [{ name: 'minimum', label: 'Minimum', dataType: 'number' as const }] };
const simulation = {
	matched: true,
	trace: { kind: 'skipped' as const, path: [], reason: 'andShortCircuit' as const },
	decisiveRules: [],
};
function plugin(change: Partial<DecisionPlugin> = {}): DecisionPlugin {
	return {
		id: 'p',
		label: 'P',
		initialConfig: () => ({ a: 1 }),
		renderEditor: () => null,
		validate: () => {},
		execute: async () => ({ score: 1 }),
		...change,
	};
}
/** An evaluator that records the replies it receives and decides on the second call. */
function evaluator(second?: (reply: PluginReply) => PluginEvaluation) {
	const replies: (PluginReply | undefined)[] = [];
	const value: PluginEvaluator = {
		conditionFields: () => [],
		pluginFields: () => [],
		reportPlugin: () => {
			throw new TypeError('Not used in this test');
		},
		pluginInput: () => ({}),
		validatePlugin: () => {},
		projectPluginOutputs: () => ({}),
		evaluatePlugin(_plan, _catalog, _record, reply) {
			replies.push(reply);
			if (!reply) return { status: 'needPlugin', requestId: 'r1', input: { minimum: 5 }, pre: null };
			return second
				? second(reply)
				: { status: 'decided', requestId: 'r1', pre: null, matched: true, outputs: {}, post: simulation };
		},
	};
	return { value, replies };
}
function run(
	p: DecisionPlugin | undefined,
	e: PluginEvaluator,
	signal = new AbortController().signal,
	sample?: JsonValue,
) {
	const base = newPluginPlan(p ?? plugin());
	return runPluginDecision({
		plan: p ? base : { ...base, plugin: 'missing' },
		catalog,
		record: { minimum: 5 },
		plugins: indexDecisionPlugins(p ? [p] : []),
		evaluator: e,
		signal,
		sampleOutput: sample === undefined ? undefined : { value: sample },
	});
}
test('indexDecisionPlugins rejects blank and duplicate identifiers', () => {
	assert.throws(() => indexDecisionPlugins([plugin({ id: '  ' })]), /Invalid or duplicate plugin id/);
	assert.throws(() => indexDecisionPlugins([plugin(), plugin()]), /duplicate plugin id: p/);
	assert.equal(indexDecisionPlugins([]).size, 0);
});
test('the Eval boundary receives values and the public ok reply', async () => {
	const publicCatalog = {
		fields: [{ name: 'kind', label: 'Kind', dataType: 'enum' as const, options: [{ value: 'a', label: 'A' }] }],
	};
	const seen: unknown[] = [];
	const e = evaluator((reply) => {
		seen.push(reply);
		return { status: 'decided', requestId: 'r1', pre: null, matched: true, outputs: {}, post: simulation };
	});
	const original = e.value.evaluatePlugin;
	e.value.evaluatePlugin = (plan, catalog, record, reply, evidence) => {
		const field = catalog.fields[0] as unknown as Record<string, unknown>;
		assert.equal(Object.hasOwn(field, 'options'), false);
		assert.deepEqual(field.values, publicCatalog.fields[0].options);
		return original(plan, catalog, record, reply, evidence);
	};
	const result = await runPluginDecision({
		plan: newPluginPlan(plugin()),
		catalog: publicCatalog,
		record: { kind: 'a' },
		plugins: indexDecisionPlugins([plugin()]),
		evaluator: e.value,
		signal: new AbortController().signal,
	});
	assert.equal(result.status, 'decided');
	assert.equal((seen[0] as { status: string }).status, 'ok');
	assert.equal(Object.hasOwn(publicCatalog.fields[0], 'values'), false);
});

test('a missing, invalid or unavailable plugin is reported to Eval as a failed reply', async () => {
	const cases: [DecisionPlugin | undefined, string][] = [
		[undefined, 'Plugin is not enabled: missing'],
		[
			plugin({
				validate: () => {
					throw new TypeError('bad config');
				},
			}),
			'bad config',
		],
		[plugin({ unavailable: 'service offline' }), 'service offline'],
	];
	for (const [p, message] of cases) {
		const e = evaluator((reply) => {
			assert.equal(reply.status, 'failed');
			assert.deepEqual(reply.status === 'failed' && (reply.error as { message: string }).message, message);
			return { status: 'decided', requestId: 'r1', pre: null, matched: false, outputs: {}, post: simulation };
		});
		assert.equal((await run(p, e.value)).status, 'decided');
		assert.equal(e.replies.length, 2);
	}
});
test('sample output bypasses execute and an unavailable plugin', async () => {
	let executed = 0;
	const p = plugin({ unavailable: 'offline', execute: async () => void executed++ as never });
	const e = evaluator();
	await run(p, e.value, undefined, { score: 9 });
	assert.equal(executed, 0);
	assert.deepEqual(e.replies[1], { status: 'ok', requestId: 'r1', result: { score: 9 } });
});
test('non-Error rejections become text and the evaluator error wins over a missing failure', async () => {
	const seen: PluginReply[] = [];
	const p = plugin({ execute: () => Promise.reject('plain text') });
	await run(
		p,
		evaluator(
			(reply) => (
				seen.push(reply),
				{ status: 'decided', requestId: 'r1', pre: null, matched: true, outputs: {}, post: simulation }
			),
		).value,
	);
	assert.deepEqual(seen[0], { status: 'failed', requestId: 'r1', error: 'plain text' });
	const broken = evaluator(() => {
		throw 'eval exploded';
	}).value;
	await assert.rejects(run(plugin(), broken), (e) => e === 'eval exploded');
	await assert.rejects(
		run(p, broken),
		(e) => e instanceof AggregateError && e.message === 'eval exploded' && e.cause === 'plain text',
	);
	const wrong = evaluator(() => {
		throw new RangeError('range');
	}).value;
	await assert.rejects(run(p, wrong), (e) => e instanceof AggregateError && e.message === 'range');
});
test('abort before or during execution rejects with the abort reason and never reaches Eval again', async () => {
	const early = new AbortController();
	early.abort(new Error('stopped early'));
	const e1 = evaluator();
	await assert.rejects(run(plugin(), e1.value, early.signal), /stopped early/);
	assert.equal(e1.replies.length, 0);
	const late = new AbortController();
	const e2 = evaluator();
	const p = plugin({
		execute: async () => {
			late.abort(new Error('stopped late'));
			return { score: 1 };
		},
	});
	await assert.rejects(run(p, e2.value, late.signal), /stopped late/);
	assert.equal(e2.replies.length, 1);
	const failing = new AbortController();
	const e3 = evaluator();
	await assert.rejects(
		run(
			plugin({
				execute: async () => {
					failing.abort(new Error('user cancelled'));
					throw new Error('network');
				},
			}),
			e3.value,
			failing.signal,
		),
		/network/,
	);
	assert.equal(e3.replies.length, 1);
});
test('unexpected Eval statuses are protocol errors', async () => {
	const skipped: PluginEvaluator = {
		...evaluator().value,
		evaluatePlugin: () => ({ status: 'skipped', pre: simulation }),
	};
	assert.equal((await run(plugin(), skipped)).status, 'skipped');
	const decidedFirst: PluginEvaluator = {
		...evaluator().value,
		evaluatePlugin: () => ({
			status: 'decided',
			requestId: 'r',
			pre: null,
			matched: true,
			outputs: {},
			post: simulation,
		}),
	};
	await assert.rejects(run(plugin(), decidedFirst), /Expected plugin request/);
	await assert.rejects(
		run(plugin(), evaluator(() => ({ status: 'needPlugin', requestId: 'r', input: {}, pre: null })).value),
		/Expected completed plugin decision/,
	);
});
test('pluginConditionFields adds namespaced outputs and the AI text field', () => {
	const plan = { ...newPluginPlan(plugin()), outputs: [{ key: 'n', path: '$.n', type: 'number' as const }] };
	assert.deepEqual(
		pluginConditionFields([], plan).map((f) => f.name),
		['plugin.n'],
	);
	assert.deepEqual(pluginConditionFields([], { ...plan, outputs: [] }), []);
	assert.equal(newPluginPlan(plugin()).version, 1);
});
test('HTTP configuration and calls fail on every invalid shape', async (t) => {
	const base = { url: 'https://x.test', method: 'POST', query: [], headers: [], body: '' };
	validateHttp(base);
	validateHttp({ ...base, method: 'GET' });
	const bad = [
		{ url: '   ' },
		{ url: 5 },
		{ url: 'not a url' },
		{ url: 'ftp://x.test' },
		{ method: 5 },
		{ method: 'get' },
		{ query: 'x' },
		{ headers: {} },
		{ query: [null] },
		{ query: [[]] },
		{ query: [{ key: ' ', source: 'literal', value: '' }] },
		{ query: [{ key: 'a', source: 'literal', value: 1 }] },
		{
			query: [
				{ key: 'a', source: 'literal', value: '' },
				{ key: 'a', source: 'input', value: 'a' },
			],
		},
		{ body: 5 },
		{ body: '[1,' },
		{ method: 'GET', body: '{"a":1}' },
	];
	for (const change of bad) assert.throws(() => validateHttp({ ...base, ...change }), JSON.stringify(change));
	assert.throws(() => requiredText({ code: '  ' }, 'code'), /Expected nonempty code/);
	assert.equal(requiredText({ code: 'x' }, 'code'), 'x');
	const calls: string[] = [];
	t.mock.method(globalThis, 'fetch', async (_url: URL, init: RequestInit) => {
		calls.push(String(init.method));
		return calls.length === 1
			? new Response('no', { status: 503, statusText: 'Unavailable' })
			: new Response('not json');
	});
	const signal = new AbortController().signal;
	await assert.rejects(httpRequest({ config: base, input: {}, signal }), /HTTP 503 Unavailable/);
	await assert.rejects(httpRequest({ config: base, input: {}, signal }), SyntaxError);
	const aborted = new AbortController();
	aborted.abort(new Error('cancelled'));
	await assert.rejects(httpRequest({ config: base, input: {}, signal: aborted.signal }), /cancelled/);
	assert.equal(calls.length, 2);
	const withBody = {
		...base,
		body: '[{"$input":"v"},{"a":1,"$input":"v"},null]',
		headers: [{ key: 'Content-Type', source: 'literal', value: 'text/plain' }],
	};
	t.mock.method(globalThis, 'fetch', async (_url: URL, init: RequestInit) => {
		assert.equal((init.headers as Headers).get('content-type'), 'text/plain');
		assert.deepEqual(JSON.parse(init.body as string), [7, { a: 1, $input: 'v' }, null]);
		return new Response('[1,{"a":null}]');
	});
	assert.deepEqual(await httpRequest({ config: withBody, input: { v: 7 }, signal }), [1, { a: null }]);
});
test('javascript rejects a blank script and an already aborted signal before starting a worker', async () => {
	const live = new AbortController().signal;
	assert.throws(() => javascript({ config: { code: ' ' }, input: {}, signal: live }), /Expected nonempty code/);
	const aborted = new AbortController();
	aborted.abort(new Error('no run'));
	assert.throws(() => javascript({ config: { code: 'return 1' }, input: {}, signal: aborted.signal }), /no run/);
});
