// Production build from a consumer with no React Flow or Dagre installation.
import assert from 'node:assert/strict';
import { cp, mkdir, mkdtemp, readdir, readFile, rm, symlink, writeFile, access } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { build, version } from 'vite';
assert.match(version, /^7\./);
const root = await mkdtemp(join(tmpdir(), 'uikit-relation-vite-'));
const packageRoot = resolve(process.argv[2] ?? '.');
try {
	const modules = join(root, 'node_modules');
	await mkdir(join(modules, '@axclogo'), { recursive: true });
	// Preserve symlinks in Vite so resolution happens inside this isolated consumer.
	for (const name of await readdir('node_modules')) {
		if (name.startsWith('.') || ['@axclogo', '@xyflow', '@dagrejs'].includes(name)) continue;
		await symlink(resolve('node_modules', name), join(modules, name));
	}
	const installed = join(modules, '@axclogo/uikit');
	await mkdir(installed);
	await cp(join(packageRoot, 'dist'), join(installed, 'dist'), { recursive: true });
	await cp(join(packageRoot, 'package.json'), join(installed, 'package.json'));
	for (const peer of ['@xyflow/react', '@dagrejs/dagre']) await assert.rejects(access(join(modules, peer)));
	const pkg = JSON.parse(await readFile(join(installed, 'package.json'), 'utf8'));
	for (const entry of Object.values(pkg.exports)) {
		for (const file of typeof entry === 'string' ? [entry] : Object.values(entry)) await access(join(installed, file));
	}
	await writeFile(join(root, 'index.html'), '<div id="root"></div><script type="module" src="/main.jsx"></script>');
	await writeFile(
		join(root, 'main.jsx'),
		`
 import React from 'react';
 import { createRoot } from 'react-dom/client';
 import { RelationGraph } from '@axclogo/uikit/graph/relation';
 import '@douyinfe/semi-ui/dist/css/semi.min.css';
 import '@axclogo/uikit/graph/styles.css';
 createRoot(document.getElementById('root')).render(React.createElement(RelationGraph, {data:[]}));
 `,
	);
	const result = await build({
		root,
		configFile: false,
		logLevel: 'warn',
		resolve: { preserveSymlinks: true },
		build: { write: false, minify: false },
	});
	const outputs = (Array.isArray(result) ? result : [result]).flatMap((output) => output.output);
	const ids = outputs.filter((output) => output.type === 'chunk').flatMap((output) => Object.keys(output.modules));
	assert.ok(ids.some((id) => id.includes('@antv/g6')));
	assert.ok(
		!ids.some((id) => /@xyflow|@dagrejs|GraphWorkbench|flow-canvas/.test(id)),
		'relation must not reach workbench dependencies',
	);
	console.log(`Vite ${version}: RelationGraph built without React Flow/Dagre; all exports and styles resolve.`);
} finally {
	await rm(root, { recursive: true, force: true });
}
