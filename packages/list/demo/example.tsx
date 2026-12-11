import { useState } from 'react';
import { Button, Space, Typography } from '@douyinfe/semi-ui';
import { SortableList, VirtualList } from '../src/index.js';
import '../src/styles.css';
type Line = { id: number; text: string; detail?: string };
// Every fourth row carries a detail line so the list measures rows of different heights.
const make = (id: number): Line => ({
	id,
	text: '第 ' + (id + 1) + ' 条日志',
	detail: id % 4 === 0 ? '附带说明：这一行高度不同，用来演示按实际高度测量。' : undefined,
});
const initial = Array.from({ length: 5000 }, (_, id) => make(id));
const fields = ['标题', '负责人', '状态', '更新时间'];
const frame = {
	boxSizing: 'border-box',
	width: '100%',
	overflow: 'hidden',
	border: '1px solid var(--semi-color-border)',
	borderRadius: 'var(--semi-border-radius-large)',
	background: 'var(--semi-color-bg-1)',
} as const;
const bar = {
	display: 'flex',
	flexWrap: 'wrap',
	alignItems: 'center',
	justifyContent: 'space-between',
	gap: 8,
	padding: '12px 16px',
	borderBottom: '1px solid var(--semi-color-border)',
} as const;
/** A 5,000-item follow list with append, and a sortable list. */
export function ListExample() {
	const [items, setItems] = useState(initial);
	const [atBottom, setAtBottom] = useState(true);
	const [order, setOrder] = useState(fields);
	return (
		<Space vertical align="start" spacing={16} style={{ width: '100%' }}>
			<section style={frame}>
				<div style={bar}>
					<Typography.Title heading={6} style={{ margin: 0 }}>
						虚拟列表（5,000 项，跟随底部）
					</Typography.Title>
					<Space spacing={12} wrap>
						<Typography.Text type="tertiary" size="small">
							共 {items.length} 项，{atBottom ? '正在跟随底部' : '已离开底部'}
						</Typography.Text>
						<Button size="small" onClick={() => setItems((current) => [...current, make(current.length)])}>
							追加一项
						</Button>
					</Space>
				</div>
				<VirtualList
					items={items}
					height={320}
					follow
					estimateSize={36}
					onAtBottomChange={setAtBottom}
					role="log"
					aria-live="polite"
					aria-label="示例日志"
					renderItem={(item) => (
						<div style={{ padding: '8px 16px', borderBottom: '1px solid var(--semi-color-border)' }}>
							<Typography.Text>{item.text}</Typography.Text>
							{item.detail && (
								<Typography.Paragraph type="tertiary" size="small" style={{ marginTop: 2 }}>
									{item.detail}
								</Typography.Paragraph>
							)}
						</div>
					)}
				/>
			</section>
			<section style={{ ...frame, maxWidth: 420 }}>
				<div style={bar}>
					<Typography.Title heading={6} style={{ margin: 0 }}>
						可排序列表
					</Typography.Title>
					<Typography.Text type="tertiary" size="small">
						拖动或按 ↑ ↓
					</Typography.Text>
				</div>
				<div style={{ padding: '4px 16px' }}>
					<SortableList
						items={order}
						getKey={(name) => name}
						label="字段顺序"
						handleLabel={(name) => '移动 ' + name}
						renderItem={(name) => name}
						onReorder={(keys) => setOrder(keys.map(String))}
					/>
				</div>
			</section>
		</Space>
	);
}
