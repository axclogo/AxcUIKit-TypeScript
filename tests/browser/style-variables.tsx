// Real components under host wrappers that set public --axc-* variables (scripts/style-contract.mjs) on an ancestor,
// for scripts/check-style-browser.mjs. Semi's stylesheet is linked by the page, before or after these package styles.
import { createRoot } from 'react-dom/client';
import type { CSSProperties, ReactNode } from 'react';
import { DataCrudTable } from '../../packages/table/src/index.js';
import { ConditionEditor, emptyCondition } from '../../packages/condition/src/index.js';
import { ChatThread, type ChatPart } from '../../packages/chat/src/index.js';
import { SortableList } from '../../packages/list/src/index.js';
import { CodeBlock } from '../../packages/code-editor/src/index.js';
import { LogViewer } from '../../packages/log-viewer/src/index.js';
import { DiffViewer } from '../../packages/diff/src/index.js';
import { JsonTreeEditor } from '../../packages/json-editor/src/index.js';
import { ConditionReportView } from '../../packages/report/src/index.js';
import { catalog as reportCatalog, expected as reportExpected } from '../../packages/report/demo/data.js';
import '../../packages/table/src/styles.css';
import '../../packages/condition/src/styles.css';
import '../../packages/chat/src/styles.css';
import '../../packages/list/src/styles.css';
import '../../packages/feedback/src/styles.css';
import '../../packages/code-editor/src/styles.css';
import '../../packages/log-viewer/src/styles.css';
import '../../packages/diff/src/styles.css';
import '../../packages/json-editor/src/styles.css';
import '../../packages/graph/src/styles.css';
import '../../packages/report/src/styles.css';
/** A host container that is not part of any component and only sets variables. */
function Host({ id, vars, children }: { id: string; vars: Record<string, string>; children: ReactNode }) {
	return (
		<section id={id} style={{ ...vars, width: 720 } as CSSProperties}>
			{children}
		</section>
	);
}
const noop = () => {};
const tool = (id: string, status: 'running' | 'failed'): ChatPart => ({
	id,
	type: 'tool',
	toolCallId: 'call-' + id,
	toolName: 'tool_' + id,
	title: '检查' + id,
	status,
});
createRoot(document.getElementById('root')!).render(
	<>
		<Host id="table" vars={{ '--axc-table-header-compact-height': '60px', '--axc-table-radius': '3px' }}>
			<DataCrudTable
				className="host-table"
				rowKey="id"
				rows={[{ id: 1, name: '甲' }]}
				columns={[{ key: 'name', title: '名称' }]}
				keyword=""
				onKeywordChange={noop}
				searchPlaceholder="搜索名称"
				onSearch={noop}
				filters={[{ type: 'select', key: 'kind', label: '类型', options: [{ value: 'a', label: '甲类' }] }]}
				filterValues={{}}
				onFilterValuesChange={noop}
				toolbarStart={<span>工具栏</span>}
				actions={[{ key: 'drop', label: '删除', icon: <span>×</span>, iconOnly: true, onClick: noop }]}
			/>
		</Host>
		<Host id="condition" vars={{ '--axc-condition-radius': '3px' }}>
			<ConditionEditor fields={[{ name: 'a', label: '甲' }]} value={emptyCondition()} onChange={noop} />
		</Host>
		<Host id="report" vars={{ '--axc-report-radius': '3px', '--axc-report-background': 'rgb(11, 12, 13)' }}>
			<ConditionReportView report={reportExpected} catalog={reportCatalog} />
		</Host>
		<Host id="chat" vars={{ '--axc-chat-radius': '3px', '--axc-chat-composer-background': 'rgb(1, 2, 3)' }}>
			<ChatThread
				threadId="t"
				actors={[{ id: 'a', name: '助手' }]}
				messages={[
					{
						id: 'm',
						role: 'assistant',
						actorId: 'a',
						createdAt: '2025-01-01T00:00:00Z',
						status: 'streaming',
						parts: [
							{ id: 'text', type: 'text', text: '说明 <b>原文</b>\n\n```ts\nconst a = 1;\n```' },
							tool('认证', 'failed'),
							tool('计费', 'running'),
							tool('配额', 'running'),
						],
					},
				]}
				height={200}
				composer={{ running: false, sendModes: ['send'], onSend: async () => undefined }}
			/>
		</Host>
		<Host id="list" vars={{}}>
			<SortableList
				items={['标题', '状态']}
				getKey={(name) => name}
				label="字段顺序"
				handleLabel={(name) => '移动 ' + name}
				renderItem={(name) => name}
				onReorder={noop}
			/>
		</Host>
		<Host id="code" vars={{ '--axc-code-block-radius': '3px', '--axc-code-block-background': 'rgb(10, 11, 12)' }}>
			<CodeBlock code="const a = 1;" />
		</Host>
		<Host id="log" vars={{ '--axc-log-viewer-radius': '3px', '--axc-log-viewer-background': 'rgb(4, 5, 6)' }}>
			<LogViewer text="line" height={80} />
		</Host>
		<Host id="diff" vars={{ '--axc-diff-radius': '3px' }}>
			<DiffViewer before="a" after="b" />
		</Host>
		<Host id="json" vars={{ '--axc-json-radius': '3px', '--axc-json-header-background': 'rgb(7, 8, 9)' }}>
			<JsonTreeEditor value={{ a: 1 }} onChange={noop} />
		</Host>
		<Host
			id="graph"
			vars={{
				'--axc-graph-node-width': '240px',
				'--axc-graph-node-radius': '3px',
			}}
		>
			<div className="axc-graph">
				<div className="axc-graph-node" id="graph-normal" />
			</div>
		</Host>
	</>,
);
