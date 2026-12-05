/** Chinese copy of the chat composer and queue, matching Semi's zh_CN wording. */
export const composerText = {
	modes: { send: '发送', enqueue: '排队到下一轮', priority: '排到队首', insert: '立即插话' },
	moreModes: '更多发送方式',
	stop: '停止',
	cancelUpload: '取消上传',
	attach: '添加附件',
	placeholder: '输入消息',
	inputLabel: '消息',
} as const;
/** Chinese copy of the chat queue. */
export const queueText = {
	title: '消息队列',
	summary: (queued: number, inserted: number) => `${queued} 条排队 · ${inserted} 条插话`,
	expand: '展开队列',
	collapse: '收起队列',
	queueGroup: '排队中',
	insertGroup: '插话',
	move: '移动',
	moveUp: '上移',
	moveDown: '下移',
	setNext: '设为下一条',
	edit: '编辑',
	recall: '取回',
	save: '保存',
	cancel: '取消',
	remove: '删除',
	removeConfirm: '确定删除这条消息吗？',
	retry: '重试',
	steer: '立即插话',
	steerBlocked: '带附件的消息无法立即插话',
	attachments: '个附件',
	status: { pending: '待发送', accepted: '已接收', running: '进行中', failed: '失败' },
} as const;
