// Real-browser smoke check for the graph package. Run after `npm run build`.
import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { chromium } from '@playwright/test';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const folder = await mkdtemp(join(tmpdir(), 'axc-graph-browser-'));
const screenshot = process.env.GRAPH_SCREENSHOT ?? join(tmpdir(), 'axc-graph-browser.png');
let browser;
try {
	await build({
		entryPoints: ['packages/graph/tests/browser.tsx'],
		outdir: folder,
		bundle: true,
		format: 'iife',
		platform: 'browser',
		jsx: 'automatic',
		define: { 'process.env.NODE_ENV': '"production"' },
		loader: { '.woff2': 'file', '.woff': 'file', '.ttf': 'file' },
		logLevel: 'warning',
	});
	await writeFile(
		join(folder, 'index.html'),
		'<meta charset="utf-8"><link rel="stylesheet" href="browser.css"><body style="margin:0"><div id="root"></div><script src="browser.js"></script></body>',
	);
	browser = await chromium.launch({ headless: true, channel: process.env.PLAYWRIGHT_CHANNEL });
	const page = await browser.newPage({
		viewport: { width: 1440, height: 1200 },
		reducedMotion: 'reduce',
		deviceScaleFactor: 1,
	});
	const errors = [];
	page.on('pageerror', (error) => errors.push(error.message));
	await page.goto(new URL(join(folder, 'index.html'), 'file://').href);

	const relation = page.locator('.axc-graph').first();
	await page.waitForFunction(() => window.__relationGraph?.getNodeData().length === 2);
	const search = relation.getByRole('textbox', { name: '查找节点' });
	await search.fill('Alpha');
	await search.press('Enter');
	await page.waitForFunction(() => window.__relationGraph?.getElementState('node:a').includes('selected'));
	await page.locator('body').click({ position: { x: 2, y: 2 } });
	await page.keyboard.press('Escape');
	assert.equal(await page.evaluate(() => window.__relationGraph.getElementState('node:a').includes('selected')), true);
	await relation.focus();
	await page.keyboard.press('Escape');
	await page.waitForFunction(() => !window.__relationGraph.getElementState('node:a').includes('selected'));
	const zoom = await page.evaluate(() => window.__relationGraph.getZoom());
	await page.keyboard.press('+');
	await page.waitForFunction((before) => window.__relationGraph.getZoom() > before, zoom);
	assert.equal(
		await relation
			.locator('.axc-graph-controls button')
			.first()
			.evaluate((button) => getComputedStyle(button).minHeight),
		'32px',
	);

	const workbench = page.locator('.axc-graph').nth(1);
	const node = (id) => workbench.locator(`.react-flow__node[data-id="${id}"]`);
	await node('0').waitFor();
	assert.equal(await workbench.locator('.react-flow__handle-left').count(), 3);
	assert.equal(await workbench.getByRole('img', { name: '节点缩略图' }).count(), 1);
	assert.equal(await workbench.getByRole('group', { name: '画布控制' }).count(), 1);
	assert.equal(await workbench.getByText('Host child').count(), 1);
	assert.equal(await node('0').locator('.axc-graph-badge').count(), 5);
	assert.equal(
		await workbench
			.locator('dd')
			.first()
			.evaluate((element) => getComputedStyle(element).transitionDuration),
		'0.12s',
		'the system motion setting does not change package transitions',
	);

	await page.getByRole('button', { name: 'Toggle layout' }).click();
	await page.waitForFunction(() => document.querySelectorAll('.react-flow__handle-top').length === 3);
	assert.equal(await workbench.locator('.react-flow__handle-bottom').count(), 3);
	// Read-only still draws every edge with a visible path; handles stay as hidden anchors that cannot connect.
	const edgePath = () =>
		workbench.locator('.react-flow__edge[data-id="ab"] path.react-flow__edge-path').evaluate((path) => ({
			d: path.getAttribute('d') ?? '',
			length: path.getTotalLength(),
		}));
	const editable = await edgePath();
	await page.getByRole('button', { name: 'Toggle readonly' }).click();
	await page.waitForFunction(() => document.querySelectorAll('.react-flow__handle.connectable').length === 0);
	assert.equal(await workbench.locator('.react-flow__edge').count(), 1, 'read-only keeps the edge');
	const readonly = await edgePath();
	assert.ok(readonly.length > 20, 'read-only edge has a drawn path');
	assert.equal(readonly.d, editable.d, 'read-only edge follows the same route');
	assert.equal(await workbench.locator('.react-flow__handle').count(), 6);
	for (const visibility of await workbench
		.locator('.react-flow__handle')
		.evaluateAll((handles) => handles.map((handle) => getComputedStyle(handle).visibility)))
		assert.equal(visibility, 'hidden', 'read-only handles are not shown');
	await page.getByRole('button', { name: 'Toggle readonly' }).click();
	await page.waitForFunction(() => document.querySelectorAll('.react-flow__handle.connectable').length === 6);
	await page.getByRole('button', { name: 'Toggle layout' }).click();

	await page.getByRole('button', { name: 'Add node' }).click();
	await page.getByRole('button', { name: 'Add node' }).click();
	await node('4').waitFor();
	const ids = await workbench
		.locator('.react-flow__node')
		.evaluateAll((elements) => elements.map((element) => element.dataset.id));
	assert.equal(new Set(ids).size, 5);

	await node('0').scrollIntoViewIfNeeded();
	const beforeDrag = await node('0').evaluate((element) => element.style.transform);
	const nodeBox = await node('0').boundingBox();
	assert.ok(nodeBox);
	await page.mouse.move(nodeBox.x + 40, nodeBox.y + 20);
	await page.mouse.down();
	await page.mouse.move(nodeBox.x + 90, nodeBox.y + 50, { steps: 8 });
	await page.mouse.up();
	await page.waitForFunction(
		(before) => document.querySelector('.react-flow__node[data-id="0"]').style.transform !== before,
		beforeDrag,
		{ timeout: 3000 },
	);

	await workbench.getByRole('button', { name: '适配视图' }).click();
	await page.waitForTimeout(100);
	const source = await node('2').locator('.react-flow__handle.source').boundingBox();
	const target = await node('0').locator('.react-flow__handle.target').boundingBox();
	assert.ok(source && target);
	await page.mouse.move(source.x + source.width / 2, source.y + source.height / 2);
	await page.mouse.down();
	await page.mouse.move(target.x + target.width / 2, target.y + target.height / 2, { steps: 12 });
	await page.mouse.up();
	await page.waitForFunction(() => document.querySelectorAll('.react-flow__edge').length === 2, undefined, {
		timeout: 3000,
	});

	const anchor = await workbench
		.locator('.react-flow__edge[data-id="ab"] .react-flow__edgeupdater-target')
		.boundingBox();
	assert.ok(anchor);
	// The SVG updater sits under the node layer; dispatch its mousedown directly, then use the real
	// document move/up listeners with the current handle bounds to verify the host reconnect callback.
	await workbench
		.locator('.react-flow__edge[data-id="ab"] .react-flow__edgeupdater-target')
		.dispatchEvent('mousedown', {
			button: 0,
			clientX: anchor.x + anchor.width / 2,
			clientY: anchor.y + anchor.height / 2,
		});
	await page.waitForSelector('.react-flow__handle.connectionindicator', { timeout: 3000 });
	const reconnectTarget = await node('2').locator('.react-flow__handle.target').boundingBox();
	assert.ok(reconnectTarget);
	await page.evaluate((box) => {
		const clientX = box.x + box.width / 2,
			clientY = box.y + box.height / 2;
		document.dispatchEvent(new MouseEvent('mousemove', { clientX, clientY, buttons: 1, bubbles: true }));
		document.dispatchEvent(new MouseEvent('mouseup', { clientX, clientY, button: 0, bubbles: true }));
	}, reconnectTarget);
	await page.getByText('Reconnects: 1').waitFor({ timeout: 3000 });

	const viewportBefore = await workbench
		.locator('.react-flow__viewport')
		.evaluate((element) => element.style.transform);
	await workbench.locator('.react-flow').dispatchEvent('keydown', { key: '+' });
	await page.waitForFunction(
		(before) => document.querySelector('.react-flow__viewport').style.transform !== before,
		viewportBefore,
	);

	await workbench.getByRole('button', { name: '适配视图' }).click();
	await page.evaluate(() => document.activeElement?.blur());
	await page.screenshot({ path: screenshot, fullPage: true, animations: 'disabled' });
	await page.evaluate(() => document.body.setAttribute('theme-mode', 'dark'));
	await page.screenshot({ path: screenshot.replace('.png', '-dark.png'), fullPage: true, animations: 'disabled' });
	await page.setViewportSize({ width: 375, height: 900 });
	assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), true);
	assert.deepEqual(errors, []);
	console.log(
		`Graph browser check passed: selection, scoped Escape, keyboard zoom, LR/TB handles, readonly, children, badges, drag, connect, reconnect, controls, minimap, motion independent of the system setting, dark mode and narrow viewport. Screenshots: ${screenshot}`,
	);
} finally {
	await browser?.close();
	await rm(folder, { recursive: true, force: true });
}
