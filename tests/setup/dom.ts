// Installs a DOM before any test module loads React, Semi UI or Testing Library.
import { createRequire, registerHooks } from 'node:module';
import { GlobalRegistrator } from '@happy-dom/global-registrator';
GlobalRegistrator.register({ url: 'http://localhost/' });
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
// Semi 2.79 and React 18 emit these upstream development warnings in happy-dom (including Tooltip/Dropdown state
// updates during render). Filter only the known messages; every other console error remains visible.
const consoleError = console.error;
console.error = (...args: unknown[]) => {
	const message = args.map((value) => String(value)).join(' ');
	if (
		/findDOMNode is deprecated|ReactDOM\.render is no longer supported|unmountComponentAtNode is deprecated/.test(
			message,
		) ||
		/An update to CSSAnimation inside a test was not wrapped in act/.test(message) ||
		/An update \(setState, replaceState, or forceUpdate\) was scheduled from inside an update function/.test(message)
	)
		return;
	consoleError(...args);
};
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
registerHooks({
	resolve(specifier, context, next) {
		const semi = /^@douyinfe\/semi-(ui|icons)$/.exec(specifier);
		if (!semi) return next(specifier, context);
		const file = require.resolve(`${specifier}/dist/umd/semi-${semi[1]}.js`);
		if (!context.conditions.includes('import')) return next(file, context);
		const names = Object.keys(require(file) as object).filter((name) => /^[A-Za-z_$][\w$]*$/.test(name));
		const source = [
			`import { createRequire } from 'node:module';`,
			`const bundle = createRequire(${JSON.stringify(import.meta.url)})(${JSON.stringify(file)});`,
			`export default bundle.default ?? bundle;`,
			...names
				.filter((name) => name !== 'default')
				.map((name) => `export const ${name} = bundle[${JSON.stringify(name)}];`),
		].join('\n');
		// Keep tsx's asynchronous loader in charge of other modules on Node 22.18.
		return { url: `data:text/javascript,${encodeURIComponent(source)}`, shortCircuit: true };
	},
});
