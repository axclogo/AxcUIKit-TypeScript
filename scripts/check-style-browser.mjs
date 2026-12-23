// Real-browser proof that the public --axc-* variables (scripts/style-contract.mjs) reach real components from a host
// ancestor and from :root, that recoloring one component leaves the Semi controls inside it alone, and that package
// styles hold whether the host loads Semi's stylesheet before or after them. The same fixture also runs with React in
// development mode, where UIKit must cause no React warning, and no Semi icon may expose its English name.
// Run after `npm run build` (packages import each other's built entries). Uses PLAYWRIGHT_CHANNEL when set.
import assert from 'node:assert/strict';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { build } from 'esbuild';
import { chromium } from '@playwright/test';
const folder = await mkdtemp(join(tmpdir(), 'uikit-style-'));
let browser;
try {
	const bundle = (mode, outdir) =>
		build({
			entryPoints: ['tests/browser/style-variables.tsx'],
			outdir,
			bundle: true,
			format: 'iife',
			platform: 'browser',
			jsx: 'automatic',
			define: { 'process.env.NODE_ENV': JSON.stringify(mode) },
			loader: { '.woff2': 'file', '.woff': 'file', '.ttf': 'file' },
			logLevel: 'warning',
		});
	await bundle('production', folder);
	await bundle('development', join(folder, 'development'));
	const semi = pathToFileURL(createRequire(import.meta.url).resolve('@douyinfe/semi-ui/dist/css/semi.min.css')).href;
	const html = (styles) =>
		'<meta charset="utf-8">' +
		styles.map((href) => `<link rel="stylesheet" href="${href}">`).join('') +
		'<body><div id="root"></div><script src="style-variables.js"></script></body>';
	await writeFile(join(folder, 'index.html'), html([semi, 'style-variables.css']));
	await writeFile(join(folder, 'semi-last.html'), html(['style-variables.css', semi]));
	await writeFile(join(folder, 'development', 'index.html'), html([semi, 'style-variables.css']));
	browser = await chromium.launch({ headless: true, channel: process.env.PLAYWRIGHT_CHANNEL });
	const errors = [];
	/** Opens one fixture page once its lazily loaded editors are mounted. */
	async function open(file) {
		const tab = await browser.newPage({ viewport: { width: 1200, height: 2400 } });
		tab.on('pageerror', (error) => errors.push(error.message));
		await tab.goto(pathToFileURL(join(folder, file)).href);
		await tab.waitForSelector('#json .axc-json-scroll');
		await tab.waitForSelector('#code .cm-editor');
		await tab.waitForSelector('#chat .axc-chat-part-head');
		return tab;
	}
	const page = await open('index.html');
	const read = (selector, property) =>
		page.$eval(selector, (element, name) => getComputedStyle(element).getPropertyValue(name), property);
	const checks = [
		['#table .axc-table-header-row > th', 'height', '60px', 'table header height from an ancestor'],
		['#table .axc-table-crud', 'border-top-left-radius', '3px', 'composed table radius from an ancestor'],
		['#condition .axc-group', 'border-top-left-radius', '3px', 'condition group radius'],
		['#report .axc-report-group', 'border-top-left-radius', '3px', 'report group radius from an ancestor'],
		['#report .axc-report-group', 'background-color', 'rgb(11, 12, 13)', 'report group background from an ancestor'],
		['#chat .axc-chat-thread', 'border-top-left-radius', '3px', 'chat thread radius'],
		['#code .axc-code-block', 'border-top-left-radius', '3px', 'code block radius'],
		['#log .axc-log-viewer', 'border-top-left-radius', '3px', 'log viewer radius'],
		['#diff .axc-diff', 'border-top-left-radius', '3px', 'diff radius'],
		['#json .axc-json-scroll', 'border-top-left-radius', '3px', 'JSON editor frame radius'],
		['#graph-normal', 'width', '240px', 'graph node width'],
		['#graph-normal', 'border-top-left-radius', '3px', 'graph node radius'],
		['#chat .axc-chat-composer-body', 'background-color', 'rgb(1, 2, 3)', 'chat composer color alone'],
		['#log .axc-log-viewer', 'background-color', 'rgb(4, 5, 6)', 'log viewer background'],
		['#json .axc-json-head', 'background-color', 'rgb(7, 8, 9)', 'JSON editor header background'],
		['#code .axc-code-block', 'background-color', 'rgb(10, 11, 12)', 'code block background'],
	];
	for (const [selector, property, expected, label] of checks)
		assert.equal(await read(selector, property), expected, label);
	assert.ok(await page.$('#table .axc-table-crud.host-table'), 'host class reaches the composed table root');
	// Recoloring one part leaves the Semi controls in the same subtree on their own theme.
	assert.notEqual(
		await read('#chat .semi-button', 'background-color'),
		'rgb(1, 2, 3)',
		'a component color variable does not leak into Semi controls',
	);
	// A theme-wide value on :root reaches components that have no nearer override.
	await page.evaluate(() => document.documentElement.style.setProperty('--axc-code-block-radius', '5px'));
	await page.$eval('#code', (element) => element.style.removeProperty('--axc-code-block-radius'));
	assert.equal(await read('#code .axc-code-block', 'border-top-left-radius'), '5px', ':root override');
	// The package rules that lay out Semi controls outrank Semi's own rules, so stylesheet order changes nothing.
	const styles = (tab) =>
		tab.$$eval('[class*="axc-"]', (elements) =>
			elements.map((element) => {
				const computed = getComputedStyle(element);
				const name = element.className
					.toString()
					.split(' ')
					.filter((c) => c.startsWith('axc-'))
					.join('.');
				// Custom properties are Semi's and the host's tokens; only resolved CSS properties are compared.
				const properties = Array.from(computed).filter((property) => !property.startsWith('--'));
				return [
					name,
					Object.fromEntries(properties.map((property) => [property, computed.getPropertyValue(property)])),
				];
			}),
		);
	const expected = await styles(await open('index.html'));
	const actual = await styles(await open('semi-last.html'));
	assert.equal(actual.length, expected.length, 'both orders render the same elements');
	const drift = expected.flatMap(([name, properties], index) =>
		Object.entries(properties).flatMap(([property, value]) =>
			actual[index][1][property] === value ? [] : [`${name} ${property}: ${value} → ${actual[index][1][property]}`],
		),
	);
	assert.deepEqual(drift, [], 'package styles must not depend on whether Semi CSS loads first');
	// Semi icons are decorative in UIKit; their English role="img" labels must not reach accessible names.
	assert.deepEqual(
		await page.$$eval('.semi-icon[aria-label]:not([aria-label=""], [aria-hidden="true"])', (icons) =>
			icons.map((icon) => icon.getAttribute('aria-label')),
		),
		[],
		'every Semi icon inside UIKit components is aria-hidden',
	);
	// Development mode: React reports unknown DOM props, invalid nesting and failed prop types.
	const warnings = [];
	const development = await browser.newPage({ viewport: { width: 1200, height: 2400 } });
	development.on('pageerror', (error) => errors.push(error.message));
	development.on('console', (message) => {
		if (message.type() !== 'error' && message.type() !== 'warning') return;
		const text = message.text();
		// Semi UI 2.79's own React 18 deprecation warnings from Tooltip, Popover and Table internals.
		if (/findDOMNode is deprecated|scheduled from inside an update function|Support for defaultProps/.test(text))
			return;
		warnings.push(text.split('\n')[0]);
	});
	await development.goto(pathToFileURL(join(folder, 'development', 'index.html')).href);
	await development.waitForSelector('#chat .axc-code-block');
	await development.waitForSelector('#json .axc-json-scroll');
	await development.waitForTimeout(500);
	assert.deepEqual(warnings, [], 'UIKit components cause no React warning in development mode');
	assert.deepEqual(errors, []);
	console.log(`Style variables reach ${checks.length + 2} real component targets from host ancestors and :root.`);
	console.log(
		`${expected.length} package elements keep the same computed style when Semi CSS loads after the package.`,
	);
	console.log('Development mode: no React warning from UIKit components; Semi icons are decorative.');
} finally {
	await browser?.close();
	await rm(folder, { recursive: true, force: true });
}
