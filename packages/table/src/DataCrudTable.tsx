import { useId, type ReactNode } from 'react';
import { Button, DatePicker, Input, InputNumber, Select, Space, Typography } from '@douyinfe/semi-ui';
import { IconSearch } from '@douyinfe/semi-icons';
import { TablePager } from './pagination.js';
import { RefreshButton } from './refresh-button.js';
import { cellFormatter } from './DataTable.js';
import { TableBody } from './BaseTable.js';
import { useImeSafeEnter } from '@axclogo/uikit/feedback';
import { text } from './core/locales/index.js';
import type { DataCrudTableProps, CrudMove, TableDrop } from './types.js';
function reorder<Row>({ drag, target, position }: TableDrop<Row>): CrudMove<Row> | undefined {
	if (position === 'inside') return;
	const nextIndex = target.rowIndex + Number(position === 'after') - Number(drag.rowIndex < target.rowIndex);
	if (nextIndex !== drag.rowIndex) return { drag, target, position, nextIndex };
}
/** Compose a controlled list with explicit filters and same-page reorder. Invalid filter declarations throw TypeError. */
export function DataCrudTable<Row extends object>(p: DataCrudTableProps<Row>) {
	const id = useId();
	const filters = p.filters ?? [],
		values = p.filterValues ?? {},
		keyword = p.keyword ?? '';
	const columns = p.columns.map((column) => ({ ...column, render: cellFormatter(column, p) }));
	const keys = new Set<string>();
	const controls = filters.map((f, index) => {
		if (keys.has(f.key)) throw new TypeError('Duplicate filter key: ' + f.key);
		keys.add(f.key);
		const { key, type } = f;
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
				if (!f.options.length) throw new TypeError('Filter ' + f.key + ' requires options');
				// Semi options carry strings or numbers; positions keep boolean and mixed option values intact.
				const optionList = f.options.map((o, position) => ({ label: o.label, disabled: o.disabled, value: position }));
				const position = (v: unknown) => f.options.findIndex((o) => o.value === v);
				const decode = (v: unknown) => f.options[Number(v)].value;
				control = (
					<Select
						size="small"
						filter
						insetLabelId={label}
						aria-labelledby={label}
						placeholder={f.placeholder}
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
						placeholder={f.placeholder}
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
						<InputNumber
							size="small"
							aria-labelledby={label}
							placeholder={text.minimum}
							disabled={f.disabled}
							hideButtons
							style={{ width: '100%' }}
							value={min}
							onChange={(v) => set([v === '' ? undefined : (v as number), max])}
						/>
						<span>{text.range}</span>
						<InputNumber
							size="small"
							aria-labelledby={label}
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
						placeholder={f.placeholder}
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
				if (typeof f.render !== 'function') throw new TypeError('Custom filter ' + f.key + ' requires render');
				control = f.render(value, change);
				break;
			default:
				throw new TypeError('Unknown filter type for ' + key + ': ' + String(type));
		}
		return (
			<div key={key} className="axc-table-filter" style={{ width: f.width ?? '100%' }}>
				<span id={label}>{f.label}</span>
				{control}
			</div>
		);
	});
	const search = () => p.onSearch?.(keyword.trim(), values);
	const searchKeys = useImeSafeEnter<HTMLInputElement>(search);
	const drag = p.dragSort?.enabled === false ? undefined : p.dragSort;
	const hasKeyword = p.keyword !== undefined || !!p.onKeywordChange;
	return (
		<section
			className={['axc-table-crud', p.fillHeight && 'axc-table-fill', p.className].filter(Boolean).join(' ')}
			style={p.fillHeight ? { height: '100%', minHeight: 0, ...p.style } : p.style}
		>
			{(p.title || p.summary) && (
				<div className="axc-table-header">
					{p.title && <Typography.Title heading={5}>{p.title}</Typography.Title>}
					{p.summary && <Typography.Text type="tertiary">{p.summary}</Typography.Text>}
				</div>
			)}
			<div className="axc-table-tools">
				<Space wrap spacing={8} className="axc-table-tools-group">
					{p.primaryActions}
				</Space>
				<Space wrap spacing={8} className="axc-table-tools-group">
					{p.onRefresh && (
						<RefreshButton onRefresh={p.onRefresh} loading={p.refreshLoading} onError={p.onActionError} />
					)}
					{p.toolbarLeft}
					{p.toolbarRight}
				</Space>
			</div>
			{(hasKeyword || controls.length > 0 || p.onSearch || filters.length > 0 || p.onResetFilters) && (
				<div className="axc-table-filters">
					<div className="axc-table-filter-grid">
						{hasKeyword && (
							<Input
								size="small"
								style={{ width: '100%' }}
								prefix={<IconSearch />}
								showClear
								aria-label={p.searchPlaceholder ?? text.search}
								placeholder={p.searchPlaceholder ?? text.search}
								value={keyword}
								onChange={p.onKeywordChange}
								{...searchKeys}
							/>
						)}
						{controls}
					</div>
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
								<Button size="small" theme="solid" type="primary" icon={<IconSearch />} onClick={search}>
									{p.searchText ?? text.search}
								</Button>
							)}
						</Space>
					)}
				</div>
			)}
			{p.notice}
			<TableBody<Row>
				{...p}
				style={undefined}
				className={p.tableClassName}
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
						onDrop: (d) => drag.onMove(reorder(d)!),
					}
				}
			/>
			{p.pagination && <TablePager {...p.pagination} />}
		</section>
	);
}
