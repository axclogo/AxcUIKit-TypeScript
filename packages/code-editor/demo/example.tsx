import { useState } from 'react';
import { Checkbox, Radio, RadioGroup, Space, Typography } from '@douyinfe/semi-ui';
import { json } from '@codemirror/lang-json';
import { sql, PostgreSQL } from '@codemirror/lang-sql';
import { markdown } from '@codemirror/lang-markdown';
import { CodeEditor } from '../src/index.js';
import '../src/styles.css';
const languages = {
	SQL: sql({ dialect: PostgreSQL, schema: { documents: ['id', 'title', 'status'], revisions: ['id', 'document_id'] } }),
	JSON: json(),
	Markdown: markdown(),
	Text: undefined,
};
type Language = keyof typeof languages;
export function CodeExample() {
	const [active, setActive] = useState<Language>('SQL'),
		[locked, setLocked] = useState(false),
		[result, setResult] = useState('');
	const [texts, setTexts] = useState({
		SQL: 'SELECT title, status\nFROM documents\nORDER BY title;',
		JSON: '{\n  "title": "阅读清单"\n}',
		Markdown: '# 阅读清单\n\n- 设计指南',
		Text: '记录草稿',
	});
	return (
		<div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
			<Space spacing={12}>
				<RadioGroup
					type="button"
					value={active}
					onChange={(e) => {
						setActive(e.target.value as Language);
						setResult('');
					}}
				>
					{(Object.keys(languages) as Language[]).map((key) => (
						<Radio key={key} value={key}>
							{key}
						</Radio>
					))}
				</RadioGroup>
				<Checkbox checked={locked} onChange={(e) => setLocked(!!e.target.checked)}>
					只读
				</Checkbox>
			</Space>
			<CodeEditor
				key={active}
				label={active + ' 源码'}
				language={languages[active]}
				value={texts[active]}
				onChange={(value) => setTexts((prior) => ({ ...prior, [active]: value }))}
				wrap
				readOnly={locked}
				onRun={active === 'SQL' ? () => setResult('已收到运行请求（本地示例）') : undefined}
				onSave={() => setResult('已收到保存请求（本地示例）')}
			/>
			<Space spacing={12} style={{ justifyContent: 'space-between', width: '100%' }}>
				<Typography.Text type="tertiary" size="small">
					⌘ / Ctrl + S 触发保存回调。SQL 支持 ⌘ / Ctrl + Enter 触发运行回调。
				</Typography.Text>
				<Typography.Text size="small">{result}</Typography.Text>
			</Space>
		</div>
	);
}
