import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { access } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import test from 'node:test';

const require = createRequire(import.meta.url);

test('the installed complete Eval package exposes every runtime and report artifact', async () => {
	const manifest = require('@axclogo/eval/package.json') as { version: string; exports: Record<string, unknown> };
	assert.equal(manifest.version, '0.5.0');
	for (const subpath of ['./web', './node', './operators.json', './web/axc_eval_wasm_bg.wasm'])
		assert.ok(manifest.exports[subpath], subpath);
	const root = dirname(require.resolve('@axclogo/eval/package.json'));
	await access(join(root, 'report.d.ts'));
	await access(join(root, 'web/axc_eval_wasm_bg.wasm'));
	await access(join(root, 'node/axc_eval_wasm_bg.wasm'));
	const node = require('@axclogo/eval/node') as Record<string, unknown>;
	const web = (await import('@axclogo/eval/web')) as Record<string, unknown>;
	const bundler = (await import('@axclogo/eval')) as Record<string, unknown>;
	for (const api of [node, web, bundler])
		for (const name of ['conditionFields', 'pluginFields', 'reportCondition', 'skipCondition', 'reportPlugin'])
			assert.equal(typeof api[name], 'function', name);
	assert.equal(typeof web.default, 'function');
});
