import { useState, type ReactNode } from 'react';
import { Button, Form, Space, Typography } from '@douyinfe/semi-ui';
import { CopyButton, Dialog, FormDialog, notify, type DialogWidth } from '../src/index.js';
import '../src/styles.css';
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
type Open =
	'small' | 'medium' | 'large' | 'async' | 'failing' | 'danger' | 'info' | 'one' | 'two' | 'three' | undefined;
const widths: { key: DialogWidth; label: string }[] = [
	{ key: 'small', label: '小弹窗 480' },
	{ key: 'medium', label: '中弹窗 640' },
	{ key: 'large', label: '大弹窗 800' },
];
const categories = ['设计', '开发', '质量'].map((value) => ({ value, label: value }));
const frame = {
	boxSizing: 'border-box',
	width: '100%',
	padding: 16,
	border: '1px solid var(--semi-color-border)',
	borderRadius: 'var(--semi-border-radius-large)',
	background: 'var(--semi-color-bg-1)',
} as const;
/** Framed demo block with a heading and a one-line description. */
function Block({ title, hint, children }: { title: string; hint: string; children: ReactNode }) {
	return (
		<section style={frame}>
			<Typography.Title heading={6} style={{ margin: 0 }}>
				{title}
			</Typography.Title>
			<Typography.Text type="tertiary" size="small">
				{hint}
			</Typography.Text>
			<div style={{ marginTop: 12 }}>{children}</div>
		</section>
	);
}
/** Every dialog width, confirm outcome, form layout and toast type of the feedback entry. */
export function FeedbackExample() {
	const [open, setOpen] = useState<Open>();
	const close = () => setOpen(undefined);
	const [saved, setSaved] = useState<Record<string, unknown>>();
	const submit = async (values: Record<string, unknown>) => {
		await wait(600);
		setSaved(values);
		notify.success('已保存「' + String(values.title) + '」');
	};
	return (
		<Space vertical align="start" spacing={16} style={{ width: '100%' }}>
			<Block title="弹窗宽度" hint="small 480、medium 640、large 800 三档固定宽度">
				<Space wrap>
					<Dialog visible={open === 'info'} closeOnly title="版本说明" onClose={close}>
						<Typography.Paragraph>0.7.0 起所有组件直接基于 Semi UI，弹窗、提示与交互行为统一。</Typography.Paragraph>
					</Dialog>
					{widths.map(({ key, label }) => (
						<Button key={key} onClick={() => setOpen(key)}>
							{label}
						</Button>
					))}
				</Space>
			</Block>
			<Block title="确认结果" hint="确认按钮的加载、成功关闭与失败保持打开">
				<Space wrap>
					<Button onClick={() => setOpen('async')}>异步确认（成功后关闭）</Button>
					<Button onClick={() => setOpen('failing')}>异步确认（失败保持打开）</Button>
					<Button type="danger" onClick={() => setOpen('danger')}>
						危险确认
					</Button>
					<Button onClick={() => setOpen('info')}>仅关闭（closeOnly）</Button>
				</Space>
			</Block>
			<Block title="表单弹窗" hint="一到三列的表单布局，必填项以红色 * 标记">
				<Space wrap>
					<Button onClick={() => setOpen('one')}>单列</Button>
					<Button onClick={() => setOpen('two')}>每行两列</Button>
					<Button onClick={() => setOpen('three')}>每行三列</Button>
				</Space>
				{saved && (
					<Typography.Paragraph type="tertiary" style={{ marginTop: 8 }} className="feedback-example-saved">
						最近一次提交：{JSON.stringify(saved)}
					</Typography.Paragraph>
				)}
			</Block>
			<Block title="复制按钮" hint="复制成功后图标短暂变化，也可自定义复制行为">
				<Space>
					<Typography.Text code>npm i @axclogo/uikit</Typography.Text>
					<CopyButton text="npm i @axclogo/uikit" />
					<Typography.Text type="tertiary">自定义复制（onCopy）</Typography.Text>
					<CopyButton
						text="token-123"
						label="复制令牌"
						onCopy={async () => {
							await wait(300);
						}}
					/>
				</Space>
			</Block>
			<Block title="提示" hint="四类提示的样式与显示时长">
				<Space wrap>
					<Button type="primary" onClick={() => notify.success('已保存')}>
						成功（2 秒）
					</Button>
					<Button onClick={() => notify.info('已复制链接')}>提示（3 秒）</Button>
					<Button type="warning" onClick={() => notify.warning('已超过每日导出次数的 80%')}>
						警告（4 秒）
					</Button>
					<Button type="danger" onClick={() => notify.error(new Error('网络连接已断开'))}>
						错误（5 秒，可关闭）
					</Button>
					<Button
						onClick={() =>
							notify.success('已删除 3 条记录', {
								action: { text: '撤销', onClick: async () => (await wait(400), notify.info('已撤销')) },
							})
						}
					>
						带操作（撤销）
					</Button>
				</Space>
			</Block>
			{widths.map(({ key, label }) => (
				<Dialog key={key} visible={open === key} title={label} width={key} onClose={close}>
					<Typography.Paragraph>
						弹窗按 small、medium、large 三档固定宽度显示，正文超出时单独滚动。
					</Typography.Paragraph>
				</Dialog>
			))}
			<Dialog
				visible={open === 'async'}
				title="发布文档"
				onClose={close}
				onOk={async () => {
					await wait(800);
					notify.success('已发布');
				}}
			>
				<Typography.Paragraph>确定后按钮进入加载状态，完成后弹窗关闭并提示结果。</Typography.Paragraph>
			</Dialog>
			<Dialog
				visible={open === 'danger'}
				title="删除文档"
				okType="danger"
				okText="删除"
				cancelText="保留"
				onClose={close}
				onOk={() => notify.success('已删除')}
			>
				<Typography.Paragraph>删除后无法恢复。确认按钮使用危险样式，按钮文字可自定义。</Typography.Paragraph>
			</Dialog>
			<Dialog
				visible={open === 'failing'}
				title="同步到远端"
				onClose={close}
				onOk={async () => {
					await wait(800);
					throw new Error('同步失败：远端服务暂不可用');
				}}
			>
				<Typography.Paragraph>失败时弹窗保持打开，错误以提示显示，可以直接重试。</Typography.Paragraph>
			</Dialog>
			<FormDialog
				visible={open === 'one'}
				title="重命名"
				onClose={close}
				onSubmit={submit}
				initValues={{ title: '界面设计指南' }}
			>
				<Form.Input field="title" label="标题" rules={[{ required: true, message: '请输入标题' }]} />
			</FormDialog>
			<FormDialog visible={open === 'two'} title="编辑负责人" onClose={close} onSubmit={submit}>
				<FormDialog.Row>
					<Form.Input field="owner" label="负责人" rules={[{ required: true, message: '请输入负责人' }]} />
					<Form.Input field="reviewer" label="复核人" />
				</FormDialog.Row>
				<Form.Input field="title" label="标题" rules={[{ required: true, message: '请输入标题' }]} />
			</FormDialog>
			<FormDialog
				visible={open === 'three'}
				title="新建文档"
				onClose={close}
				onSubmit={submit}
				initValues={{ category: '设计', score: 60, enabled: true }}
			>
				<FormDialog.Row>
					<Form.Select field="category" label="分类" optionList={categories} />
					<Form.Input field="owner" label="负责人" />
					<Form.InputNumber field="score" label="评分" min={0} max={100} />
				</FormDialog.Row>
				<FormDialog.Row>
					<Form.DatePicker field="due" label="截止日期" />
					<Form.Switch field="enabled" label="启用" />
				</FormDialog.Row>
				<Form.Input field="title" label="标题" rules={[{ required: true, message: '请输入标题' }]} />
				<Form.TextArea field="note" label="备注" autosize={{ minRows: 2 }} />
			</FormDialog>
		</Space>
	);
}
