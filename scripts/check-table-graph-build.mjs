// Check how the built table and graph entries reach their peers, then run the graph peer APIs.
import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { registerHooks, createRequire } from 'node:module';
import { writeFile, mkdtemp, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { bundleOptions } from './build-options.mjs';
const require = createRequire(import.meta.url);
// React-free cores load without any peer installed.
const isolated = registerHooks({
	resolve(specifier, context, next) {
		assert.doesNotMatch(specifier, /^(@antv\/|@xyflow\/|@dagrejs\/|@douyinfe\/|react)/);
		return next(specifier, context);
	},
});
try {
	for (const entry of ['table/core', 'graph/core']) {
		const path = '@axclogo/uikit/' + entry;
		assert.equal(require(path), await import(path));
	}
} finally {
	isolated.deregister();
}
// Component entries need a bundler for Semi's stylesheets, so their imports are read from build metadata.
const imports = async (entry) => {
	const { metafile } = await build({
		entryPoints: [entry],
		bundle: true,
		write: false,
		metafile: true,
		format: 'esm',
		external: ['*'],
		logLevel: 'silent',
	});
	return Object.values(metafile.outputs).flatMap((output) => output.imports);
};
const kinds = (list, path) => list.filter((entry) => entry.path === path).map((entry) => entry.kind);
const table = await imports('dist/table/index.js');
assert.ok(kinds(table, '@douyinfe/semi-ui').includes('import-statement'));
for (const peer of ['@antv/g6', '@xyflow/react', '@dagrejs/dagre']) assert.deepEqual(kinds(table, peer), []);
const graph = await imports('dist/graph/index.js');
assert.ok(kinds(graph, '@douyinfe/semi-ui').includes('import-statement'));
assert.deepEqual([...new Set(kinds(graph, '@antv/g6'))], ['dynamic-import']);
// The graph peers load and run through package resolution from built ESM.
const folder = await mkdtemp(join(process.cwd(), '.axc-probe-'));
try {
	const { outputFiles } = await build({
		...bundleOptions,
		entryPoints: ['packages/graph/tests/build-probe.ts'],
		outdir: folder,
		write: false,
	});
	const file = join(folder, 'graph.mjs');
	await writeFile(file, outputFiles[0].contents);
	const api = await import(pathToFileURL(file).href);
	const runtime = await api.loadG6();
	assert.equal(runtime.version, '5.1.1');
	assert.equal(typeof runtime.Graph, 'function');
	const layout = new api.Graph().setGraph({ rankdir: 'LR' }).setDefaultEdgeLabel(() => ({}));
	layout.setNode('a', { width: 80, height: 40 }).setNode('b', { width: 80, height: 40 }).setEdge('a', 'b');
	api.layout(layout);
	assert.ok(layout.node('a').x < layout.node('b').x);
} finally {
	await rm(folder, { recursive: true, force: true });
}
console.log('Table and graph build probes passed.');
