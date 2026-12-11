import assert from 'node:assert/strict';
import test from 'node:test';
import { renderToString } from 'react-dom/server';
import { ConditionAssist, ConditionSimulator, emptyCondition } from '../src/index.js';

test('all components render on the server', () => {
	const fields = [{ name: 't', label: '标题' }];
	const assist = { models: [], generate: async () => null };
	const html = renderToString(
		<>
			<ConditionAssist fields={fields} value={emptyCondition()} onChange={() => {}} assist={assist} />
			<ConditionSimulator
				fields={fields}
				value={emptyCondition()}
				samples={[]}
				selectedSampleId={null}
				simulate={() => ({
					matched: true,
					trace: {
						kind: 'group',
						path: [],
						combinator: 'and',
						negated: false,
						rawMatched: true,
						matched: true,
						children: [],
					},
					decisiveRules: [],
				})}
			/>
		</>,
	);
	assert.match(html, /axc-condition-assist/);
	assert.match(html, /axc-condition-simulator/);
});
