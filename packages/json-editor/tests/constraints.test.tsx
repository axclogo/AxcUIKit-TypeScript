import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import {
	JsonObjectEditor,
	ParamObjectEditor,
	jsonSchemaToField,
	type JsonContent,
	type JsonField,
	type JsonValue,
} from '../src';
import { button, change, input, mode } from './helpers';

afterEach(cleanup);

test('schema numeric constraints render beside fields and report out-of-range drafts', async () => {
	const changes: JsonValue[] = [];
	const rootField = jsonSchemaToField({
		type: 'object',
		properties: { importance: { type: 'number', minimum: 0, maximum: 1 } },
	});
	render(
		<ParamObjectEditor value={{ importance: 0.5 }} rootField={rootField} onChange={(value) => changes.push(value)} />,
	);
	const constraint = screen.getByText('≥ 0、≤ 1');
	const control = input('importance');
	assert.equal(
		document.getElementById(control.getAttribute('aria-describedby') ?? '')?.textContent,
		constraint.textContent,
	);
	assert.equal(control.getAttribute('aria-invalid'), null);

	change(control, '-0.1');
	assert.equal(control.getAttribute('aria-invalid'), 'true');
	assert.ok(control.closest('.semi-input-wrapper-error'));
	assert.deepEqual(changes.at(-1), { importance: -0.1 });
	fireEvent.mouseEnter(control.closest('.axc-json-hint')!);
	assert.ok(await screen.findAllByText('不能小于 0'));

	change(control, '0');
	assert.equal(control.getAttribute('aria-invalid'), null);
	assert.deepEqual(changes.at(-1), { importance: 0 });
	change(control, '1.1');
	assert.equal(control.getAttribute('aria-invalid'), 'true');
	assert.ok(await screen.findAllByText('不能大于 1'));
	assert.deepEqual(changes.at(-1), { importance: 1.1 });
	change(control, '1');
	assert.equal(control.getAttribute('aria-invalid'), null);
	assert.deepEqual(changes.at(-1), { importance: 1 });
});

test('array length constraints report invalid drafts while preserving complete JSON edits', async () => {
	const changes: JsonValue[] = [];
	const fields: JsonField[] = [{ name: 'ranges', type: 'array', minItems: 2, maxItems: 2, items: { type: 'string' } }];
	render(<ParamObjectEditor value={{ ranges: [] }} fields={fields} onChange={(value) => changes.push(value)} />);
	const line = () => button('收起 · ranges').closest<HTMLElement>('.axc-json-line')!;
	const constraint = () => within(line()).getByText('≥ 2 项、≤ 2 项');
	assert.equal(constraint().getAttribute('aria-invalid'), 'true');
	assert.equal(line().hasAttribute('data-invalid'), true);
	fireEvent.mouseEnter(constraint().closest('.axc-json-hint')!);
	assert.ok(await screen.findAllByText('至少需要 2 项'));

	fireEvent.click(button('添加 · ranges'));
	assert.deepEqual(changes.at(-1), { ranges: [''] });
	assert.equal(line().hasAttribute('data-invalid'), true);
	fireEvent.click(button('添加 · ranges'));
	assert.deepEqual(changes.at(-1), { ranges: ['', ''] });
	assert.equal(line().hasAttribute('data-invalid'), false);
	assert.equal(constraint().getAttribute('aria-invalid'), null);
	fireEvent.click(button('添加 · ranges'));
	assert.deepEqual(changes.at(-1), { ranges: ['', '', ''] });
	assert.equal(line().hasAttribute('data-invalid'), true);
	fireEvent.mouseEnter(constraint().closest('.axc-json-hint')!);
	assert.ok(await screen.findAllByText('最多需要 2 项'));
	fireEvent.click(button('删除 · 3'));
	assert.deepEqual(changes.at(-1), { ranges: ['', ''] });
	assert.equal(line().hasAttribute('data-invalid'), false);
});

test('nested array item constraints use the item field and clear after correction', async () => {
	const changes: JsonValue[] = [];
	const rootField = jsonSchemaToField({
		type: 'object',
		properties: {
			ranges: {
				type: 'array',
				items: { type: 'array', minItems: 2, maxItems: 2, items: { type: 'number' } },
			},
		},
	});
	render(
		<ParamObjectEditor value={{ ranges: [[1]] }} rootField={rootField} onChange={(value) => changes.push(value)} />,
	);
	const line = () => screen.getByText('≥ 2 项、≤ 2 项').closest<HTMLElement>('.axc-json-line')!;
	assert.ok(within(line()).getByText('≥ 2 项、≤ 2 项'));
	assert.equal(line().hasAttribute('data-invalid'), true);
	fireEvent.mouseEnter(within(line()).getByText('≥ 2 项、≤ 2 项').closest('.axc-json-hint')!);
	assert.ok(await screen.findAllByText('至少需要 2 项'));
	fireEvent.click(button('添加 · 1'));
	assert.deepEqual(changes.at(-1), { ranges: [[1, 0]] });
	assert.equal(line().hasAttribute('data-invalid'), false);
});

test('absent arrays show constraints without being invalid until explicitly added', () => {
	render(
		<ParamObjectEditor
			value={{}}
			onChange={() => {}}
			fields={[{ name: 'ranges', type: 'array', minItems: 1, maxItems: 2, items: { type: 'string' } }]}
		/>,
	);
	const line = () => screen.getByText('ranges').closest<HTMLElement>('.axc-json-line')!;
	assert.ok(within(line()).getByText('≥ 1 项、≤ 2 项'));
	assert.equal(line().hasAttribute('data-invalid'), false);
	fireEvent.click(button('添加 · ranges'));
	assert.equal(line().hasAttribute('data-invalid'), true);
});

test('root constraints report invalid values without blocking source mode for valid JSON', () => {
	const changes: JsonContent[] = [];
	render(
		<JsonObjectEditor
			content={{ kind: 'value', value: 0 }}
			rootField={{ type: 'number', minimum: 1 }}
			onChange={(content) => changes.push(content)}
		/>,
	);
	assert.ok(screen.getByText('≥ 1'));
	assert.equal(input('值').getAttribute('aria-invalid'), 'true');
	assert.equal(mode('JSON').disabled, false);
	assert.deepEqual(changes, []);
});

test('collapsed advanced sections count constraint violations and clear after correction', () => {
	render(
		<ParamObjectEditor
			value={{ score: 0 }}
			onChange={() => {}}
			fields={[{ name: 'score', type: 'number', minimum: 1, advanced: true }]}
		/>,
	);
	const title = () => screen.getByText('高级配置（1）');
	assert.equal(title().closest('[data-invalid]') !== null, true);
	fireEvent.click(button('展开 · 高级配置'));
	change(input('score'), '2');
	fireEvent.click(button('收起 · 高级配置'));
	assert.equal(title().closest('[data-invalid]'), null);
});
