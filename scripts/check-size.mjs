// Keep separately importable component bundles small (gzip bytes).
// A budget either covers every JavaScript file of a package (`js`) or, for packages whose entries must load
// independently, each entry with the chunks it imports statically (`entries`); lazy chunks are not counted.
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { gzipSync } from 'node:zlib';
const budgets = {
	'decision-plugins': { js: 16000, css: 1500 },
	report: { js: 24000, css: 4000 },
	feedback: { js: 4000, css: 1000 },
	drawer: { js: 4000, css: 1500 },
	overlay: { js: 2000, css: 0 },
	'code-editor': { js: 2500, css: 1000 },
	table: { js: 32000, css: 4500 },
	// Each entry with its static imports, so the relation and workbench engines are checked apart.
	graph: { entries: { index: 6000, relation: 20000, workbench: 22000 }, css: 4000 },
	condition: { js: 22_000, css: 1_500 },
	'json-editor': { js: 18_000, css: 1_500 },
	list: { js: 4000, css: 1000 },
	diff: { js: 6000, css: 1000 },
	'log-viewer': { js: 6000, css: 1000 },
	chat: { entries: { index: 30_000, core: 6000, markdown: 12_000 }, css: 4000 },
};
const size = (file) => gzipSync(readFileSync(file)).length;
/** The entry file and every chunk reachable through static imports, without dynamic `import()` targets. */
function closure(file, seen = new Set()) {
	if (seen.has(file)) return seen;
	seen.add(file);
	const source = readFileSync(file, 'utf8').replace(/import\(\s*["'][^"']+["']\s*\)/g, '');
	for (const [, target] of source.matchAll(/(?:from|import)\s*["'](\.\.?\/[^"']+)["']/g))
		closure(join(dirname(file), target), seen);
	return seen;
}
for (const [component, budget] of Object.entries(budgets)) {
	const output = `dist/${component}`;
	const css = budget.css ? size(`${output}/styles.css`) : 0;
	const checks = budget.entries
		? Object.entries(budget.entries).map(([entry, limit]) => {
				const files = [...closure(`${output}/${entry}.js`)];
				return [`${component}/${entry}`, files.reduce((total, file) => total + size(file), 0), limit];
			})
		: [
				[
					component,
					readdirSync(output, { recursive: true })
						.filter((file) => file.endsWith('.js'))
						.reduce((total, file) => total + size(`${output}/${file}`), 0),
					budget.js,
				],
			];
	for (const [name, js, limit] of checks) {
		const summary = `${name} size: JS ${js} B / ${limit} B, CSS ${css} B / ${budget.css} B (gzip)`;
		if (js > limit || css > budget.css) {
			console.error(summary + ' exceeds budget');
			process.exitCode = 1;
		} else console.log(summary);
	}
}
