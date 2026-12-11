import assert from 'node:assert/strict';
import { test, afterEach } from 'node:test';
import { cleanup, fireEvent, render } from '@testing-library/react';
import {
	GraphWorkspaceInspector,
	GraphWorkspaceInspectorSection,
	GraphWorkspacePanelSection,
	GraphWorkspaceSidePanel,
	GraphWorkspaceToolbar,
} from '../src/index.js';

afterEach(cleanup);

test('workspace parts put host className, style and native attributes on their public root', () => {
	let clicked = '';
	const v = render(
		<>
			<GraphWorkspaceToolbar
				title="Tool"
				className="host"
				style={{ width: 101 }}
				data-testid="toolbar"
				onClick={() => (clicked = 'toolbar')}
			>
				<span>actions</span>
			</GraphWorkspaceToolbar>
			<GraphWorkspaceInspector className="host" style={{ width: 102 }} data-testid="inspector">
				inspector body
			</GraphWorkspaceInspector>
			<GraphWorkspaceInspectorSection title="Sec" className="host" style={{ width: 103 }} data-testid="section">
				section body
			</GraphWorkspaceInspectorSection>
			<GraphWorkspacePanelSection title="Panel" className="host" style={{ width: 104 }} data-testid="panel" grow>
				panel body
			</GraphWorkspacePanelSection>
			<GraphWorkspaceSidePanel title="Side" className="host" style={{ width: 105 }} data-testid="side">
				side body
			</GraphWorkspaceSidePanel>
		</>,
	);
	const roots = [...v.container.children];
	const expected = [
		['toolbar', 'axc-graph-toolbar', 'HEADER'],
		['inspector', 'axc-graph-inspector', 'DIV'],
		['section', 'axc-graph-section', 'SECTION'],
		['panel', 'axc-graph-panel', 'SECTION'],
		['side', 'axc-graph-side', 'DIV'],
	] as const;
	expected.forEach(([id, packageClass, tag], index) => {
		const root = v.getByTestId(id);
		assert.equal(root, roots[index], id + ' attributes reach the outermost element');
		assert.equal(root.tagName, tag);
		const classes = [...root.classList];
		assert.ok(classes.indexOf(packageClass) >= 0 && classes.indexOf(packageClass) < classes.indexOf('host'), id);
		assert.equal(root.style.width, 101 + index + 'px');
	});
	assert.ok(v.getByText('inspector body') && v.getByText('section body') && v.getByText('side body'));
	assert.equal(v.getByTestId('panel').dataset.grow, 'true');
	fireEvent.click(v.getByText('actions'));
	assert.equal(clicked, 'toolbar');
});

test('workspace parts without a host class keep only their package class', () => {
	const v = render(
		<>
			<GraphWorkspaceToolbar title="Tool" />
			<GraphWorkspaceInspector />
			<GraphWorkspaceInspectorSection />
			<GraphWorkspacePanelSection title="Panel" />
		</>,
	);
	assert.deepEqual(
		[...v.container.children].map((element) => element.className),
		['axc-graph-toolbar', 'axc-graph-inspector', 'axc-graph-section', 'axc-graph-panel'],
	);
});
