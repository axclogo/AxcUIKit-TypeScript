import { useRef, useState } from 'react';
import { Button, Checkbox, Input, Select, Space, Typography } from '@douyinfe/semi-ui';
import { Dialog } from '@axclogo/uikit/feedback';
import { ImagePreview } from '@axclogo/uikit/overlay';
import { Drawer, type DrawerAnimation, type DrawerSize } from '../src/index.js';
import '../../feedback/src/styles.css';
import '../src/styles.css';
const sizes: DrawerSize[] = ['small', 'medium', 'large', 'full'];
export function DrawerExample() {
	const [open, setOpen] = useState(false),
		[history, setHistory] = useState(false),
		[canvasOpen, setCanvasOpen] = useState(false),
		[modalOpen, setModalOpen] = useState(false),
		[previewOpen, setPreviewOpen] = useState(false),
		[toolbar, setToolbar] = useState(true),
		[size, setSize] = useState<DrawerSize>('medium'),
		[animation, setAnimation] = useState<DrawerAnimation>('slide'),
		[closeOnEsc, setCloseOnEsc] = useState(true),
		[maskClosable, setMaskClosable] = useState(true),
		[closedCount, setClosedCount] = useState(0);
	const [saved, setSaved] = useState('界面设计指南'),
		[draft, setDraft] = useState(saved);
	const [canvasScroll, setCanvasScroll] = useState(0),
		[canvasNotes, setCanvasNotes] = useState(24);
	const canvasRef = useRef<HTMLDivElement>(null);
	return (
		<Space vertical align="start" spacing={16} style={{ width: '100%' }}>
			<Space spacing={12} wrap>
				<Select
					size="small"
					insetLabel="宽度"
					insetLabelId="drawer-demo-size"
					aria-labelledby="drawer-demo-size"
					value={size}
					optionList={sizes.map((s) => ({ value: s, label: s }))}
					onChange={(value) => setSize(value as DrawerSize)}
				/>
				<Select
					size="small"
					insetLabel="动画"
					insetLabelId="drawer-demo-animation"
					aria-labelledby="drawer-demo-animation"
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
			<Space vertical align="start" spacing={8}>
				<Space spacing={12} wrap>
					<Button
						theme="solid"
						onClick={() => {
							setDraft(saved);
							setOpen(true);
						}}
					>
						打开详情
					</Button>
					<Button
						onClick={() => {
							setCanvasScroll(0);
							setCanvasOpen(true);
						}}
					>
						打开画布
					</Button>
				</Space>
				<Typography.Text type="tertiary" size="small">
					画布抽屉使用 contentLayout="fill"：内容填满剩余高度，滚动由画布自己管理。
				</Typography.Text>
			</Space>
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
					<Space spacing={8}>
						<Button size="small" onClick={() => setHistory(true)}>
							查看历史版本
						</Button>
						<Button size="small" onClick={() => setModalOpen(true)}>
							打开 Modal
						</Button>
					</Space>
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
				<Space spacing={8}>
					<Button size="small" onClick={() => setPreviewOpen(true)}>
						打开 ImagePreview
					</Button>
					<Typography.Text type="tertiary" size="small">
						按一次 Esc 只关闭最上层
					</Typography.Text>
				</Space>
				<Dialog open={modalOpen} title="Modal 叠层" onClose={() => setModalOpen(false)}>
					这是 Drawer 上层的 UIKit Dialog。
				</Dialog>
				<ImagePreview
					open={previewOpen}
					src="data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Wl6ZQAAAABJRU5ErkJggg=="
					onClose={() => setPreviewOpen(false)}
				/>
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
			<Drawer
				open={canvasOpen}
				size="large"
				title="画布编辑器"
				subtitle='contentLayout="fill" · 宿主自管滚动'
				contentLayout="fill"
				closeOnEsc={closeOnEsc}
				maskClosable={maskClosable}
				onClose={() => setCanvasOpen(false)}
				footer={
					<Space>
						<Typography.Text type="tertiary" size="small">
							画布滚动 {canvasScroll}px · 抽屉正文不滚动
						</Typography.Text>
						<Button onClick={() => setCanvasOpen(false)}>关闭</Button>
					</Space>
				}
			>
				<div
					style={{
						height: '100%',
						minHeight: 0,
						display: 'flex',
						flexDirection: 'column',
						gap: 12,
					}}
				>
					<Space wrap style={{ flexShrink: 0 }}>
						<Button size="small" onClick={() => setCanvasNotes((n) => n + 6)}>
							添加便签
						</Button>
						<Button
							size="small"
							onClick={() => {
								if (canvasRef.current) canvasRef.current.scrollTop = 0;
							}}
						>
							回到顶部
						</Button>
						<Typography.Text type="tertiary" size="small">
							在下方有界画布内滚动，工具栏与页脚保持可见
						</Typography.Text>
					</Space>
					<div
						ref={canvasRef}
						onScroll={(event) => setCanvasScroll(Math.round(event.currentTarget.scrollTop))}
						style={{
							flex: 1,
							minHeight: 0,
							overflow: 'auto',
							border: '1px solid var(--semi-color-border)',
							borderRadius: 8,
							background: 'var(--semi-color-fill-0)',
						}}
					>
						<div
							style={{
								display: 'grid',
								gridTemplateColumns: 'repeat(auto-fill, minmax(180px, 1fr))',
								gap: 12,
								minHeight: 1600,
								padding: 16,
								boxSizing: 'border-box',
							}}
						>
							{Array.from({ length: canvasNotes }, (_, i) => (
								<div
									key={i}
									style={{
										padding: 12,
										border: '1px solid var(--semi-color-border)',
										borderRadius: 8,
										background: 'var(--semi-color-bg-1)',
									}}
								>
									<Typography.Title heading={5} style={{ margin: 0 }}>
										便签 {String(i + 1).padStart(2, '0')}
									</Typography.Title>
									<Typography.Text type="tertiary" size="small">
										宿主内容 {i + 1} · 仅在画布内滚动
									</Typography.Text>
								</div>
							))}
						</div>
					</div>
				</div>
			</Drawer>
		</Space>
	);
}
