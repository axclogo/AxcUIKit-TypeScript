import { useState } from 'react';
import { Button, Space, Typography } from '@douyinfe/semi-ui';
import { SortableList, VirtualList } from '../src/index.js';
import '../src/styles.css';
type Line = { id: number; text: string; lines: number };
const make = (id: number): Line => ({ id, text: '第 ' + (id + 1) + ' 行', lines: 1 + (id % 4 === 0 ? 2 : 0) });
const initial = Array.from({ length: 5000 }, (_, id) => make(id));
const fields = ['标题', '负责人', '状态', '更新时间'];
/** A 5,000-item follow list with append, and a sortable list. */
export function ListExample() {
	const [items, setItems] = useState(initial);
	const [atBottom, setAtBottom] = useState(true);
	const [order, setOrder] = useState(fields);
	return (
		<Space vertical align="start" spacing={24} style={{ width: '100%' }}>
			<section style={{ width: '100%' }}>
				<Typography.Title heading={6}>虚拟列表（5,000 项，跟随底部）</Typography.Title>
				<Space style={{ marginBottom: 8 }}>
					<Button onClick={() => setItems((current) => [...current, make(current.length)])}>追加一项</Button>
					<Typography.Text type="tertiary">
						共 {items.length} 项，{atBottom ? '正在跟随底部' : '已离开底部'}
					</Typography.Text>
				</Space>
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
						<div style={{ padding: '6px 12px' }}>
							{Array.from({ length: item.lines }, (_, i) => (
								<div key={i}>{item.text}</div>
							))}
						</div>
					)}
				/>
			</section>
			<section style={{ width: 360 }}>
				<Typography.Title heading={6}>可排序列表（拖动或按 ↑ ↓）</Typography.Title>
				<SortableList
					items={order}
					getKey={(name) => name}
					label="字段顺序"
					handleLabel={(name) => '移动 ' + name}
					renderItem={(name) => name}
					onReorder={(keys) => setOrder(keys.map(String))}
				/>
			</section>
		</Space>
	);
}
