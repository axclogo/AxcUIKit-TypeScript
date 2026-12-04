import { afterEach, test } from 'node:test';
import { cleanup } from '@testing-library/react';
import { checkHintFocus } from '../../../tests/setup/tooltip-focus.js';
import { Hint } from '../src/internal/Hint.js';
afterEach(cleanup);
test('hint wrappers skip tab order and keep errors visible across focus and hover changes', () =>
	checkHintFocus((invalid, children) => <Hint message={invalid ? '必填' : undefined}>{children}</Hint>));
