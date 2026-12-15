import { useState } from 'react';
import { Button, Checkbox, RadioGroup, Radio, Space, Typography, Upload } from '@douyinfe/semi-ui';
import { IconUpload } from '@douyinfe/semi-icons';
import { JsonEditor, type FileInputProps, type JsonContent, type JsonField, type JsonValue } from '../src/index.js';
import '../src/styles.css';
const fields: JsonField[] = [
	{ name: 'title', label: '标题', dataType: 'string', required: true, description: '列表和搜索结果中显示的名称' },
	{
		name: 'status',
		label: '状态',
		options: [
			{ value: 'draft', label: '草稿' },
			{ value: 'published', label: '已发布' },
			{ value: 'archived', label: '已归档' },
		],
	},
	{
		name: 'channels',
		label: '发布渠道',
		multiple: true,
		options: [
			{ value: 'web', label: '网站' },
			{ value: 'app', label: '应用' },
			{ value: 'mail', label: '邮件' },
		],
	},
	{ name: 'priority', label: '优先级', dataType: 'number', description: '数字越大排序越靠前' },
	{ name: 'public', label: '公开访问', dataType: 'boolean', description: '未登录用户也可以查看' },
	{ name: 'summary', label: '摘要', dataType: 'string', multiline: true },
	{ name: 'publishedAt', label: '发布时间', dataType: 'string', format: 'date-time' },
	{ name: 'cover', label: '封面文件', dataType: 'file' },
	{ name: 'tags', label: '标签', dataType: 'array', items: { dataType: 'string' } },
	{ name: 'cacheTtl', label: '缓存时长（秒）', dataType: 'number', advanced: true, description: '为空时使用默认值' },
	{ name: 'internalNote', label: '内部备注', dataType: 'string', advanced: true, required: true },
	{
		name: 'owner',
		label: '负责人',
		dataType: 'object',
		fields: [
			{ name: 'name', label: '姓名', dataType: 'string', required: true },
			{ name: 'email', label: '邮箱', dataType: 'string' },
		],
	},
];
const initial: JsonContent = {
	kind: 'value',
	value: {
		title: '界面设计指南',
		status: 'published',
		channels: ['web'],
		priority: 3,
		cacheTtl: 60,
		public: true,
		summary: '面向设计与前端的统一规范',
		tags: ['设计', '规范'],
		owner: { name: '林溪', email: 'linxi@example.com' },
		cover: 'file-1',
		custom: { note: '额外参数可以随时添加' },
	},
};
// Host-owned file store: the editor only keeps the serializable reference.
const files = new Map<string, string>([['file-1', '封面.png']]);
let counter = 1;
/** Host file control: a Semi Upload while editing, a link to the file when read-only. */
function renderFileInput({ label, describedBy, value, onChange, readOnly, disabled }: FileInputProps) {
	if (readOnly)
		return value === undefined ? null : (
			<Typography.Text link={{ href: '#' + value }}>{files.get(value) ?? value}</Typography.Text>
		);
	return (
		<Space>
			<Upload
				action="#"
				accept="image/*"
				showUploadList={false}
				disabled={disabled}
				beforeUpload={({ file }) => {
					const reference = 'file-' + ++counter;
					files.set(reference, file.name);
					onChange(reference);
					return { shouldUpload: false };
				}}
			>
				<Button
					size="small"
					icon={<IconUpload aria-hidden />}
					aria-label={label}
					aria-describedby={describedBy}
					disabled={disabled}
				>
					选择文件
				</Button>
			</Upload>
			{value !== undefined && <Typography.Text type="tertiary">{files.get(value) ?? value}</Typography.Text>}
		</Space>
	);
}
type Sample = 'schema' | 'free' | 'empty';
export function JsonExample() {
	const [content, setContent] = useState<JsonContent>(initial);
	const [freeContent, setFreeContent] = useState<JsonContent>({ kind: 'value', value: { name: '示例', retries: 3 } });
	const [emptyContent, setEmptyContent] = useState<JsonContent>({ kind: 'value', value: {} });
	const [sample, setSample] = useState<Sample>('schema');
	const [readOnly, setReadOnly] = useState(false);
	const [disabled, setDisabled] = useState(false);
	const [valid, setValid] = useState<JsonValue>();
	return (
		<Space vertical align="start" style={{ width: '100%' }}>
			<Space wrap>
				<RadioGroup type="button" value={sample} onChange={(event) => setSample(event.target.value as Sample)}>
					<Radio value="schema">声明字段</Radio>
					<Radio value="free">自由参数</Radio>
					<Radio value="empty">空对象</Radio>
				</RadioGroup>
				<Checkbox checked={readOnly} onChange={(event) => setReadOnly(!!event.target.checked)}>
					只读
				</Checkbox>
				<Checkbox checked={disabled} onChange={(event) => setDisabled(!!event.target.checked)}>
					禁用
				</Checkbox>
			</Space>
			<div style={{ width: '100%' }}>
				{sample === 'schema' && (
					<JsonEditor
						fields={fields}
						content={content}
						onChange={setContent}
						onValidValueChange={setValid}
						renderFileInput={renderFileInput}
						readOnly={readOnly}
						disabled={disabled}
					/>
				)}
				{sample === 'free' && (
					<JsonEditor content={freeContent} onChange={setFreeContent} readOnly={readOnly} disabled={disabled} />
				)}
				{sample === 'empty' && (
					<JsonEditor content={emptyContent} onChange={setEmptyContent} readOnly={readOnly} disabled={disabled} />
				)}
			</div>
			{sample === 'schema' && (
				<Typography.Text type="tertiary" size="small">
					{valid === undefined ? '尚未编辑' : '最近一次有效数据：' + JSON.stringify(valid).slice(0, 120)}
				</Typography.Text>
			)}
		</Space>
	);
}
