// Check core and adapter boundaries in each component's TypeScript source.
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
					const allowed = ['react', 'react/jsx-runtime', ...SEMI];
					if (component === 'json-editor' && file === 'src/codemirror.tsx')
						allowed.push('@codemirror/lang-json', '@axclogo/uikit/code-editor');
					if (component === 'json-editor' && file === 'src/JsonObjectEditor.tsx')
						allowed.push('@axclogo/uikit/json-editor/codemirror');
					if (component === 'json-editor' && ts.isImportDeclaration(node) && node.importClause?.isTypeOnly)
						allowed.push('@axclogo/uikit/code-editor');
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
					if (core || !allowed.includes(specifier)) fail(node, `dependency not allowed: ${specifier}`);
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
for (const component of components) {
	for (const sourcePath of walk('packages/' + component + '/src')) {
		const text = readFileSync(sourcePath, 'utf8');
		if (/@douyinfe\/semi-(ui|icons)\/(dist|lib)\//.test(text))
			failures.push(`${sourcePath}: import Semi only by package name; the host loads Semi CSS`);
		if (!sourcePath.endsWith('.css')) continue;
		const css = text.replace(/\/\*[\s\S]*?\*\//g, '');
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
		(name) => !['react', 'react-dom', ...SEMI, ...GRAPH_PEERS, 'mermaid'].includes(name),
	)
)
	failures.push('package.json: unexpected peer dependency');

if (failures.length) {
	console.error(failures.join('\n'));
	process.exitCode = 1;
} else console.log('Boundaries OK for all components.');
