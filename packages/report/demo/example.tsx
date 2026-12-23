import { useState } from 'react';
import { Radio, RadioGroup, Typography } from '@douyinfe/semi-ui';
import { PluginReportView, StrategyExecutionReport, type HostExecutionReport } from '../src/index.js';
import { catalog, completedReport, failedReport, pendingReport, pluginSkippedReport } from './data.js';
import '../src/styles.css';

const reports: Array<{ id: string; label: string; report: HostExecutionReport }> = [
	{ id: 'completed', label: '已完成', report: completedReport },
	{ id: 'pending', label: '等待插件', report: pendingReport },
	{ id: 'failed', label: '执行失败', report: failedReport },
];

/** Host integration example using frozen AxcEval report fixtures; no evaluation runs in the browser. */
export function ReportExample() {
	const [id, setId] = useState('completed');
	const selected = reports.find((item) => item.id === id)!;
	return (
		<div style={{ display: 'grid', gap: 16, minWidth: 0 }}>
			<RadioGroup type="button" aria-label="报告状态" value={id} onChange={(event) => setId(event.target.value)}>
				{reports.map((item) => (
					<Radio key={item.id} value={item.id}>
						{item.label}
					</Radio>
				))}
			</RadioGroup>
			<StrategyExecutionReport report={selected.report} catalog={catalog} />
			<Typography.Title heading={4}>插件前置条件跳过</Typography.Title>
			<PluginReportView report={pluginSkippedReport} catalog={catalog} />
		</div>
	);
}
