import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { pickCascade } from './semi.js';
import { PluginTextAssist } from '../src/index.js';
import type { AxcAssistRequest } from '@axclogo/uikit/condition';
afterEach(cleanup);
test('plugin assistance previews editable text and rejects invalid responses without applying', async () => {
	let response: unknown = { explanation: 'Draft', value: 'return 1;' };
	let request!: AxcAssistRequest;
	const applied: string[] = [];
	render(
		<PluginTextAssist
			value="old"
			context={{ inputs: ['min'] }}
			target="JavaScript"
			onApply={(v) => applied.push(v)}
			assist={{
				models: [{ id: 'a', label: 'A' }],
				async generate(r) {
					request = r;
					return response;
				},
			}}
		/>,
	);
	fireEvent.click(screen.getByRole('button', { name: '帮我写' }));
	await pickCascade('辅助生成模型', 'A');
	fireEvent.change(within(screen.getByRole('group', { name: 'AI 辅助需求' })).getByRole('textbox'), {
		target: { value: 'return a score' },
	});
	await act(async () => fireEvent.click(screen.getByRole('button', { name: '生成候选' })));
	assert.equal(JSON.parse(request.prompt).target, 'JavaScript');
	assert.deepEqual(applied, []);
	fireEvent.change(screen.getByRole('textbox', { name: 'JavaScript' }), { target: { value: 'return 2;' } });
	fireEvent.click(screen.getByRole('button', { name: '应用候选' }));
	assert.deepEqual(applied, ['return 2;']);
	response = { value: 22 };
	await act(async () => fireEvent.click(screen.getByRole('button', { name: '生成候选' })));
	assert.ok(screen.getByText(/生成失败：Expected/));
	assert.deepEqual(applied, ['return 2;']);
});
