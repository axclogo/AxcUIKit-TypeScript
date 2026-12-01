import type { ReactNode } from 'react';
import { Spin, Typography } from '@douyinfe/semi-ui';
import { text } from './core/locales/index.js';
/** Error message announced to assistive technology. */
export function GraphAlert({ children }: { children: ReactNode }) {
	return (
		<div role="alert" className="axc-graph-notice">
			<Typography.Text type="danger">{children}</Typography.Text>
		</div>
	);
}
/** Busy indicator announced to assistive technology. */
export function GraphBusy() {
	return (
		<div role="status" className="axc-graph-notice">
			<Spin tip={text.loading} />
		</div>
	);
}
