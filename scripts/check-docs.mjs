// Shipped documentation gate.
// 1. Stylesheets: each package's README lists the stylesheet of every UIKit package whose styled classes its
//    components render, traced through the UIKit components they render as JSX.
// 2. Names: llms.txt, the READMEs and the shipped docs mention no UIKit export that no longer exists.
// Usage: node scripts/check-docs.mjs
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (path) => readFileSync(join(root, path), 'utf8');
const exists = (path) => existsSync(join(root, path));
const packages = readdirSync(join(root, 'packages')).filter((name) => exists(`packages/${name}/src`));

/** Classes a package stylesheet defines. */
function styledClasses(pkg) {
	const path = `packages/${pkg}/src/styles.css`;
	if (!exists(path)) return new Set();
	return new Set(
		read(path)
			.replace(/\/\*[\s\S]*?\*\//g, '')
			.match(/(?<=\.)axc-[\w-]+/g) ?? [],
	);
}
function resolveRelative(from, specifier) {
	const base = normalize(join(dirname(from), specifier)).replace(/\.js$/, '');
	return [base + '.ts', base + '.tsx', join(base, 'index.ts')].find(exists);
}
function entryFile(pkg, subpath = 'index') {
	return [
		`packages/${pkg}/src/${subpath}.ts`,
		`packages/${pkg}/src/${subpath}.tsx`,
		`packages/${pkg}/src/${subpath}/index.ts`,
	].find(exists);
}
/** The source files that define the exported value `name` of `file`, following re-exports. */
function definingFiles(file, name) {
	const text = read(file);
	if (new RegExp(`export\\s+(?:const|function|class|let)\\s+${name}\\b`).test(text)) return [file];
	for (const [, list, specifier] of text.matchAll(/export\s*\{([^}]*)\}\s*from\s*'([^']+)'/g))
		for (const part of list.split(',').map((item) => item.trim())) {
			if (!part || part.startsWith('type ')) continue;
			const [original, alias = original] = part.split(/\s+as\s+/);
			if (alias === name) {
				const target = specifier.startsWith('.') ? resolveRelative(file, specifier) : undefined;
				return target ? definingFiles(target, original) : [];
			}
		}
	for (const [, specifier] of text.matchAll(/export\s*\*\s*from\s*'(\.[^']+)'/g)) {
		const target = resolveRelative(file, specifier);
		const found = target ? definingFiles(target, name) : [];
		if (found.length) return found;
	}
	return [];
}
/** Runtime (non-type) named and lazily loaded imports of `file`, as local name → source specifier and imported name. */
function runtimeImports(file) {
	const imports = new Map();
	for (const [, typeOnly, names, specifier] of read(file).matchAll(
		/import\s+(type\s+)?\{([^}]*)\}\s*from\s*'([^']+)'/g,
	)) {
		if (typeOnly) continue;
		for (const part of names.split(',').map((item) => item.trim())) {
			if (!part || part.startsWith('type ')) continue;
			const [imported, local = imported] = part.split(/\s+as\s+/);
			imports.set(local, { specifier, imported });
		}
	}
	// Lazily loaded components: `const Local = lazy(... import('specifier') ... ({ default: <module>.Name }))`.
	for (const [, local, body] of read(file).matchAll(/const\s+(\w+)\s*=\s*lazy\(([\s\S]*?)\)\s*;/g)) {
		const specifier = /import\('([^']+)'\)/.exec(body)?.[1];
		const imported = /default:\s*[^}]*?\.(\w+)\s*\}/.exec(body)?.[1];
		if (specifier && imported) imports.set(local, { specifier, imported });
	}
	return imports;
}
/** The file that defines a component rendered in `file` under the local name `name`, if it is a UIKit component. */
function componentFile(file, name) {
	const source = runtimeImports(file).get(name);
	if (!source) return undefined;
	if (source.specifier.startsWith('.')) {
		const target = resolveRelative(file, source.specifier);
		return target && (definingFiles(target, source.imported)[0] ?? target);
	}
	const entry = /^@axclogo\/uikit\/([a-z-]+)(?:\/([a-z-]+))?$/.exec(source.specifier);
	const target = entry && entryFile(entry[1], entry[2]);
	return target && definingFiles(target, source.imported)[0];
}
/**
 * Packages whose styled classes appear in `files` or in the UIKit components they render as JSX, followed through
 * the components those render in turn. Calling a function such as `notify` renders nothing of its package; only
 * rendered components count, so the result lists exactly the stylesheets the rendered markup needs.
 */
function renderedStylesheets(files) {
	const seen = new Set();
	const stack = [...files];
	const required = new Set();
	while (stack.length) {
		const file = stack.pop();
		if (seen.has(file)) continue;
		seen.add(file);
		const owner = file.split('/')[1];
		const text = read(file);
		const classes = styledClasses(owner);
		if ((text.match(/axc-[\w-]+/g) ?? []).some((name) => classes.has(name))) required.add(owner);
		for (const [, name] of text.matchAll(/<([A-Z]\w*)[\s/>]/g)) {
			const target = componentFile(file, name);
			if (target) stack.push(target);
		}
	}
	return required;
}
/** Packages whose stylesheet a host must load for the components of `pkg`. */
export function requiredStylesheets(pkg) {
	const files = [];
	const visit = (folder) => {
		for (const entry of readdirSync(join(root, folder), { withFileTypes: true }))
			if (entry.isDirectory()) visit(`${folder}/${entry.name}`);
			else if (/\.tsx?$/.test(entry.name)) files.push(`${folder}/${entry.name}`);
	};
	visit(`packages/${pkg}/src`);
	return [...renderedStylesheets(files)].sort();
}
/** Stylesheets `required` that `readme` does not list. */
export function missingStylesheets(readme, required) {
	return required.filter((pkg) => !readme.includes(`@axclogo/uikit/${pkg}/styles.css`));
}

/** Names exported by the maintained API reports. */
function exportedNames() {
	const names = new Set();
	for (const pkg of readdirSync(join(root, 'packages'))) {
		const folder = `packages/${pkg}/api`;
		if (!exists(folder)) continue;
		for (const file of readdirSync(join(root, folder))) {
			const report = read(`${folder}/${file}`);
			for (const [, name] of report.matchAll(
				/^export (?:declare )?(?:abstract )?(?:class|function|interface|type|const|enum|namespace) (\w+)/gm,
			))
				names.add(name);
			for (const [, name] of report.matchAll(/^export \{ (\w+) \}$/gm)) names.add(name);
		}
	}
	return names;
}
// Word stems UIKit exports start with. A documented name with one of these stems must be a current export.
const stems =
	/^(Axc|Assist|Analysis|Base|Chat|Choice|Code|Condition|Copy|Crud|Data|Decision|Diff|Dialog|Drawer|Form|Graph|Image|Issue|Json|List|Log|Model|Notify|Overlay|Param|Plugin|Relation|Report|Sortable|Table|Tree|UIKit|Virtual)/;
// Product and third-party names that share a stem with UIKit exports.
const external = new Set(['AxcEval', 'CodeMirror', 'JsonLogic']);
/** Names in `text` that look like UIKit exports but are not exported, excluding identifiers its examples declare. */
export function staleNames(text, exported) {
	const prose = text.replace(/\]\([^)]*\)/g, '');
	const declared = new Set(prose.match(/(?<=(?:function|const|class|interface|type)\s+)[A-Z]\w*/g) ?? []);
	const names = prose.match(/(?<![\w./-])[A-Z][a-z0-9]+(?:[A-Z][A-Za-z0-9]*)+(?![\w-])/g) ?? [];
	return [...new Set(names)].filter(
		(name) => stems.test(name) && !exported.has(name) && !declared.has(name) && !external.has(name),
	);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
	const failures = [];
	for (const pkg of packages) {
		const required = requiredStylesheets(pkg);
		for (const readme of [`packages/${pkg}/README.md`, `packages/${pkg}/README.zh-CN.md`].filter(exists))
			for (const missing of missingStylesheets(read(readme), required))
				failures.push(`${readme} does not list @axclogo/uikit/${missing}/styles.css, which ${pkg} renders`);
	}
	const exported = exportedNames();
	const docs = [
		'llms.txt',
		'README.md',
		'README.zh-CN.md',
		...readdirSync(join(root, 'docs')).map((file) => `docs/${file}`),
		...packages.flatMap((pkg) =>
			readdirSync(join(root, `packages/${pkg}`))
				.filter((file) => /^README.*\.md$/.test(file))
				.map((file) => `packages/${pkg}/${file}`),
		),
		...readdirSync(join(root, 'packages/condition/docs')).map((file) => `packages/condition/docs/${file}`),
	].filter((file) => exists(file) && /\.(md|txt)$/.test(file));
	for (const file of docs)
		for (const name of staleNames(read(file), exported))
			failures.push(`${file} mentions ${name}, which no entry exports`);
	if (failures.length) {
		console.error(failures.join('\n'));
		process.exitCode = 1;
	} else
		console.log(`Docs OK: stylesheet requirements of ${packages.length} packages and names in ${docs.length} files.`);
}
