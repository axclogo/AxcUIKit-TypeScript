// Real-browser acceptance for the strategy execution report layout, filters, collapse, export and dark theme.
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { pathToFileURL } from 'node:url';
import { build } from 'esbuild';
import { chromium } from '@playwright/test';
import { completedReport } from '../packages/report/demo/data.ts';

const folder = await mkdtemp(join(process.env.TMPDIR ?? tmpdir(), 'uikit-report-ui-'));
const require = createRequire(import.meta.url);
let browser;
let demoServer;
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
/** Composites a possibly translucent `rgba()` color over an opaque background, as the browser paints it. */
const over = (color, background) => {
	const [r, g, b, alpha = 1] = color.match(/[\d.]+/g).map(Number);
	const base = background.match(/[\d.]+/g).map(Number);
	return `rgb(${[r, g, b].map((value, index) => value * alpha + base[index] * (1 - alpha)).join(',')})`;
};
const contrast = (foreground, background) => {
	const a = luminance(foreground);
	const b = luminance(background);
	return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
};
try {
	await build({
		entryPoints: ['tests/browser/report-ui.tsx'],
		outdir: folder,
		entryNames: 'report-ui',
		bundle: true,
		format: 'iife',
		platform: 'browser',
		jsx: 'automatic',
		define: { 'process.env.NODE_ENV': JSON.stringify('production') },
		logLevel: 'warning',
	});
	const styles = ['@douyinfe/semi-ui/dist/css/semi.min.css', '@axclogo/uikit/report/styles.css'];
	await writeFile(
		join(folder, 'index.html'),
		`<meta charset="utf-8">${styles.map((name) => `<link rel="stylesheet" href="${pathToFileURL(require.resolve(name)).href}">`).join('')}<body><div id="root"></div><script src="report-ui.js"></script></body>`,
	);
	browser = await chromium.launch({ headless: true, channel: process.env.PLAYWRIGHT_CHANNEL });
	const page = await browser.newPage({ viewport: { width: 1440, height: 1200 }, acceptDownloads: true });
	const errors = [];
	page.on('pageerror', (error) => errors.push(error.message));
	await page.goto(pathToFileURL(join(folder, 'index.html')).href);
	await page.waitForSelector('.axc-report-strategy');
	assert.equal(await page.locator('.axc-report-strategy').count(), 3);
	assert.match(await page.locator('.axc-report-header').innerText(), /最终决策/);
	assert.doesNotMatch(
		await page.locator('.axc-report-strategy').first().innerText(),
		/实际值|运算符|比较目标|技术详情/,
	);
	const firstRule = (await page.locator('.axc-report-rule').first().innerText()).replace(/\s+/g, ' ');
	assert.match(firstRule, /#1 信用分 score 的值 80 大于等于 最低分 的值 60 满足/);
	assert.doesNotMatch(await page.locator('.axc-report-header').innerText(), /执行 ID|耗时：|schemaVersion/);
	await page.locator('.axc-report-header .axc-report-technical summary').click();
	assert.match(await page.locator('.axc-report-header').innerText(), /耗时：42ms/);
	await page.locator('.axc-report-header .axc-report-technical summary').click();
	assert.equal(await page.locator('[data-branch-status="selectedElse"] .axc-report-condition').count(), 0);
	assert.deepEqual(
		[...new Set(await page.locator('.axc-report-group-header .axc-report-disclosure').allInnerTexts())].sort(),
		['全部满足', '都不满足'].sort(),
		'group headers use plain wording, never 且/或/取反',
	);
	assert.match(await page.locator('.axc-report-strategy').nth(2).innerText(), /都不满足\s*不满足/);
	const nestedGroup = page
		.locator('.axc-report-strategy')
		.first()
		.locator('.axc-report-group-children .axc-report-group')
		.first();
	const treeGeometry = await nestedGroup.evaluate((element) => {
		const group = element.getBoundingClientRect();
		const parent = element.parentElement.closest('.axc-report-group').getBoundingClientRect();
		return { left: group.left, parentLeft: parent.left, right: group.right, parentRight: parent.right };
	});
	assert.ok(treeGeometry.left > treeGeometry.parentLeft + 8, 'nested groups are indented inside the parent group');
	assert.ok(treeGeometry.right <= treeGeometry.parentRight, 'nested groups stay inside the parent group');
	const chipGeometry = await page
		.locator('.axc-report-rule')
		.first()
		.evaluate((element) => {
			const rule = element.getBoundingClientRect();
			return [...element.children].every((child) => {
				const box = child.getBoundingClientRect();
				return box.top >= rule.top - 1 && box.bottom <= rule.bottom + 1;
			});
		});
	assert.ok(chipGeometry, 'a rule sentence fits on one line at desktop width');
	const firstGroup = page.locator('.axc-report-strategy').first().getByRole('button', { name: '全部满足' }).first();
	await firstGroup.focus();
	await firstGroup.press('Enter');
	assert.equal(await firstGroup.getAttribute('aria-expanded'), 'false');
	await firstGroup.press('Enter');
	assert.equal(await firstGroup.getAttribute('aria-expanded'), 'true');
	const toggle = (name) => page.locator('.semi-checkbox').filter({ hasText: name }).click();
	await toggle('仅看不满足');
	assert.equal(await page.locator('.axc-report-strategy').first().locator('.axc-report-rule').count(), 1);
	await toggle('仅看关键条件');
	assert.equal(await page.locator('.axc-report-strategy').first().locator('.axc-report-rule').count(), 1);
	await toggle('显示未执行');
	assert.equal(await page.locator('[data-report-status="skipped"]').count(), 0);
	assert.equal(await page.locator('[data-branch-status="skipped"]').count(), 0);
	await page.getByRole('button', { name: '全部收起' }).click();
	assert.equal(await page.locator('.axc-report-branches').count(), 0);
	await page.getByRole('button', { name: '全部展开' }).click();
	assert.ok((await page.locator('.axc-report-group-children').count()) > 0);

	const downloadPromise = page.waitForEvent('download');
	await page.getByRole('button', { name: '导出 JSON' }).click();
	const download = await downloadPromise;
	assert.equal(download.suggestedFilename(), 'execution-execution-completed.json');
	assert.deepEqual(JSON.parse(await readFile(await download.path(), 'utf8')), completedReport);

	if (process.env.UI_SCREENSHOT)
		await page.screenshot({ path: process.env.UI_SCREENSHOT.replace(/\.png$/, '-desktop.png'), fullPage: true });
	await page.setViewportSize({ width: 320, height: 1000 });
	await page.waitForTimeout(50);
	const overflow = await page.evaluate(() => ({ body: document.body.scrollWidth, viewport: window.innerWidth }));
	assert.ok(overflow.body <= overflow.viewport + 1, 'report reflows without page-level horizontal scrolling');
	// Strategy cards clip their content, so page width alone cannot reveal it: give host text and a value long content
	// and check that no element inside a card is wider than its box.
	const clipped = await page.evaluate(() => {
		const long = '没有空格的超长宿主文字'.repeat(6);
		const card = document.querySelector('.axc-report-strategy');
		for (const selector of ['.axc-report-pill', '.axc-report-mode', '.axc-report-description', '.axc-report-chip'])
			card.querySelector(selector).textContent = long;
		// The screen-reader-only label is clipped on purpose.
		return [...card.querySelectorAll(':not(.axc-report-hidden-label)')]
			.filter(
				(element) => element.scrollWidth > element.clientWidth + 1 && getComputedStyle(element).overflowX !== 'visible',
			)
			.concat(card.scrollWidth > card.clientWidth + 1 ? [card] : [])
			.map((element) => element.className);
	});
	assert.deepEqual(clipped, [], 'long host text and values wrap instead of being clipped at 320px');
	if (process.env.UI_SCREENSHOT) await page.screenshot({ path: process.env.UI_SCREENSHOT, fullPage: true });

	await page.evaluate(() => document.body.setAttribute('theme-mode', 'dark'));
	await page.waitForTimeout(50);
	const pairs = await page.evaluate(() => {
		const card = getComputedStyle(document.querySelector('.axc-report-strategy')).backgroundColor;
		return [
			'.axc-report-status',
			'.axc-report-status[data-status="matched"]',
			'.axc-report-hit',
			'.axc-report-pill',
			'.axc-report-pill-success',
			'.axc-report-chip',
		].map((selector) => {
			const style = getComputedStyle(document.querySelector(selector));
			return { selector, text: style.color, background: style.backgroundColor, card };
		});
	});
	for (const { selector, text, background, card } of pairs)
		assert.ok(contrast(text, over(background, card)) >= 4.5, `dark ${selector} text keeps readable contrast`);
	assert.deepEqual(errors, []);

	const demo = await browser.newPage({ viewport: { width: 1280, height: 1000 } });
	const demoErrors = [];
	demo.on('pageerror', (error) => demoErrors.push(error.message));
	const demoRoot = resolve('demo');
	demoServer = createServer(async (request, response) => {
		const pathname = decodeURIComponent(new URL(request.url ?? '/', 'http://localhost').pathname);
		const file = resolve(demoRoot, '.' + (pathname === '/' ? '/index.html' : pathname));
		if (!file.startsWith(demoRoot + '/')) {
			response.writeHead(403).end();
			return;
		}
		try {
			const body = await readFile(file);
			const type = file.endsWith('.wasm')
				? 'application/wasm'
				: file.endsWith('.js')
					? 'text/javascript'
					: file.endsWith('.css')
						? 'text/css'
						: 'text/html';
			response.writeHead(200, { 'content-type': type }).end(body);
		} catch {
			response.writeHead(404).end();
		}
	});
	await new Promise((done) => demoServer.listen(0, '127.0.0.1', done));
	const address = demoServer.address();
	if (address === null || typeof address === 'string') throw new TypeError('Expected demo server address');
	await demo.goto(`http://127.0.0.1:${address.port}/index.html#condition`);
	await demo.getByText('插件判断', { exact: true }).click();
	await demo.waitForSelector('.axc-plugin-editor').catch(async (error) => {
		console.error(demoErrors, await demo.locator('body').innerText());
		throw error;
	});
	await demo.getByRole('button', { name: '查询依赖字段' }).click();
	await demo
		.waitForFunction(() => document.body.textContent.includes('需要字段：min、title'))
		.catch(async (error) => {
			console.error(await demo.locator('body').innerText());
			throw error;
		});
	await demo.getByRole('combobox', { name: '结果来源' }).click();
	await demo.getByRole('option', { name: '使用样例输出' }).click();
	await demo.getByRole('textbox', { name: '样例输出（JSON）' }).fill('{"data":{"score":86}}');
	await demo.getByRole('button', { name: '模拟判断' }).click();
	await demo.waitForSelector('.axc-report-plugin').catch(async (error) => {
		console.error(await demo.locator('body').innerText());
		throw error;
	});
	assert.match(await demo.locator('.axc-report-plugin').innerText(), /插件已完成/);
	assert.deepEqual(demoErrors, []);
	console.log(
		'Report browser UI: hierarchy, filters, keyboard collapse, exact export, 320px reflow, dark contrast and web Eval integration passed.',
	);
} finally {
	await browser?.close();
	await new Promise((done, reject) =>
		demoServer ? demoServer.close((error) => (error ? reject(error) : done())) : done(),
	);
	await rm(folder, { recursive: true, force: true });
}
