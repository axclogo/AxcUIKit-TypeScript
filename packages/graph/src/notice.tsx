import type { ReactNode } from 'react';
import { Button, Spin, Typography } from '@douyinfe/semi-ui';
import { text } from './core/locales/index.js';

/** Error message announced to assistive technology, with an optional bounded retry action. */
export function GraphAlert({
	children,
	title,
	detail,
	onRetry,
}: {
	children?: ReactNode;
	title?: ReactNode;
	detail?: string;
	onRetry?: () => void;
}) {
	return (
		<div role="alert" className="axc-graph-notice">
			<div className="axc-graph-notice-content">
				{title && <Typography.Text strong>{title}</Typography.Text>}
				{children && <Typography.Text type="danger">{children}</Typography.Text>}
				{detail && (
					<details>
						<summary>{text.errorDetails}</summary>
						<code>{detail}</code>
					</details>
				)}
			</div>
			{onRetry && (
				<Button size="small" onClick={onRetry}>
					{text.retry}
				</Button>
			)}
		</div>
	);
}

/** Busy indicator announced to assistive technology. */
export function GraphBusy() {
	return (
		<div className="axc-graph-notice axc-graph-busy" role="status" aria-busy="true">
			<Spin />
			<Typography.Text type="tertiary">{text.loading}</Typography.Text>
		</div>
	);
}
