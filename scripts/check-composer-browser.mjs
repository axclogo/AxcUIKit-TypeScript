import assert from 'node:assert/strict';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { build } from 'esbuild';
import { chromium } from '@playwright/test';
import { pathToFileURL } from 'node:url';
const folder = await mkdtemp(join(tmpdir(), 'uikit-composer-'));
const screenshots = resolve('docs/screenshots');
let browser;
try {
	await mkdir(screenshots, { recursive: true });
	await build({
		entryPoints: ['tests/browser/composer.tsx'],
		outdir: folder,
		bundle: true,
		format: 'iife',
		platform: 'browser',
		jsx: 'automatic',
		define: { 'process.env.NODE_ENV': '"production"' },
		loader: { '.woff2': 'file', '.woff': 'file', '.ttf': 'file' },
	});
	await writeFile(
		join(folder, 'index.html'),
		'<meta charset="utf-8"><link rel="stylesheet" href="composer.css"><body style="margin:0;background:var(--semi-color-bg-0);color:var(--semi-color-text-0)"><div id="root"></div><script src="composer.js"></script></body>',
	);
	browser = await chromium.launch({ headless: true, channel: process.env.PLAYWRIGHT_CHANNEL });
	const page = await browser.newPage({ viewport: { width: 720, height: 300 }, deviceScaleFactor: 2 });
	const errors = [];
	page.on('pageerror', (error) => errors.push(error.message));
	await page.goto(pathToFileURL(join(folder, 'index.html')).href);
	const input = page.getByRole('textbox', { name: '消息' });
	const initialHeight = await input.evaluate((element) => element.getBoundingClientRect().height);
	await input.focus();
	await page.waitForTimeout(50);
	const focusedHeight = await input.evaluate((element) => element.getBoundingClientRect().height);
	assert.equal(focusedHeight, initialHeight, 'composer height must stay stable on focus');
	assert.ok(initialHeight < 60, 'composer must start with one compact row');
	await input.fill('把排队消息拉回编辑，继续对话');
	const toolsBox = await page.getByRole('button', { name: '审批模式', exact: true }).boundingBox();
	const attach = page.getByRole('button', { name: '添加附件', exact: true });
	const attachBox = await attach.boundingBox();
	assert.equal(await attach.textContent(), '添加附件');
	let chooserCount = 0;
	page.on('filechooser', () => (chooserCount += 1));
	await page.locator('.axc-chat-composer-body').click({ position: { x: 6, y: 6 } });
	assert.equal(chooserCount, 0, 'blank composer area must not open the file picker');
	const [chooser] = await Promise.all([page.waitForEvent('filechooser'), attach.click()]);
	await chooser.setFiles([]);
	assert.equal(chooserCount, 1, 'only the attachment button opens the file picker');
	assert.ok(
		toolsBox && attachBox && Math.abs(attachBox.x - toolsBox.x - toolsBox.width - 8) < 1,
		'composer tools must sit beside the attachment button',
	);
	for (const theme of ['light', 'dark']) {
		await page.evaluate((theme) => document.body.setAttribute('theme-mode', theme), theme);
		for (const state of ['hover', 'focus']) {
			await input.evaluate((element) => element.blur());
			await input.hover();
			if (state === 'focus') await input.focus();
			const styles = await input.evaluate((element) => {
				const read = (element) => {
					const style = getComputedStyle(element);
					return {
						border: style.borderTopWidth,
						background: style.backgroundColor,
						shadow: style.boxShadow,
						outline: style.outlineWidth,
					};
				};
				return {
					input: read(element),
					wrapper: read(element.parentElement),
					frame: read(element.closest('.axc-chat-composer-body')),
				};
			});
			assert.equal(styles.wrapper.border, '0px', `${theme}/${state}: inner border`);
			assert.equal(styles.wrapper.background, 'rgba(0, 0, 0, 0)', `${theme}/${state}: inner background`);
			assert.equal(styles.input.border, '0px');
			assert.equal(styles.frame.border, '1px');
			await page.screenshot({ animations: 'disabled', path: join(screenshots, `composer-${theme}-${state}.png`) });
		}
	}
	assert.deepEqual(errors, []);
	console.log('Composer: light/dark hover/focus verified; four screenshots saved in docs/screenshots.');
} finally {
	await browser?.close();
	await rm(folder, { recursive: true, force: true });
}
