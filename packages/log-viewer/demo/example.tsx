import { useEffect, useState } from 'react';
import { Button, Space, Switch, Typography } from '@douyinfe/semi-ui';
import { LogViewer } from '../src/index.js';
import '../src/styles.css';
import '../../list/src/styles.css';
const levels = [
	['\u001b[32mINFO\u001b[0m', '服务已就绪'],
	['\u001b[33mWARN\u001b[0m', '响应较慢：\u001b[1m1200ms\u001b[0m'],
	['\u001b[1;31mERROR\u001b[0m', '连接被拒绝 \u001b[41;97m ECONNREFUSED \u001b[0m'],
	['\u001b[36mDEBUG\u001b[0m', '缓存命中 \u001b[90mkey=user:42\u001b[0m'],
	['\u001b[35mTRACE\u001b[0m', '\u001b[38;5;208m不支持的颜色按原样忽略\u001b[0m 与未闭合序列 \u001b[3'],
] as const;
const line = (n: number) => {
	const [level, message] = levels[n % levels.length];
	return `${level} #${n + 1} ${message}${n % 7 === 0 ? ' ' + '很长的一行内容，'.repeat(12) : ''}`;
};
const make = (count: number) => Array.from({ length: count }, (_, n) => line(n));
/** A streaming log with follow and wrap switches, a 100,000-line button and a size-to-content viewer. */
export function LogViewerExample() {
	const [lines, setLines] = useState(() => make(40));
	const [streaming, setStreaming] = useState(true);
	const [follow, setFollow] = useState(true);
	const [wrap, setWrap] = useState(false);
	useEffect(() => {
		if (!streaming) return;
		const timer = setInterval(() => setLines((current) => [...current, line(current.length)]), 400);
		return () => clearInterval(timer);
	}, [streaming]);
	return (
		<Space vertical align="start" spacing={24} style={{ width: '100%' }}>
			<section style={{ width: '100%' }}>
				<Space spacing={12} wrap style={{ marginBottom: 12 }}>
					<Switch checked={streaming} onChange={setStreaming} aria-label="追加日志" />
					<Typography.Text>追加日志</Typography.Text>
					<Switch checked={follow} onChange={setFollow} aria-label="跟随" />
					<Typography.Text>跟随</Typography.Text>
					<Button size="small" onClick={() => setLines(make(100_000))}>
						加载 100,000 行
					</Button>
					<Button size="small" onClick={() => setLines([])}>
						清空
					</Button>
				</Space>
				<LogViewer
					lines={lines}
					height={360}
					follow={follow}
					wrap={wrap}
					onWrapChange={setWrap}
					maxLines={120_000}
					downloadName="service.log"
					label="服务日志"
					title={
						<Space spacing={8}>
							<span>服务日志</span>
							<Typography.Text type="tertiary" size="small">
								共 {lines.length.toLocaleString()} 行，保留最后 120,000 行
							</Typography.Text>
						</Space>
					}
				/>
			</section>
			<section style={{ width: '100%' }}>
				<LogViewer
					title="随内容增高，仅显示最后 3 行"
					text={'\u001b[32m启动\u001b[0m\n加载配置\n\u001b[33m配置项已弃用\u001b[0m\n完成'}
					autoGrow
					maxLines={3}
				/>
			</section>
		</Space>
	);
}
