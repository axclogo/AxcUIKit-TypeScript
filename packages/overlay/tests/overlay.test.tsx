import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';
import { useState, type ReactNode } from 'react';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { ImagePreview, OverlayDepthProvider, useOverlayEscape, type OverlayEscape } from '../src/index.js';

afterEach(cleanup);

function Layer({
	active,
	closeOnEsc = true,
	onClose,
	children,
}: {
	active: boolean;
	closeOnEsc?: boolean;
	onClose: () => void;
	children?: ReactNode;
}) {
	useOverlayEscape({ active, closeOnEsc, onClose });
	return <OverlayDepthProvider>{children}</OverlayDepthProvider>;
}

test('ImagePreview uses open and participates in topmost-only Escape handling', async () => {
	const calls: string[] = [];
	render(
		<Layer active onClose={() => calls.push('outer')}>
			<ImagePreview
				open
				src="data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Wl6ZQAAAABJRU5ErkJggg=="
				previewTitle="预览"
				closeOnEsc={false}
				onClose={() => calls.push('preview')}
			/>
		</Layer>,
	);
	await waitFor(() => assert.ok(screen.getByText('预览')));
	fireEvent.keyDown(document.body, { key: 'Escape', keyCode: 27 });
	assert.deepEqual(calls, []);
});

test('ImagePreview defaults to hidden and requests closure when opened', () => {
	let closed = 0;
	const view = render(
		<ImagePreview
			src="data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Wl6ZQAAAABJRU5ErkJggg=="
			onClose={() => closed++}
		/>,
	);
	assert.equal(document.querySelector('.semi-image-preview'), null);
	view.rerender(
		<ImagePreview
			open
			src="data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Wl6ZQAAAABJRU5ErkJggg=="
			onClose={() => closed++}
		/>,
	);
	fireEvent.keyDown(document.body, { key: 'Escape', keyCode: 27 });
	assert.equal(closed, 1);
});

test('nested layers restore focus through an older parent whose effect registered later', async () => {
	const calls: string[] = [];
	const trigger = document.createElement('button');
	document.body.append(trigger);
	trigger.focus();
	function Host() {
		const [outer, setOuter] = useState(true);
		const [inner, setInner] = useState(true);
		return (
			<Layer
				active={outer}
				onClose={() => {
					calls.push('outer');
					setOuter(false);
				}}
			>
				<Layer
					active={inner}
					onClose={() => {
						calls.push('inner');
						setInner(false);
					}}
				/>
			</Layer>
		);
	}
	try {
		render(<Host />);
		trigger.blur();
		fireEvent.keyDown(document.body, { key: 'Escape', keyCode: 27 });
		assert.deepEqual(calls, ['inner']);
		await act(async () => {});
		assert.equal(document.activeElement, trigger);
		trigger.blur();
		fireEvent.keyDown(document.body, { key: 'Escape', keyCode: 27 });
		assert.deepEqual(calls, ['inner', 'outer']);
		await act(async () => {});
		assert.equal(document.activeElement, trigger);
	} finally {
		trigger.remove();
	}
});

test('same-depth layers use activation order rather than React tree order', () => {
	const calls: string[] = [];
	function Host() {
		const [first, setFirst] = useState(false);
		const [second, setSecond] = useState(false);
		return (
			<>
				<button onClick={() => setSecond(true)}>打开第二个</button>
				<button onClick={() => setFirst(true)}>打开第一个</button>
				<Layer
					active={first}
					onClose={() => {
						calls.push('first');
						setFirst(false);
					}}
				/>
				<Layer
					active={second}
					onClose={() => {
						calls.push('second');
						setSecond(false);
					}}
				/>
			</>
		);
	}
	const view = render(<Host />);
	fireEvent.click(view.getByText('打开第二个'));
	fireEvent.click(view.getByText('打开第一个'));
	fireEvent.keyDown(document.body, { key: 'Escape', keyCode: 27 });
	assert.deepEqual(calls, ['first']);
	fireEvent.keyDown(document.body, { key: 'Escape', keyCode: 27 });
	assert.deepEqual(calls, ['first', 'second']);
});

test('focus restoration leaves focus moved by the host untouched', async () => {
	function Host() {
		const [open, setOpen] = useState(false);
		return (
			<>
				<button onClick={() => setOpen(true)}>打开</button>
				<button>其他焦点</button>
				<Layer active={open} onClose={() => setOpen(false)} />
			</>
		);
	}
	const view = render(<Host />);
	const trigger = view.getByText('打开');
	const other = view.getByText('其他焦点');
	trigger.focus();
	fireEvent.click(trigger);
	other.focus();
	fireEvent.keyDown(document.body, { key: 'Escape', keyCode: 27 });
	await act(async () => {});
	assert.equal(document.activeElement, other);
});

test('a newer layer prevents an older layer from restoring focus behind it', async () => {
	const trigger = document.createElement('button');
	document.body.append(trigger);
	function Pair({ older, newer }: { older: boolean; newer: boolean }) {
		return (
			<>
				<Layer active={older} onClose={() => {}} />
				<Layer active={newer} onClose={() => {}} />
			</>
		);
	}
	try {
		const view = render(<Pair older={false} newer={false} />);
		trigger.focus();
		view.rerender(<Pair older newer={false} />);
		view.rerender(<Pair older newer />);
		trigger.blur();
		view.rerender(<Pair older={false} newer />);
		await act(async () => {});
		assert.equal(document.activeElement, document.body);
	} finally {
		trigger.remove();
	}
});

test('a top layer with closeOnEsc=false consumes Escape without closing a lower layer', () => {
	const calls: string[] = [];
	render(
		<Layer active onClose={() => calls.push('outer')}>
			<Layer active closeOnEsc={false} onClose={() => calls.push('inner')} />
		</Layer>,
	);
	assert.equal(fireEvent.keyDown(document.body, { key: 'Escape', keyCode: 27 }), false);
	assert.deepEqual(calls, []);
});

test('non-Escape keys are ignored and repeated Escape is consumed without closing', () => {
	let calls = 0;
	render(<Layer active onClose={() => calls++} />);
	assert.equal(fireEvent.keyDown(document.body, { key: 'Enter', keyCode: 13 }), true);
	assert.equal(calls, 0);
	assert.equal(fireEvent.keyDown(document.body, { key: 'Escape', keyCode: 27, repeat: true }), false);
	assert.equal(calls, 0);
	fireEvent.keyDown(document.body, { key: 'Escape', keyCode: 27 });
	assert.equal(calls, 1);
});

test('Escape is left untouched when no overlay is active', () => {
	assert.equal(fireEvent.keyDown(document.body, { key: 'Escape', keyCode: 27 }), true);
});

test('restoreFocus is safe before registration and after cleanup', async () => {
	let controls: OverlayEscape | undefined;
	function Host() {
		const [open, setOpen] = useState(false);
		controls = useOverlayEscape({ active: open, onClose: () => setOpen(false) });
		return <button onClick={() => setOpen(true)}>打开</button>;
	}
	const view = render(<Host />);
	controls!.restoreFocus();
	const trigger = view.getByText('打开');
	trigger.focus();
	fireEvent.click(trigger);
	trigger.blur();
	fireEvent.keyDown(document.body, { key: 'Escape', keyCode: 27 });
	await act(async () => {});
	controls!.restoreFocus();
	assert.equal(document.activeElement, trigger);
});

test('focus restoration ignores a disconnected opening target', async () => {
	const trigger = document.createElement('button');
	document.body.append(trigger);
	trigger.focus();
	function Host() {
		const [open, setOpen] = useState(true);
		useOverlayEscape({ active: open, onClose: () => setOpen(false) });
		return null;
	}
	try {
		render(<Host />);
		trigger.blur();
		trigger.remove();
		fireEvent.keyDown(document.body, { key: 'Escape', keyCode: 27 });
		await act(async () => {});
		assert.equal(document.activeElement, document.body);
	} finally {
		trigger.remove();
	}
});

test('an overlay opened from a non-HTML element has no focus target to restore', async () => {
	const trigger = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
	document.body.append(trigger);
	trigger.focus();
	function Host() {
		const [open, setOpen] = useState(true);
		useOverlayEscape({ active: open, onClose: () => setOpen(false) });
		return null;
	}
	try {
		render(<Host />);
		trigger.blur();
		fireEvent.keyDown(document.body, { key: 'Escape', keyCode: 27 });
		await act(async () => {});
		assert.equal(document.activeElement, document.body);
	} finally {
		trigger.remove();
	}
});
