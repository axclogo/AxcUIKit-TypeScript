import assert from 'node:assert/strict';
import { test } from 'node:test';
import { UIKitError, type Issue } from '../src/index.js';

test('shared issues preserve code, path and params', () => {
	const issues: Issue[] = [{ code: 'required', path: ['rules', 0, 'value'], params: { field: 'title' } }];
	const error = new UIKitError('$.rules[0].value: required', issues);
	assert.equal(error.name, 'UIKitError');
	assert.equal(error.issues, issues);
	assert.deepEqual(error.issues[0]?.path, ['rules', 0, 'value']);
});
