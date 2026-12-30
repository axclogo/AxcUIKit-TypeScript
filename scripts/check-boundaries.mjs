// Check core and adapter boundaries in each component's TypeScript source.
import { styleContract } from './style-contract.mjs';
import ts from 'typescript';
import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { components } from './components.mjs';

const walk = (dir) =>
	readdirSync(dir, { withFileTypes: true }).flatMap((entry) =>
		entry.isDirectory() ? walk(path.join(dir, entry.name)) : [path.join(dir, entry.name)],
	);
const NATIVE = ['input', 'select', 'textarea', 'button', 'option', 'form'];
const TEXT_ATTRIBUTES = ['label', 'placeholder', 'title', 'aria-label', 'alt'];
const SEMI = ['@douyinfe/semi-ui', '@douyinfe/semi-icons'];
// Diff builds its merge views on the CodeMirror packages Code Editor already uses.
const MERGE = ['@codemirror/merge', '@codemirror/state', '@codemirror/view'];
// Chat Markdown repairs streamed text for Semi MarkdownRender; Mermaid is an optional peer loaded only for closed diagrams.
const MARKDOWN = ['remend', 'mermaid'];
const CJK = /[\u3000-\u303f\u3400-\u9fff\uff00-\uffef]/;
const CODEMIRROR = ['@codemirror/lang-json', '@codemirror/language', '@lezer/highlight', '@uiw/react-codemirror'];
const GRAPH_PEERS = ['@antv/g6', '@xyflow/react', '@dagrejs/dagre'];
const failures = [];

for (const component of components) {
	const root = 'packages/' + component;

	for (const sourcePath of walk(root + '/src').filter((name) => /\.[jt]sx?$/.test(name))) {
		const file = path.relative(root, sourcePath);
		const text = readFileSync(sourcePath, 'utf8');
		const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
		const core = file.startsWith('src/core/');
		const fail = (node, message) => {
			const { line } = source.getLineAndCharacterOfPosition(node.getStart(source));
			failures.push(`${sourcePath}:${line + 1}: ${message}`);
		};
		if (!file.startsWith('src/core/locales/') && CJK.test(text))
			failures.push(`${sourcePath}: CJK text belongs in src/core/locales/`);
		const visit = (node) => {
			if (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) {
				const tag = node.tagName.getText(source);
				if (NATIVE.includes(tag)) fail(node, `<${tag}> must be a Semi UI control`);
				// Semi icons name themselves in English (role="img" aria-label="search"), which would leak into the
				// accessible name of the button or tag around them. UIKit icons are decorative; names come from text.
				if (
					/^Icon[A-Z]/.test(tag) &&
					!node.attributes.properties.some((attribute) => attribute.name?.getText(source) === 'aria-hidden')
				)
					fail(node, `<${tag}> needs aria-hidden; the accessible name comes from the visible text or aria-label`);
			}
			if (ts.isJsxText(node) && /\p{L}/u.test(node.text))
				fail(node, `hard-coded text "${node.text.trim()}"; use the locale`);
			if (
				ts.isJsxAttribute(node) &&
				TEXT_ATTRIBUTES.includes(node.name.getText(source)) &&
				node.initializer &&
				ts.isStringLiteral(node.initializer)
			)
				fail(node, `hard-coded ${node.name.getText(source)}="${node.initializer.text}"; use the locale`);
			let specifier;
			if (
				(ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) &&
				node.moduleSpecifier &&
				ts.isStringLiteral(node.moduleSpecifier)
			)
				specifier = node.moduleSpecifier.text;
			if (
				ts.isCallExpression(node) &&
				node.expression.kind === ts.SyntaxKind.ImportKeyword &&
				ts.isStringLiteral(node.arguments[0])
			)
				specifier = node.arguments[0].text;
			if (specifier) {
				if (!specifier.startsWith('.')) {
					const allowed = ['react', 'react/jsx-runtime', ...SEMI, '@axclogo/uikit/shared'];
					if (component === 'json-editor' && file === 'src/codemirror.tsx')
						allowed.push('@codemirror/lang-json', '@axclogo/uikit/code-editor');
					if (component === 'json-editor' && file === 'src/JsonEditor.tsx')
						allowed.push('@axclogo/uikit/json-editor/codemirror');
					if (component === 'json-editor' && ts.isImportDeclaration(node) && node.importClause?.isTypeOnly)
						allowed.push('@axclogo/uikit/code-editor');
					if (
						['condition', 'decision-plugins', 'report'].includes(component) &&
						((ts.isImportDeclaration(node) && node.importClause?.isTypeOnly) ||
							(ts.isExportDeclaration(node) && node.isTypeOnly))
					)
						allowed.push('@axclogo/eval');
					if (component === 'decision-plugins')
						allowed.push(
							'@axclogo/uikit/condition',
							'@axclogo/uikit/code-editor',
							'@axclogo/uikit/json-editor',
							'@axclogo/uikit/json-editor/codemirror',
						);
					if (component === 'code-editor')
						allowed.push('@uiw/react-codemirror', '@codemirror/language', '@lezer/highlight');
					if (component === 'drawer' || component === 'feedback') allowed.push('@axclogo/uikit/overlay');
					if (component === 'table')
						allowed.push('@axclogo/uikit/condition', '@axclogo/uikit/feedback', '@axclogo/uikit/list');
					if (component === 'report')
						allowed.push('@axclogo/uikit/condition', '@axclogo/uikit/decision-plugins', '@axclogo/uikit/feedback');
					if (component === 'code-editor') allowed.push('@axclogo/uikit/feedback');
					if (component === 'list') allowed.push('@tanstack/virtual-core');
					if (component === 'diff') allowed.push('@axclogo/uikit/code-editor', '@axclogo/uikit/feedback', ...MERGE);
					if (component === 'log-viewer') allowed.push('@axclogo/uikit/list', '@axclogo/uikit/feedback');
					if (component === 'chat' && file.startsWith('src/markdown/'))
						allowed.push('@axclogo/uikit/code-editor', '@axclogo/uikit/feedback', ...MARKDOWN);
					else if (component === 'chat')
						allowed.push(
							'@axclogo/uikit/list',
							'@axclogo/uikit/feedback',
							'@axclogo/uikit/code-editor',
							'@axclogo/uikit/drawer',
							'@axclogo/uikit/chat/markdown',
						);
					if (component === 'graph')
						allowed.push('@axclogo/uikit/condition', '@axclogo/uikit/feedback', ...GRAPH_PEERS);
					if (specifier === '@axclogo/uikit/shared') {
						// Shared issue types are React-free and may be used by every core.
					} else if (core || !allowed.includes(specifier)) fail(node, `dependency not allowed: ${specifier}`);
				} else {
					const target = path.normalize(path.join(path.dirname(file), specifier)).replace(/\.[jt]sx?$/, '');
					if (!target.startsWith('src/')) fail(node, `import escapes src/: ${specifier}`);
					if (target === 'src/codemirror') fail(node, 'import the CodeMirror adapter through its package subpath');
					if (core && !target.startsWith('src/core/')) fail(node, `src/core must not import ${specifier}`);
				}
			}
			ts.forEachChild(node, visit);
		};
		visit(source);
	}
}

// Semi owns control styling: package styles only lay out their own classes with Semi tokens.
const STYLE_VIOLATIONS = [
	[/\.semi-/, 'overrides a Semi class'],
	[/!important/, 'uses !important'],
	[/#[\da-f]{3,8}\b|\brgba?\(|\bhsla?\(/i, 'hard-codes a color; use a Semi token'],
	[/(^|[},])\s*(html|body|:root|\*)\s*[{,[:.]/m, 'styles a global element'],
];
/**
 * The public style contract (scripts/style-contract.mjs) is the only set of `--axc-*` variables a package may
 * read; components may also set their listed internal variables. A public variable is never declared by a plain
 * class rule, which would shadow the value a host sets on an ancestor or `:root`. No rule reads a system setting.
 */
function styleVariableViolations(component, sourcePath, text) {
	const contract = styleContract[component] ?? {};
	const known = new Set([...Object.keys(contract.public ?? {}), ...(contract.internal ?? [])]);
	const messages = [];
	const source = text.replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*/g, '');
	for (const [name] of new Set(source.match(/--axc-[\w-]*\w/g) ?? []).entries())
		if (!known.has(name)) messages.push(`${name} is not in the public style contract`);
	// Only light and dark mode follow the host; motion and colors never switch on system settings.
	for (const [query] of source.matchAll(
		/prefers-reduced-motion|prefers-contrast|prefers-reduced-transparency|forced-colors/g,
	))
		messages.push(`reads the system setting ${query}; motion and colors are set by props and the host theme`);
	if (!sourcePath.endsWith('.css')) return messages;
	for (const [, selector, body] of source.matchAll(/([^{};]+)\{([^{}]*)\}/g))
		if (/^\s*\.[\w-]+(\s*,\s*\.[\w-]+)*\s*$/.test(selector))
			for (const [, name] of body.matchAll(/(?:^|;)\s*(--axc-[\w-]+)\s*:/g))
				if (contract.public?.[name])
					messages.push(`${selector.trim()} declares public ${name}; its default belongs in the var() fallback`);
	return messages;
}
// Every public variable is read somewhere, so the contract and the stylesheets cannot drift apart.
for (const [component, { public: variables = {} }] of Object.entries(styleContract)) {
	const sources = walk('packages/' + component + '/src')
		.filter((file) => /\.(css|tsx?)$/.test(file))
		.map((file) => readFileSync(file, 'utf8'))
		.join('\n');
	for (const name of Object.keys(variables))
		if (!new RegExp('var\\(\\s*' + name + '\\b').test(sources))
			failures.push(`scripts/style-contract.mjs: ${name} is not read by ${component}`);
}
for (const component of components) {
	for (const sourcePath of walk('packages/' + component + '/src')) {
		const text = readFileSync(sourcePath, 'utf8');
		if (/\.(css|tsx?)$/.test(sourcePath))
			for (const message of styleVariableViolations(component, sourcePath, text))
				failures.push(`${sourcePath}: ${message}`);
		if (/@douyinfe\/semi-(ui|icons)\/(dist|lib)\//.test(text))
			failures.push(`${sourcePath}: import Semi only by package name; the host loads Semi CSS`);
		if (!sourcePath.endsWith('.css')) continue;
		const css = text.replace(/\/\*[\s\S]*?\*\//g, '');
		if (/calc\(\s*100vh\b/.test(css)) failures.push(`${sourcePath}: do not hard-code host viewport heights`);
		for (const [pattern, message] of STYLE_VIOLATIONS)
			if (pattern.test(css)) failures.push(`${sourcePath}: ${message}`);
	}
}
// Every complete Semi token a package reads must exist in the oldest supported Semi stylesheet.
const semiTokens = new Set(
	readFileSync('node_modules/@douyinfe/semi-ui/dist/css/semi.min.css', 'utf8').match(/--semi-[\w-]+(?=:)/g),
);
for (const component of components) {
	for (const sourcePath of walk('packages/' + component + '/src')) {
		for (const [, token] of readFileSync(sourcePath, 'utf8').matchAll(/var\((--semi-[\w-]*\w)[,)]/g))
			if (!semiTokens.has(token)) failures.push(`${sourcePath}: ${token} is not a Semi UI 2.79.0 token`);
	}
}
const pkg = JSON.parse(readFileSync('package.json', 'utf8'));
if (
	Object.keys(pkg.dependencies ?? {}).some(
		(name) => ![...CODEMIRROR, '@tanstack/virtual-core', ...MERGE, ...MARKDOWN.slice(0, 3)].includes(name),
	)
)
	failures.push('package.json: unexpected runtime dependency');
if (
	Object.keys(pkg.peerDependencies ?? {}).some(
		(name) => !['react', 'react-dom', ...SEMI, ...GRAPH_PEERS, 'mermaid', '@axclogo/eval'].includes(name),
	)
)
	failures.push('package.json: unexpected peer dependency');

if (failures.length) {
	console.error(failures.join('\n'));
	process.exitCode = 1;
} else console.log('Boundaries OK for all components.');
