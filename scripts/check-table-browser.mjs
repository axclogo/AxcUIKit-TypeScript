// Real-browser resize regression coverage for Table layout and composed-table state retention.
// Run after `npm run build` so the fixture consumes the published entry points.
import assert from 'node:assert/strict';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { build } from 'esbuild';
import { chromium } from '@playwright/test';

const folder = await mkdtemp(join(process.env.TMPDIR ?? tmpdir(), 'uikit-table-resize-'));
let browser;
try {
	await build({
		entryPoints: ['tests/browser/table-resize.tsx'],
		outdir: folder,
		entryNames: 'table-resize',
		bundle: true,
		format: 'iife',
		platform: 'browser',
		jsx: 'automatic',
		define: { 'process.env.NODE_ENV': JSON.stringify('production') },
		loader: { '.woff2': 'file', '.woff': 'file', '.ttf': 'file' },
		logLevel: 'warning',
	});
	const semi = pathToFileURL(createRequire(import.meta.url).resolve('@douyinfe/semi-ui/dist/css/semi.min.css')).href;
	await writeFile(
		join(folder, 'index.html'),
		`<meta charset="utf-8"><link rel="stylesheet" href="${semi}"><link rel="stylesheet" href="table-resize.css"><body><div id="root"></div><script src="table-resize.js"></script></body>`,
	);
	browser = await chromium.launch({ headless: true, channel: process.env.PLAYWRIGHT_CHANNEL, args: ['--disable-gpu'] });
	const page = await browser.newPage({ viewport: { width: 1800, height: 1400 } });
	const errors = [];
	page.on('pageerror', (error) => errors.push(error.message));
	await page.goto(pathToFileURL(join(folder, 'index.html')).href + (process.env.TABLE_QUERY ?? ''));
	await page.waitForSelector('#virtual .semi-table-body').catch((error) => {
		console.error(errors);
		throw error;
	});
	const metrics = (selector) =>
		page.$eval(selector, (element) => {
			const rect = element.getBoundingClientRect();
			return { width: rect.width, clientWidth: element.clientWidth, scrollWidth: element.scrollWidth };
		});
	const resize = async (width) => {
		await page.evaluate((next) => window.tableResize(next), width);
		await page.waitForFunction(
			(next) => document.querySelector('#virtual').getBoundingClientRect().width === next,
			width,
		);
		await page.waitForTimeout(80);
	};
	const widths = (selector) =>
		page.$eval(selector, (table) => [...table.querySelectorAll('col')].map((col) => col.style.width));
	const mounts = () => page.evaluate(() => window.tableMounts);
	const helpers = await page.evaluate(() => ({
		action: window.tableHelpers.action(),
		content: window.tableHelpers.content(document.getElementById('virtual')),
		scroll: window.tableHelpers.scroll(document.querySelector('#virtual .semi-table-body')),
	}));
	assert.ok(helpers.action >= 64);
	assert.equal(helpers.content, 1157);
	assert.ok(helpers.scroll > 0);

	// A plain table keeps its Semi instance and uncontrolled selection across host resizes.
	await page.locator('#base .semi-checkbox').nth(1).click();
	await page.evaluate(() => {
		window.baseTableNode = document.querySelector('#base table');
	});
	const columnsOnly = process.env.TABLE_QUERY?.includes('columns') ?? false;
	if (columnsOnly) {
		await page.evaluate(() => window.tableColumnWidth(240));
		await page.waitForFunction(() =>
			document.querySelector('#base col:nth-child(2)')?.getAttribute('style')?.includes('240px'),
		);
		assert.deepEqual((await widths('#base table')).slice(1, 3), ['240px', '180px']);
		const resizeHandle = page.getByRole('separator', { name: '调整列宽' }).first();
		await resizeHandle.focus();
		await resizeHandle.press('ArrowRight');
		await page.waitForFunction(() =>
			document.querySelector('#base col:nth-child(2)')?.getAttribute('style')?.includes('241px'),
		);
		await resizeHandle.press('Enter');
		assert.equal(await page.evaluate(() => document.querySelector('#base table') === window.baseTableNode), true);
		assert.equal(await page.$eval('#base tbody input[type="checkbox"]', (input) => input.checked), true);
		assert.deepEqual(errors, []);
		console.log('Table browser columns: external widths update the colgroup without remounting.');
	} else {
		assert.equal(await page.$eval('#base tbody input[type="checkbox"]', (input) => input.checked), true);
		assert.equal(await page.evaluate(() => document.querySelector('#base table') === window.baseTableNode), true);

		// Wide virtual tables fill their parent. Narrow tables keep native widths and scroll only their own body.
		for (const width of [1600, 800, 1157]) {
			await resize(width);
			const wrapper = await metrics('#virtual .semi-table-wrapper');
			const body = await metrics('#virtual .semi-table-body');
			assert.equal(Math.round(wrapper.width), width, 'virtual wrapper fills the parent at ' + width);
			assert.equal(
				Math.round(body.width),
				Math.round(wrapper.width) - 1,
				'body fills the bordered table wrapper at ' + width,
			);
			assert.ok(Math.abs((await page.$eval('#virtual th', (cell) => cell.getBoundingClientRect().width)) - 120) < 0.5);
			const headerTable = await metrics('#virtual .semi-table-header table');
			if (width === 800) assert.ok(headerTable.width > body.width, 'narrow header keeps the natural table width');
			else assert.equal(Math.round(headerTable.width), Math.round(body.width), 'wide header fills the body viewport');
			if (width === 800) assert.ok(body.scrollWidth > body.clientWidth, 'narrow body has internal horizontal overflow');
			else assert.ok(body.scrollWidth <= body.clientWidth + 1, 'wide body does not overflow horizontally');
			const headerValue = await page.$eval(
				'#virtual thead th:last-child',
				(cell) => cell.getBoundingClientRect().width,
			);
			const rowValue = await page.$eval(
				'#virtual .semi-table-tbody .semi-table-row-cell:last-child',
				(cell) => cell.getBoundingClientRect().width,
			);
			assert.ok(Math.abs(headerValue - rowValue) < 1, 'virtual header and body cells stay aligned');
		}
		assert.equal(
			await page.$eval('#virtual .semi-table-body', (body) => body.contains(document.querySelector('#crud'))),
			false,
		);
		if (!process.env.TABLE_QUERY?.includes('nocomposed')) {
			assert.equal(
				await page.$eval('#crud .semi-table-body', (body) =>
					body.contains(
						document.querySelector('#crud .axc-table-tools, #crud .axc-table-filters, #crud .axc-table-footer'),
					),
				),
				false,
				'CRUD toolbar, filters and pagination stay outside the horizontal scroll area',
			);
		}
		if (!process.env.TABLE_QUERY?.includes('nocomposed'))
			assert.equal(
				await page.$eval('#analysis-semi', (element) => element.classList.contains('semi-table-wrapper')),
				true,
			);

		if (!process.env.TABLE_QUERY?.includes('nocomposed')) {
			// Composed state survives resize without remounting any table component.
			await page.locator('#tree [data-axc-tree-toggle]').first().click();
			assert.ok(await page.locator('#tree [data-row-key="number:2"]').count());
			const crud = page.locator('#crud input').first();
			await crud.fill('draft filter');
			await page.locator('#analysis input').first().fill('draft search');
			await crud.focus();
			await resize(800);
			assert.equal(await crud.evaluate((input) => input === document.activeElement), true, 'CRUD input keeps focus');
			assert.ok(await page.locator('#tree [data-row-key="number:2"]').count(), 'tree expansion survives resize');
			assert.equal(await page.locator('#analysis input').first().inputValue(), 'draft search');
			assert.deepEqual(await mounts(), { base: 1, tree: 1, crud: 1, analysis: 1 });
		}
		assert.deepEqual(errors, []);
		console.log('Table browser resize: colgroup, wide/narrow virtual scrolling, alignment and composed state passed.');
	}
} finally {
	await browser?.close();
	await rm(folder, { recursive: true, force: true });
}
