// Real-browser acceptance for read-only condition results, host issues and configuration-only plugin authoring.
import assert from 'node:assert/strict';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { build } from 'esbuild';
import { chromium } from '@playwright/test';

const require = createRequire(import.meta.url);
const evaluator = require('@axclogo/eval/node');
const luminance = (color) => {
	const channels = color
		.match(/[\d.]+/g)
		.slice(0, 3)
		.map(Number)
		.map((value) => {
			const channel = value / 255;
			return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
		});
	return channels[0] * 0.2126 + channels[1] * 0.7152 + channels[2] * 0.0722;
};
const contrast = (foreground, background) => {
	const a = luminance(foreground);
	const b = luminance(background);
	return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
};
const folder = await mkdtemp(join(process.env.TMPDIR ?? tmpdir(), 'uikit-condition-ui-'));
let browser;
try {
	const fields = [
		{ name: 'score', label: '分数', dataType: 'number', valueSources: ['value', 'field'] },
		{ name: 'threshold', label: '阈值', dataType: 'number' },
		{ name: 'country', label: '国家' },
		{ name: 'status', label: '状态' },
	];
	const value = {
		combinator: 'and',
		not: false,
		rules: [
			{ field: 'score', operator: '>=', value: 'threshold', valueSource: 'field' },
			{ field: 'country', operator: '=', value: 'US' },
			{ field: 'status', operator: 'null', value: null },
		],
	};
	const record = { score: 90, threshold: 80, country: 'CN' + 'x'.repeat(200), status: null };
	const result = evaluator.simulateCondition(value, { fields }, record, false);
	await build({
		entryPoints: ['tests/browser/condition-ui.tsx'],
		outdir: folder,
		entryNames: 'condition-ui',
		bundle: true,
		format: 'iife',
		platform: 'browser',
		jsx: 'automatic',
		define: { 'process.env.NODE_ENV': JSON.stringify('production') },
		loader: { '.woff2': 'file', '.woff': 'file', '.ttf': 'file' },
		logLevel: 'warning',
	});
	const styles = [
		'@douyinfe/semi-ui/dist/css/semi.min.css',
		'@axclogo/uikit/feedback/styles.css',
		'@axclogo/uikit/condition/styles.css',
		'@axclogo/uikit/decision-plugins/styles.css',
	];
	await writeFile(
		join(folder, 'index.html'),
		`<meta charset="utf-8">${styles.map((name) => `<link rel="stylesheet" href="${pathToFileURL(require.resolve(name)).href}">`).join('')}<body><div id="root"></div><script src="condition-ui.js"></script></body>`,
	);
	browser = await chromium.launch({ headless: true, channel: process.env.PLAYWRIGHT_CHANNEL });
	const page = await browser.newPage({ viewport: { width: 768, height: 1200 } });
	const errors = [];
	page.on('pageerror', (error) => errors.push(error.message));
	await page.addInitScript((externalResult) => {
		window.externalResult = externalResult;
	}, result);
	await page.goto(pathToFileURL(join(folder, 'index.html')).href);
	await page.waitForSelector('#result .axc-result');
	assert.match(await page.locator('#result').innerText(), /左值：90 · 右值：80/);
	assert.match(await page.locator('#result').innerText(), /左值：null · 右值：null/);
	assert.equal(await page.locator('#result button, #result input, #result select').count(), 0);
	const wrap = await page.$eval('#result .axc-result', (element) => ({
		client: element.clientWidth,
		scroll: element.scrollWidth,
	}));
	assert.ok(wrap.scroll <= wrap.client + 1, 'long record values wrap inside the narrow result panel');

	const field = page.locator('#issues').getByRole('combobox', { name: '条件字段' }).first();
	await field.focus();
	await page.waitForFunction(() => document.body.textContent.includes('该事件不提供此字段'));
	assert.ok(await field.evaluate((element) => element.classList.contains('semi-select-error')));

	const marker = page.locator('.axc-plugin-issue-root');
	await marker.focus();
	await page.waitForFunction(() => document.body.textContent.includes('计划配置不可用'));
	const overlap = await page.evaluate(() => {
		const marker = document.querySelector('.axc-plugin-issue-root').getBoundingClientRect();
		const select = document.querySelector('#plugin .semi-select').getBoundingClientRect();
		return (
			marker.left < select.right &&
			marker.right > select.left &&
			marker.top < select.bottom &&
			marker.bottom > select.top
		);
	});
	assert.equal(overlap, false, 'the plan issue marker does not cover the mode control');
	assert.equal(await page.getByRole('button', { name: '测试插件' }).count(), 0);
	assert.equal(await page.getByRole('button', { name: '模拟判断' }).count(), 0);
	await page.getByRole('textbox', { name: 'Endpoint' }).fill('b');
	assert.equal(await page.evaluate(() => window.executions), 0);
	// Each tick of a group bracket meets the vertical centre of its rule's first control line (or of its subgroup), and
	// an only child's tick meets the centred logic marker, in wide and narrow containers.
	for (const section of ['#bracket-wide', '#bracket-narrow']) {
		const misses = await page.evaluate((selector) => {
			const centre = (element) => {
				const box = element.getBoundingClientRect();
				return box.top + box.height / 2;
			};
			const results = [];
			for (const branch of document.querySelectorAll(`${selector} .axc-branch`)) {
				const box = branch.getBoundingClientRect();
				const after = getComputedStyle(branch, '::after');
				const before = getComputedStyle(branch, '::before');
				const tick =
					after.display !== 'none'
						? box.top + parseFloat(after.top)
						: branch.matches(':first-child')
							? box.top + parseFloat(before.top)
							: box.bottom - parseFloat(before.bottom) - 1;
				const target = branch.matches(':only-child')
					? centre(branch.closest('.axc-group-tree').querySelector(':scope > .axc-logic'))
					: branch.classList.contains('axc-subgroup')
						? centre(branch)
						: centre(branch.querySelector('.axc-field'));
				if (Math.abs(tick - target) > 1.5) results.push({ branch: branch.textContent.slice(0, 20), tick, target });
			}
			return results;
		}, section);
		assert.deepEqual(misses, [], `${section}: bracket ticks meet their rows`);
		assert.equal(
			await page.locator(`${section} .axc-group-empty .axc-logic-trigger`).textContent(),
			'都不',
			`${section}: an empty group is one row with its marker`,
		);
	}
	const markerContrast = () =>
		page.evaluate(() => {
			const style = getComputedStyle(document.querySelector('#bracket-wide .axc-logic-trigger'));
			return { text: style.color, background: style.backgroundColor };
		});
	const light = await markerContrast();
	assert.ok(contrast(light.text, light.background) >= 4.5, 'light logic marker text keeps readable contrast');
	await page.evaluate(() => document.body.setAttribute('theme-mode', 'dark'));
	await page.waitForTimeout(50);
	const colors = await page.evaluate(() => {
		const result = document.querySelector('#result .axc-result');
		const marker = document.querySelector('.axc-plugin-issue-root');
		const editor = document.querySelector('.axc-plugin-editor');
		return {
			resultText: getComputedStyle(result.querySelector('span')).color,
			resultBackground: getComputedStyle(result.closest('.axc-condition-simulation-result')).backgroundColor,
			marker: getComputedStyle(marker).color,
			editorBackground: getComputedStyle(editor).backgroundColor,
		};
	});
	assert.ok(contrast(colors.resultText, colors.resultBackground) >= 4.5, 'dark result text keeps readable contrast');
	assert.ok(contrast(colors.marker, colors.editorBackground) >= 4.5, 'dark plan issue marker keeps readable contrast');
	const dark = await markerContrast();
	assert.ok(contrast(dark.text, dark.background) >= 4.5, 'dark logic marker text keeps readable contrast');
	assert.deepEqual(errors, []);
	if (process.env.UI_SCREENSHOT) await page.screenshot({ path: process.env.UI_SCREENSHOT, fullPage: true });
	console.log(
		'Condition browser UI: result values/wrapping, keyboard issue tooltips, zero-execution configuration, bracket geometry and marker contrast passed.',
	);
} finally {
	await browser?.close();
	await rm(folder, { recursive: true, force: true });
}
