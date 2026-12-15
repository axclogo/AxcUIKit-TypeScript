import { useRef, useState } from 'react';
import { Button, Dropdown, Empty, Radio, RadioGroup, Space, Switch, Tag, Tooltip, Typography } from '@douyinfe/semi-ui';
import { notify } from '@axclogo/uikit/feedback';
import { IconBolt, IconClose, IconMore, IconPlus, IconTickCircle } from '@douyinfe/semi-icons';
import { addEdge, applyEdgeChanges, applyNodeChanges } from '@xyflow/react';
import type { RelationGraphSelection } from '../src/index.js';
import { RelationGraph } from '../src/relation.js';
import { GraphWorkbench, type GraphWorkbenchNode, type GraphWorkbenchEdge } from '../src/workbench.js';
import '@xyflow/react/dist/style.css';
import '../src/styles.css';

const nodesAtStart: GraphWorkbenchNode[] = ['起草', '复核', '发布'].map((title, i) => ({
	id: String(i),
	position: { x: i * 260, y: 0 },
	data: {
		view: {
			title,
			icon: i === 2 ? <IconTickCircle aria-hidden style={{ color: 'var(--semi-color-success)' }} /> : undefined,
		},
	},
}));
const edgesAtStart = [{ id: 'review', source: '0', target: '1' }];
const data = [
	{ id: 'guide', name: '设计指南', related_id: 'color', relation_type: '引用' },
	{ id: 'guide', name: '设计指南', related_id: 'type', relation_type: '引用' },
	{ id: 'color', name: '色彩规范', related_id: null, relation_type: null },
	{ id: 'type', name: '排版规范', related_id: null, relation_type: null },
];
// Legend tags use Semi Tag colors that match the node tones.
const legend = [
	['主要', 'blue'],
	['成功', 'green'],
	['警告', 'orange'],
] as const;
export function GraphExample() {
	const [tab, setTab] = useState<'relation' | 'workbench'>('relation');
	const [selected, setSelected] = useState<RelationGraphSelection | null>(null);
	const [nodes, setNodes] = useState(nodesAtStart);
	const nextNodeId = useRef(nodesAtStart.length);
	const [enabled, setEnabled] = useState<Record<string, boolean>>({});
	const current = nodes.find((n) => n.selected);
	const [edges, setEdges] = useState<GraphWorkbenchEdge[]>(edgesAtStart);
	return (
		<div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
			<RadioGroup type="button" value={tab} onChange={(e) => setTab(e.target.value as 'relation' | 'workbench')}>
				<Radio value="relation">关系图</Radio>
				<Radio value="workbench">节点编辑器</Radio>
			</RadioGroup>
			{tab === 'relation' ? (
				<RelationGraph
					title="文档引用关系"
					data={data}
					selected={selected}
					onSelectionChange={setSelected}
					layout={{ type: 'dagre', direction: 'LR' }}
					resolveNodeView={(node) => ({
						tone: node.id === 'color' ? 'success' : node.id === 'type' ? 'warning' : 'primary',
					})}
					toolbar={
						<Space spacing={8}>
							<Typography.Text type="tertiary" size="small">
								图例
							</Typography.Text>
							{legend.map(([name, color]) => (
								<Tag key={color} color={color} type="light">
									{name}
								</Tag>
							))}
						</Space>
					}
				/>
			) : (
				<GraphWorkbench
					title="文档流程"
					nodes={nodes}
					edges={edges}
					layout={{ direction: 'right' }}
					toolbar={
						<Space>
							<Button
								size="small"
								icon={<IconPlus aria-hidden />}
								onClick={() => {
									const id = String(nextNodeId.current++);
									setNodes((list) => [
										...list,
										{
											id,
											position: { x: list.length * 260, y: 0 },
											data: { view: { title: '新节点 ' + id } },
										},
									]);
								}}
							>
								添加节点
							</Button>
							<Button size="small" icon={<IconBolt aria-hidden />} onClick={() => notify.success('校验通过')}>
								运行校验
							</Button>
						</Space>
					}
					inspectorTitle="节点属性"
					inspector={
						current ? (
							<Space vertical align="start">
								<Space>
									<Typography.Text strong>{current.data.view.title}</Typography.Text>
									<Dropdown
										trigger="click"
										render={
											<Dropdown.Menu>
												<Dropdown.Item
													type="danger"
													onClick={() => {
														setNodes((list) => list.filter((n) => n.id !== current.id));
														setEdges((list) => list.filter((e) => e.source !== current.id && e.target !== current.id));
														notify.info('节点已删除');
													}}
												>
													删除节点
												</Dropdown.Item>
											</Dropdown.Menu>
										}
									>
										<Button theme="borderless" size="small" icon={<IconMore aria-hidden />} aria-label="更多操作" />
									</Dropdown>
									<Tooltip content="关闭">
										<Button
											theme="borderless"
											size="small"
											icon={<IconClose aria-hidden />}
											aria-label="关闭"
											onClick={() => setNodes((list) => list.map((n) => ({ ...n, selected: false })))}
										/>
									</Tooltip>
								</Space>
								<Space>
									<Switch
										size="small"
										aria-label="启用"
										checked={enabled[current.id] ?? true}
										onChange={(v) => setEnabled((m) => ({ ...m, [current.id]: v }))}
									/>
									<Typography.Text>启用</Typography.Text>
								</Space>
							</Space>
						) : (
							<Empty description="未选择节点" />
						)
					}
					onNodesChange={(changes) => setNodes((current) => applyNodeChanges(changes, current))}
					onEdgesChange={(changes) => setEdges((current) => applyEdgeChanges(changes, current))}
					onConnect={(connection) => setEdges((current) => addEdge(connection, current))}
				/>
			)}
		</div>
	);
}
