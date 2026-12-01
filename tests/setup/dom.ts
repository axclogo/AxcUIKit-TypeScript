// Installs a DOM before any test module loads React, Semi UI or Testing Library.
import { createRequire, registerHooks } from 'node:module';
import { fileURLToPath } from 'node:url';
import { GlobalRegistrator } from '@happy-dom/global-registrator';
GlobalRegistrator.register({ url: 'http://localhost/' });
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
// happy-dom has no canvas. Semi's bundle draws on one while it loads, so give it an inert 2D context.
const canvas = new Proxy({} as CanvasRenderingContext2D, {
	get: (_, key) => (key === 'measureText' ? () => ({ width: 0 }) : () => undefined),
	set: () => true,
});
Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', { value: () => canvas });
// happy-dom runs no CSS animations, but Semi waits for `animationend` before closing popups and reporting
// some selections. Animations finish at once, as in a browser with zero-length animations.
const finish = (node: Node) => {
	if (node instanceof Element && /-animation-/.test(node.className.toString()))
		queueMicrotask(() => node.dispatchEvent(new Event('animationend', { bubbles: true })));
};
new MutationObserver((records) => {
	for (const record of records) {
		finish(record.target);
		record.addedNodes.forEach(finish);
	}
}).observe(document, { subtree: true, attributes: true, attributeFilter: ['class'], childList: true });
// Semi's ES and CommonJS builds import stylesheets and ESM-only Markdown tooling that Node cannot load,
// so tests use its prebuilt bundles. ES imports get a wrapper naming the exports Node cannot detect in UMD code.
const require = createRequire(import.meta.url);
const wrapper = '?semi-esm';
registerHooks({
	resolve(specifier, context, next) {
		const semi = /^@douyinfe\/semi-(ui|icons)$/.exec(specifier);
		if (!semi) return next(specifier, context);
		const resolved = next(require.resolve(`${specifier}/dist/umd/semi-${semi[1]}.js`), context);
		return context.conditions.includes('import') ? { ...resolved, url: resolved.url + wrapper } : resolved;
	},
	load(url, context, next) {
		if (!url.endsWith(wrapper)) return next(url, context);
		const file = fileURLToPath(url.slice(0, -wrapper.length));
		const names = Object.keys(require(file) as object).filter((name) => /^[A-Za-z_$][\w$]*$/.test(name));
		const source = [
			`import { createRequire } from 'node:module';`,
			`const bundle = createRequire(import.meta.url)(${JSON.stringify(file)});`,
			`export default bundle.default ?? bundle;`,
			...names
				.filter((name) => name !== 'default')
				.map((name) => `export const ${name} = bundle[${JSON.stringify(name)}];`),
		].join('\n');
		return { format: 'module', source, shortCircuit: true };
	},
});
