import { useRef, useState } from 'react';
import { Button, Checkbox, RadioGroup, Radio, TextArea, Typography } from '@douyinfe/semi-ui';
import {
	AxcCondition,
	AxcConditionAssist,
	type AxcAssistRequest,
	type AxcAssistTransport,
	type AxcConditionValue,
	type ConditionField,
} from '../src/index.js';
import { PluginExample } from '../../decision-plugins/demo/example.js';
import '../src/styles.css';
import './style.css';
const fields: ConditionField[] = [
	{ name: 'title', label: '标题', dataType: 'string' },
	{ name: 'content', label: '内容', dataType: 'string' },
	{ name: 'detail', label: '详情', dataType: 'string' },
	{ name: 'count', label: '数量', dataType: 'number' },
	{ name: 'enabled', label: '启用', dataType: 'boolean' },
	{ name: 'published', label: '发布时间', dataType: 'datetime' },
];
// A mix of types, a nested group and one unfinished rule, so the demo shows validation marks too.
const initial: AxcConditionValue = {
	combinator: 'and',
	not: false,
	rules: [
		{ field: 'title', operator: 'contains', value: '示例' },
		{ field: 'count', operator: 'between', value: [1, 10] },
		{
			combinator: 'or',
			not: true,
			rules: [
				{ field: 'enabled', operator: '=', value: true },
				{ field: 'published', operator: '>', value: '2026-01-01T00:00:00Z' },
			],
		},
		{ field: 'content', operator: 'contains', value: '' },
	],
};
const models = [
	{ id: 'host-model-a', provider: '演示', label: '手动往返' },
	{ id: 'host-model-b', provider: '演示', label: '手动往返（长上下文）' },
	{ id: 'host-model-c', provider: '另一供应商', label: '手动往返' },
];
/** One Condition page: a fixed condition, or a plugin decision built from the same condition editor. */
export function ConditionExample() {
	const [mode, setMode] = useState<'condition' | 'plugin'>('condition');
	return (
		<section className="condition-demo">
			<RadioGroup
				className="condition-demo-mode"
				type="button"
				value={mode}
				onChange={(event) => setMode(event.target.value as typeof mode)}
			>
				<Radio value="condition">固定条件</Radio>
				<Radio value="plugin">插件判断</Radio>
			</RadioGroup>
			{mode === 'condition' ? <FixedCondition /> : <PluginExample />}
		</section>
	);
}
function FixedCondition() {
	const [assisted, setAssisted] = useState(true);
	const [condition, setCondition] = useState(initial);
	const [request, setRequest] = useState<AxcAssistRequest | null>(null);
	const [response, setResponse] = useState('');
	const [error, setError] = useState('');
	const waiting = useRef<((value: unknown) => void) | null>(null);
	// The demo only exchanges the protocol: the user pastes a response; nothing pretends a real model answered.
	const assist: AxcAssistTransport = {
		models,
		generate: (next, signal) =>
			new Promise((resolve, reject) => {
				setRequest(next);
				setResponse('');
				setError('');
				waiting.current = resolve;
				signal.addEventListener(
					'abort',
					() => {
						waiting.current = null;
						setRequest(null);
						reject(new Error('已取消'));
					},
					{ once: true },
				);
			}),
	};
	const sample = () =>
		JSON.stringify(
			{
				explanation: '手写的协议示例，不是真实模型输出。',
				value: {
					combinator: 'or',
					not: false,
					rules: [
						{ field: 'title', operator: 'contains', value: '甲' },
						{ field: 'title', operator: 'contains', value: '乙' },
					],
				},
			},
			null,
			2,
		);
	return (
		<>
			<Checkbox checked={assisted} onChange={(event) => setAssisted(Boolean(event.target.checked))}>
				AI 辅助生成
			</Checkbox>
			{assisted ? (
				<AxcConditionAssist fields={fields} value={condition} onChange={setCondition} assist={assist} />
			) : (
				<AxcCondition fields={fields} value={condition} onChange={setCondition} />
			)}
			{request && (
				<section className="protocol">
					<Typography.Title heading={5}>宿主协议往返（不会调用任何模型）</Typography.Title>
					<Typography.Paragraph>把请求发给你的模型，再粘贴解析后的 JSON，或直接填入示例。</Typography.Paragraph>
					<details open>
						<summary>请求</summary>
						<pre>{JSON.stringify(request, null, 2)}</pre>
					</details>
					<TextArea rows={10} placeholder="模型响应 JSON" value={response} onChange={setResponse} />
					<div className="actions">
						<Button size="small" onClick={() => setResponse(sample())}>
							填入示例
						</Button>
						<Button
							size="small"
							theme="solid"
							onClick={() => {
								try {
									const value: unknown = JSON.parse(response);
									waiting.current?.(value);
									waiting.current = null;
									setRequest(null);
								} catch (reason) {
									setError(String(reason));
								}
							}}
						>
							提交响应
						</Button>
					</div>
					{error && <Typography.Text type="danger">{error}</Typography.Text>}
				</section>
			)}
			<details className="protocol">
				<summary>当前条件（仅保存在内存）</summary>
				<pre>{JSON.stringify(condition, null, 2)}</pre>
			</details>
		</>
	);
}
