import { forwardRef, useId, type ReactNode } from 'react';
import { Button, DatePicker, Input, InputNumber, Select, Space, Typography } from '@douyinfe/semi-ui';
import { IconSearch } from '@douyinfe/semi-icons';
import { TablePager } from './pagination.js';
import { RefreshButton } from './refresh-button.js';
import { TableBody } from './BaseTable.js';
import { TableFrame, nativeFrameProps, tableBodyProps } from './TableFrame.js';
import { useImeSafeEnter } from '@axclogo/uikit/feedback';
import { text } from './core/locales/index.js';
import type { DataCrudTableProps, TableDrop } from './types.js';
/** Reject no-op flat moves. The host reorders rows from the drop coordinates. */
function reorder<Row>({ drag, target, position }: TableDrop<Row>): TableDrop<Row> | undefined {
	if (position === 'inside') return;
	const nextIndex = target.rowIndex + Number(position === 'after') - Number(drag.rowIndex < target.rowIndex);
	if (nextIndex !== drag.rowIndex) return { drag, target, position };
}
/** Compose a controlled list with explicit filters and same-page reorder. Invalid filter declarations throw TypeError. */
export const DataCrudTable = forwardRef(function DataCrudTable<Row extends object>(
	p: DataCrudTableProps<Row>,
	ref: React.ForwardedRef<HTMLDivElement>,
) {
	const id = useId();
	const filters = p.filters ?? [],
		values = p.filterValues ?? {},
		keyword = p.keyword ?? '';
	const columns = p.columns;
	const keys = new Set<string>();
	const controls = filters.map((f, index) => {
		if (keys.has(f.key)) throw new TypeError('Duplicate filter key: ' + f.key);
		keys.add(f.key);
		const { key } = f;
		const value = Object.hasOwn(values, key) ? values[key] : undefined;
		const change = (v: unknown) => {
			const next = { ...values, [key]: v };
			if (!p.keepEmptyFilterValues && (v === undefined || (Array.isArray(v) && !v.length)))
				Reflect.deleteProperty(next, key);
			p.onFilterValuesChange?.(next);
		};
		const label = id + '-' + index;
		let control: ReactNode;
		switch (f.type) {
			case 'select':
			case 'multiSelect': {
				// Semi options carry strings or numbers; positions keep boolean and mixed option values intact.
				const optionList = f.options.map((o, position) => ({ label: o.label, disabled: o.disabled, value: position }));
				const position = (v: unknown) => f.options.findIndex((o) => o.value === v);
				const decode = (v: unknown) => f.options[Number(v)].value;
				control = (
					<Select
						size="small"
						filter
						aria-labelledby={label}
						inputProps={{ 'aria-labelledby': label }}
						placeholder={f.placeholder ?? text.pleaseSelect}
						disabled={f.disabled}
						style={{ width: '100%' }}
						showClear
						multiple={f.type === 'multiSelect'}
						maxTagCount={1}
						optionList={optionList}
						value={
							f.type === 'multiSelect'
								? ((value ?? []) as readonly unknown[]).map(position)
								: value === undefined
									? undefined
									: position(value)
						}
						onChange={(v) => change(Array.isArray(v) ? v.map(decode) : v === undefined ? undefined : decode(v))}
					/>
				);
				break;
			}
			case 'enabled': {
				const trueValue = f.trueValue ?? 1,
					falseValue = f.falseValue ?? 0;
				control = (
					<Select
						size="small"
						aria-labelledby={label}
						placeholder={f.placeholder}
						disabled={f.disabled}
						style={{ width: '100%' }}
						optionList={[
							{ value: 'all', label: text.all },
							{ value: 'yes', label: text.yes },
							{ value: 'no', label: text.no },
						]}
						value={value === undefined ? 'all' : value === falseValue ? 'no' : 'yes'}
						onChange={(v) => change(v === 'all' ? undefined : v === 'yes' ? trueValue : falseValue)}
					/>
				);
				break;
			}
			case 'boolean':
				control = (
					<Select
						size="small"
						aria-labelledby={label}
						placeholder={f.placeholder}
						disabled={f.disabled}
						style={{ width: '100%' }}
						optionList={[
							{ value: 'all', label: text.all },
							{ value: 'yes', label: text.yes },
							{ value: 'no', label: text.no },
						]}
						value={value === undefined ? 'all' : value ? 'yes' : 'no'}
						onChange={(v) => change(v === 'all' ? undefined : v === 'yes')}
					/>
				);
				break;
			case 'number':
				control = (
					<InputNumber
						size="small"
						aria-labelledby={label}
						placeholder={f.placeholder ?? text.pleaseInput}
						disabled={f.disabled}
						style={{ width: '100%' }}
						hideButtons
						value={value as number | undefined}
						onChange={(v) => change(v === '' ? undefined : v)}
					/>
				);
				break;
			case 'numberRange': {
				const [min, max] = (value ?? []) as (number | undefined)[];
				const set = (next: [number | undefined, number | undefined]) =>
					change(next[0] === undefined && next[1] === undefined ? undefined : next);
				control = (
					<Space spacing={4} style={{ width: '100%' }}>
						<span id={label + '-min'} hidden>
							{text.minimum}
						</span>
						<InputNumber
							size="small"
							aria-labelledby={label + ' ' + label + '-min'}
							placeholder={text.minimum}
							disabled={f.disabled}
							hideButtons
							style={{ width: '100%' }}
							value={min}
							onChange={(v) => set([v === '' ? undefined : (v as number), max])}
						/>
						<span>{text.range}</span>
						<span id={label + '-max'} hidden>
							{text.maximum}
						</span>
						<InputNumber
							size="small"
							aria-labelledby={label + ' ' + label + '-max'}
							placeholder={text.maximum}
							disabled={f.disabled}
							hideButtons
							style={{ width: '100%' }}
							value={max}
							onChange={(v) => set([min, v === '' ? undefined : (v as number)])}
						/>
					</Space>
				);
				break;
			}
			case 'text':
				control = (
					<Input
						size="small"
						aria-labelledby={label}
						placeholder={f.placeholder ?? text.pleaseInput}
						disabled={f.disabled}
						showClear
						style={{ width: '100%' }}
						value={(value as string | undefined) ?? ''}
						onChange={(v) => change(v === '' ? undefined : v)}
					/>
				);
				break;
			case 'date':
				control = (
					<DatePicker
						size="small"
						type="date"
						aria-labelledby={label}
						placeholder={f.placeholder}
						disabled={f.disabled}
						density="compact"
						style={{ width: '100%' }}
						value={value as string | undefined}
						onChange={(_date, next) => change(typeof next === 'string' ? next : undefined)}
					/>
				);
				break;
			case 'dateRange':
				control = (
					<DatePicker
						size="small"
						type="dateRange"
						aria-labelledby={label}
						placeholder={f.placeholder}
						disabled={f.disabled}
						density="compact"
						style={{ width: '100%' }}
						value={value as string[] | undefined}
						onChange={(_dates, next) => change(Array.isArray(next) && next.length ? next : undefined)}
					/>
				);
				break;
			case 'custom':
				control = f.render(value, change);
				break;
		}
		return (
			<div key={key} className="axc-table-filter" style={f.width === undefined ? undefined : { width: f.width }}>
				<span id={label} className="axc-table-filter-label" title={typeof f.label === 'string' ? f.label : undefined}>
					{f.label}
				</span>
				{control}
			</div>
		);
	});
	const search = () => p.onSearch?.(keyword.trim(), values);
	const searchKeys = useImeSafeEnter<HTMLInputElement>(search);
	const drag = p.rowDragDrop;
	const hasKeyword = p.keyword !== undefined || !!p.onKeywordChange;
	return (
		<TableFrame
			{...nativeFrameProps(p, [
				'batchActions',
				'filters',
				'filterValues',
				'keyword',
				'searchPlaceholder',
				'searchText',
				'onKeywordChange',
				'onFilterValuesChange',
				'onSearch',
				'onResetFilters',
				'keepEmptyFilterValues',
				'onRefresh',
				'toolbarStart',
				'toolbarEnd',
				'notice',
				'title',
				'summary',
				'pagination',
			])}
			ref={ref}
			className={['axc-table-crud', p.className].filter(Boolean).join(' ')}
			fillHeight={p.fillHeight}
			style={p.style}
			frameProps={p.frameProps}
		>
			{(p.title || p.summary) && (
				<div className="axc-table-header">
					{p.title && <Typography.Title heading={5}>{p.title}</Typography.Title>}
					{p.summary && <Typography.Text type="tertiary">{p.summary}</Typography.Text>}
				</div>
			)}
			<div className="axc-table-tools">
				<Space wrap spacing={8} className="axc-table-tools-group">
					{p.toolbarStart}
				</Space>
				<Space wrap spacing={8} className="axc-table-tools-group">
					{p.onRefresh && <RefreshButton onRefresh={p.onRefresh} loading={p.loading} onError={p.onActionError} />}
					{p.toolbarEnd}
				</Space>
			</div>
			{(hasKeyword || controls.length > 0 || p.onSearch || filters.length > 0 || p.onResetFilters) && (
				<div className="axc-table-filters">
					{hasKeyword && (
						<div className="axc-table-filter">
							<span id={id + '-keyword'} className="axc-table-filter-label">
								{text.keyword}
							</span>
							<Input
								size="small"
								prefix={<IconSearch aria-hidden />}
								showClear
								aria-labelledby={id + '-keyword'}
								placeholder={p.searchPlaceholder ?? text.search}
								value={keyword}
								onChange={p.onKeywordChange}
								{...searchKeys}
							/>
						</div>
					)}
					{controls}
					{(p.onSearch || filters.length > 0 || p.onResetFilters) && (
						<Space spacing={8} className="axc-table-filter-actions">
							{(filters.length > 0 || p.onResetFilters) && (
								<Button
									size="small"
									onClick={() => {
										p.onKeywordChange?.('');
										p.onFilterValuesChange?.({});
										p.onResetFilters?.();
									}}
								>
									{text.reset}
								</Button>
							)}
							{p.onSearch && (
								<Button size="small" theme="solid" type="primary" icon={<IconSearch aria-hidden />} onClick={search}>
									{p.searchText ?? text.search}
								</Button>
							)}
						</Space>
					)}
				</div>
			)}
			{p.notice}
			<TableBody<Row>
				{...tableBodyProps(p)}
				columns={columns}
				selectionActions={p.batchActions}
				rowDragDrop={
					drag && {
						allowedPositions: ['before', 'after'],
						canDrag: drag.canDrag,
						canDrop: (d) => {
							const move = reorder(d);
							return !!move && (drag.canDrop?.(move) ?? true);
						},
						onDrop: (d) => drag.onDrop(reorder(d)!),
					}
				}
			/>
			{p.pagination && <TablePager {...p.pagination} />}
		</TableFrame>
	);
}) as <Row extends object>(p: DataCrudTableProps<Row> & { ref?: React.Ref<HTMLDivElement> }) => React.ReactElement;
