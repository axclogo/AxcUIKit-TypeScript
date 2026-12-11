import { afterEach, test } from 'node:test';
import { cleanup } from '@testing-library/react';
import { checkHintFocus } from '../../../tests/setup/tooltip-focus.js';
import { Hint } from '../src/internal/Hint.js';
afterEach(cleanup);
test('hint wrappers skip tab order and keep errors visible across focus and hover changes', () =>
	checkHintFocus((invalid, children) => (
		<Hint label="字段组" issues={invalid ? [{ code: 'required', path: [] }] : []}>
			{() => children}
		</Hint>
	)));
