import assert from 'node:assert/strict';
import { after, afterEach, before, beforeEach, test } from 'node:test';
import { createRef } from 'react';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { LogViewer } from '../src/index.js';
import { installGeometry, type Geometry } from '../../list/tests/geometry.js';
let geometry: Geometry;
// Semi 2.79's Toast and Tooltip still call ReactDOM.render and findDOMNode. Keep every other error visible.
const reportError = console.error;
before(() => {
	console.error = (message?: unknown, ...args: unknown[]) => {
		if (
			typeof message === 'string' &&
			(/ReactDOM\.render is no longer supported/.test(message) || /findDOMNode is deprecated/.test(message))
		)
			return;
		reportError(message, ...args);
	};
});
after(() => {
	console.error = reportError;
});
beforeEach(() => {
	geometry = installGeometry({ viewport: 200, itemHeight: () => 20 });
});
afterEach(() => {
	cleanup();
	geometry.restore();
});
const settle = () => act(async () => {});
const scroller = (view: { container: HTMLElement }) =>
	view.container.querySelector<HTMLElement>('.axc-virtual-list-scroll')!;
const rows = (view: { container: HTMLElement }) =>
	Array.from(view.container.querySelectorAll<HTMLElement>('.axc-log-viewer-line'));
const numbers = (view: { container: HTMLElement }) =>
	rows(view).map((row) => row.querySelector('.axc-log-viewer-number')!.textContent);
const many = (count: number) => Array.from({ length: count }, (_, i) => 'line ' + (i + 1));
function quiet(run: () => void) {
	const original = console.error;
	console.error = () => {};
	try {
		run();
	} finally {
		console.error = original;
	}
}
function stubClipboard() {
	const written: string[] = [];
	Object.defineProperty(navigator, 'clipboard', {
		configurable: true,
		value: { writeText: async (value: string) => void written.push(value) },
	});
	return written;
}
test('text and lines inputs render numbered rows', async () => {
	const view = render(<LogViewer text={'a\r\nb\n\nc\n'} height={200} />);
	await settle();
	assert.deepEqual(
		rows(view).map((row) => row.querySelector('.axc-log-viewer-text')!.textContent),
		['a', 'b', '', 'c'],
	);
	assert.deepEqual(numbers(view), ['1', '2', '3', '4']);
	view.rerender(<LogViewer lines={['x', 'y']} height={200} label="日志" />);
	await settle();
	assert.deepEqual(numbers(view), ['1', '2']);
	assert.equal(screen.getByRole('log').getAttribute('aria-label'), '日志');
	view.rerender(<LogViewer lines={['x']} height={200} title={<strong>服务日志</strong>} />);
	assert.equal(view.container.querySelector('.axc-log-viewer-title')?.textContent, '服务日志');
});
test('sources and sizing modes are exclusive in the types; an invalid maxLines throws', () => {
	// @ts-expect-error -- text and lines are exclusive
	void (<LogViewer text="a" lines={['a']} />);
	// @ts-expect-error -- height and autoGrow are exclusive
	void (<LogViewer text="a" height={100} autoGrow />);
	quiet(() => assert.throws(() => render(<LogViewer text="a" maxLines={-1} />), TypeError));
});
test('empty input shows the empty state and an empty copy', async () => {
	const written = stubClipboard();
	const view = render(<LogViewer text="" />);
	await settle();
	assert.ok(screen.getByText('暂无日志'));
	assert.equal(rows(view).length, 0);
	await act(async () => {
		fireEvent.click(screen.getByRole('button', { name: '复制' }));
	});
	assert.deepEqual(written, ['']);
});
test('100,000 lines render only a window', async () => {
	const view = render(<LogViewer lines={many(100_000)} height={200} />);
	await settle();
	assert.ok(rows(view).length > 0 && rows(view).length < 60, 'rendered ' + rows(view).length);
	assert.equal(numbers(view)[0], '1');
	assert.equal((scroller(view).firstElementChild as HTMLElement).style.height, '2000000px');
	await geometry.scrollTo(scroller(view), 1_000_000);
	assert.ok(rows(view).length < 60);
	assert.ok(screen.getByText('line 50001'));
	assert.equal(screen.queryByText('line 1'), null);
});
test('follow sticks to the bottom, pauses on scroll up and resumes with 回到底部', async () => {
	const view = render(<LogViewer lines={many(100)} height={200} follow />);
	await settle();
	const el = scroller(view);
	assert.equal(geometry.top(el), 2000 - 200);
	assert.equal(screen.queryByRole('button', { name: /回到底部/ }), null);
	await geometry.scrollTo(el, 0);
	const resume = screen.getByRole('button', { name: /回到底部/ });
	view.rerender(<LogViewer lines={many(120)} height={200} follow />);
	await settle();
	assert.equal(geometry.top(el), 0, 'paused while scrolled up');
	await act(async () => {
		fireEvent.click(resume);
		await Promise.resolve();
	});
	assert.equal(geometry.top(el), 2400 - 200);
	assert.equal(screen.queryByRole('button', { name: /回到底部/ }), null);
	view.rerender(<LogViewer lines={many(130)} height={200} follow />);
	await settle();
	assert.equal(geometry.top(el), 2600 - 200);
});
test('without follow there is no 回到底部 button', async () => {
	const view = render(<LogViewer lines={many(100)} height={200} />);
	await settle();
	await geometry.scrollTo(scroller(view), 500);
	assert.equal(screen.queryByRole('button', { name: /回到底部/ }), null);
});
test('the wrap switch exists only with onWrapChange and toggles wrapping', async () => {
	const view = render(<LogViewer lines={['a']} height={200} />);
	await settle();
	assert.equal(screen.queryByRole('switch'), null);
	assert.equal(rows(view)[0].hasAttribute('data-wrap'), false);
	const calls: boolean[] = [];
	view.rerender(<LogViewer lines={['a']} height={200} wrap onWrapChange={(wrap) => calls.push(wrap)} />);
	await settle();
	assert.equal(rows(view)[0].hasAttribute('data-wrap'), true);
	const toggle = screen.getByRole('switch', { name: '自动换行' });
	assert.equal(toggle.getAttribute('aria-checked'), 'true');
	fireEvent.click(toggle);
	assert.deepEqual(calls, [false]);
});
test('ansi on maps colors to Semi tokens and off shows lines as given', async () => {
	const line = '\u001b[1;31mERR\u001b[0m ok \u001b[42mbg\u001b[0m';
	const view = render(<LogViewer lines={[line]} height={200} />);
	await settle();
	const spans = Array.from(rows(view)[0].querySelectorAll<HTMLElement>('.axc-log-viewer-text > span'));
	assert.deepEqual(
		spans.map((span) => span.textContent),
		['ERR', ' ok ', 'bg'],
	);
	assert.match(spans[0].style.color, /--semi-red-6/);
	assert.equal(spans[0].style.fontWeight, '600');
	assert.match(spans[2].style.backgroundColor, /--semi-green-5/);
	view.rerender(<LogViewer lines={[line]} height={200} ansi={false} />);
	await settle();
	assert.equal(rows(view)[0].querySelector('.axc-log-viewer-text')!.textContent, line);
});
test('invalid ANSI sequences stay literal', async () => {
	const view = render(<LogViewer lines={['a\u001b[3', 'b\u001b[2Jc']} height={200} />);
	await settle();
	assert.deepEqual(
		rows(view).map((row) => row.querySelector('.axc-log-viewer-text')!.textContent),
		['a\u001b[3', 'b\u001b[2Jc'],
	);
});
test('maxLines keeps the last lines, numbers continue and a notice shows the omitted count', async () => {
	const view = render(<LogViewer lines={many(10)} height={200} maxLines={3} />);
	await settle();
	assert.ok(screen.getByText('已省略前 7 行'));
	assert.deepEqual(numbers(view), ['8', '9', '10']);
	view.rerender(<LogViewer lines={many(10)} height={200} maxLines={10} />);
	await settle();
	assert.equal(screen.queryByText(/已省略/), null);
});
test('copy writes the visible text without ANSI codes, raw when ansi is off', async () => {
	const written = stubClipboard();
	const lines = ['\u001b[31mred\u001b[0m a', 'plain\u001b[3', 'old', 'x'];
	const view = render(<LogViewer lines={lines} height={200} maxLines={3} />);
	await settle();
	const copy = () => act(async () => void fireEvent.click(screen.getByRole('button', { name: '复制' })));
	await copy();
	view.rerender(<LogViewer lines={lines} height={200} ansi={false} />);
	await settle();
	await copy();
	assert.deepEqual(written, ['plain\u001b[3\nold\nx', lines.join('\n')]);
});
test('download builds a Blob link with the given name and revokes the URL', async () => {
	const created: Blob[] = [];
	const revoked: string[] = [];
	const clicked: { href: string; download: string }[] = [];
	const original = {
		create: URL.createObjectURL,
		revoke: URL.revokeObjectURL,
		click: HTMLAnchorElement.prototype.click,
	};
	URL.createObjectURL = (blob) => (created.push(blob as Blob), 'blob:log-' + created.length);
	URL.revokeObjectURL = (url) => void revoked.push(url);
	HTMLAnchorElement.prototype.click = function (this: HTMLAnchorElement) {
		clicked.push({ href: this.href, download: this.download });
		assert.deepEqual(revoked, [], 'revoked only after the click');
	};
	try {
		render(<LogViewer lines={['\u001b[32mok\u001b[0m', 'done']} height={200} downloadName="run.log" />);
		await settle();
		fireEvent.click(screen.getByRole('button', { name: '下载' }));
		assert.deepEqual(clicked, [{ href: 'blob:log-1', download: 'run.log' }]);
		assert.deepEqual(revoked, ['blob:log-1']);
		assert.equal(await created[0].text(), 'ok\ndone');
	} finally {
		URL.createObjectURL = original.create;
		URL.revokeObjectURL = original.revoke;
		HTMLAnchorElement.prototype.click = original.click;
	}
});
test('the download button is hidden without downloadName', async () => {
	render(<LogViewer lines={['a']} height={200} />);
	await settle();
	assert.equal(screen.queryByRole('button', { name: '下载' }), null);
});
test('height, autoGrow and fill-parent sizing', async () => {
	const body = (view: { container: HTMLElement }) => view.container.querySelector<HTMLElement>('.axc-log-viewer-body')!;
	const root = (view: { container: HTMLElement }) => view.container.querySelector<HTMLElement>('.axc-log-viewer')!;
	const view = render(<LogViewer lines={many(5)} autoGrow />);
	await settle();
	assert.equal(body(view).style.height, '100px');
	assert.equal(root(view).style.height, '');
	assert.equal(body(view).style.maxHeight, '');
	view.rerender(<LogViewer lines={many(100)} autoGrow maxHeight={150} />);
	assert.equal(body(view).style.height, '2000px');
	assert.equal(body(view).style.maxHeight, '150px');
	view.rerender(<LogViewer lines={many(100)} autoGrow maxHeight="40vh" />);
	assert.equal(body(view).style.height, '2000px');
	assert.equal(body(view).style.maxHeight, '40vh');
	view.rerender(<LogViewer lines={many(100)} autoGrow maxLines={5} />);
	assert.equal(body(view).style.height, '120px');
	view.rerender(<LogViewer lines={many(5)} height={240} />);
	assert.equal(root(view).style.height, '240px');
	view.rerender(<LogViewer lines={many(5)} />);
	assert.equal(root(view).style.height, '');
});

test('root props, styles and ref pass through', async () => {
	const ref = createRef<HTMLDivElement>();
	const view = render(
		<LogViewer
			ref={ref}
			lines={['a']}
			height={200}
			className="extra"
			id="log-viewer"
			data-host="log"
			style={{ width: 320 }}
		/>,
	);
	await settle();
	const root = view.container.querySelector<HTMLElement>('.axc-log-viewer')!;
	assert.equal(ref.current, root);
	assert.equal(root.id, 'log-viewer');
	assert.equal(root.dataset.host, 'log');
	assert.equal(root.style.width, '320px');
	assert.equal(root.style.height, '200px');
	assert.ok(root.classList.contains('extra'));
});

test('copy reads the latest retained log after streamed data replaces the previous lines', async () => {
	const written = stubClipboard();
	const view = render(<LogViewer lines={['old']} height={200} />);
	await settle();
	view.rerender(<LogViewer lines={['old', '\u001b[32mnew\u001b[0m', 'latest']} maxLines={2} height={200} />);
	await settle();
	await act(async () => void fireEvent.click(screen.getByRole('button', { name: '复制' })));
	assert.deepEqual(written, ['new\nlatest']);
});
