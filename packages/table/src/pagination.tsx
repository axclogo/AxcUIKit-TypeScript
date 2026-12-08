import { Pagination, Typography } from '@douyinfe/semi-ui';
import { text } from './core/locales/index.js';
import type { TablePagination } from './types.js';
/** Total count and Semi Pagination in one footer row. */
export function TablePager({ totalLabel, ...props }: TablePagination) {
	return (
		<div className="axc-table-footer">
			{props.showTotal !== false && (
				<Typography.Text type="tertiary">
					{totalLabel ?? (
						<>
							{text.totalPrefix}
							{props.total ?? 0}
							{text.totalSuffix}
						</>
					)}
				</Typography.Text>
			)}
			<Pagination size="small" {...props} />
		</div>
	);
}
