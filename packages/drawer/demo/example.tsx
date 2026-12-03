import { useState } from 'react';
import { Button, Checkbox, Input, Select, Space, Typography } from '@douyinfe/semi-ui';
import { Drawer, type DrawerAnimation, type DrawerSize } from '../src/index.js';
import '../src/styles.css';
const sizes: DrawerSize[] = ['small', 'medium', 'large', 'full'];
export function DrawerExample() {
	const [open, setOpen] = useState(false),
		[history, setHistory] = useState(false),
		[toolbar, setToolbar] = useState(true),
		[size, setSize] = useState<DrawerSize>('medium'),
		[animation, setAnimation] = useState<DrawerAnimation>('slide'),
		[closeOnEsc, setCloseOnEsc] = useState(true),
		[maskClosable, setMaskClosable] = useState(true),
		[closedCount, setClosedCount] = useState(0);
	const [saved, setSaved] = useState('界面设计指南'),
		[draft, setDraft] = useState(saved);
	return (
		<Space vertical align="start" spacing={16} style={{ width: '100%' }}>
			<Space spacing={12} wrap>
				<Select
					size="small"
					prefix="宽度"
					value={size}
					optionList={sizes.map((s) => ({ value: s, label: s }))}
					onChange={(value) => setSize(value as DrawerSize)}
				/>
				<Select
					size="small"
					prefix="动画"
					value={animation}
					optionList={[
						{ value: 'slide', label: '抽拉' },
						{ value: 'fade', label: '淡入淡出' },
					]}
					onChange={(value) => setAnimation(value as DrawerAnimation)}
				/>
				<Checkbox checked={closeOnEsc} onChange={(e) => setCloseOnEsc(!!e.target.checked)}>
					Esc 关闭
				</Checkbox>
				<Checkbox checked={maskClosable} onChange={(e) => setMaskClosable(!!e.target.checked)}>
					点击遮罩关闭
				</Checkbox>
				<Checkbox checked={toolbar} onChange={(e) => setToolbar(!!e.target.checked)}>
					底部工具栏
				</Checkbox>
			</Space>
			<div>
				<Typography.Title heading={4} style={{ margin: 0 }}>
					{saved}
				</Typography.Title>
				<Typography.Text type="tertiary" size="small">
					关闭动画结束后通知宿主：已通知 {closedCount} 次
				</Typography.Text>
			</div>
			<Button
				theme="solid"
				onClick={() => {
					setDraft(saved);
					setOpen(true);
				}}
			>
				打开详情
			</Button>
			<Drawer
				open={open}
				size={size}
				animation={animation}
				title={saved}
				subtitle="编号 D-102 · 最后更新 2026-11-26"
				closeOnEsc={closeOnEsc}
				maskClosable={maskClosable}
				onClose={() => setOpen(false)}
				afterClose={() => setClosedCount((n) => n + 1)}
				headerActions={
					<Button size="small" onClick={() => setHistory(true)}>
						查看历史版本
					</Button>
				}
				footer={
					toolbar ? (
						<Space>
							<Button onClick={() => setOpen(false)}>取消</Button>
							<Button
								theme="solid"
								onClick={() => {
									setSaved(draft);
									setOpen(false);
								}}
							>
								保存
							</Button>
						</Space>
					) : undefined
				}
			>
				<Input prefix="文档标题" value={draft} onChange={setDraft} />
				<Typography.Title heading={5}>修订记录</Typography.Title>
				<ol>
					{Array.from({ length: 36 }, (_, i) => (
						<li key={i}>
							第 {36 - i} 版 · {['更新排版示例', '修订对比度说明', '补充键盘操作'][i % 3]}
						</li>
					))}
				</ol>
				<Drawer open={history} size="small" title="历史版本" onClose={() => setHistory(false)}>
					<p>上一版：{saved}</p>
				</Drawer>
			</Drawer>
		</Space>
	);
}
