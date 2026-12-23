import { forwardRef, useId, useMemo, useState } from 'react';
import { Button, Cascader, Input, InputGroup, Select, Space, Tooltip, Typography } from '@douyinfe/semi-ui';
import { IconFilter, IconSearch, IconSetting, IconColorPalette } from '@douyinfe/semi-icons';
import { TablePager } from './pagination.js';
import { RefreshButton } from './refresh-button.js';
import { TableBody } from './BaseTable.js';
import { TableFrame, nativeFrameProps, sizingProps } from './TableFrame.js';
import { ColumnSettings } from './column-settings.js';
import { Dialog, useImeSafeEnter } from '@axclogo/uikit/feedback';
import { ConditionDialog, conditionCatalog } from './analysis-dialogs.js';
import { ColorsDialog, defaultColorOptions } from './color-rules-dialog.js';
import { columnWidths, cellValue, matchesColorCondition } from './core/columns.js';
import { text } from './core/locales/index.js';
import type { AnalysisConfig, DataAnalysisTableProps, TableDensity } from './types.js';
const densities = ['compact', 'normal', 'spacious'] as const;
/** Cascader values for the whole-row scope and for groups; Semi shows nothing for an empty value. */
const allFields = 'scope:all',
	groupValue = (group: string) => 'group:' + group;
/** Compose a controlled analysis view. Invalid field catalogs, duplicate keys and invalid widths throw TypeError. */
export const DataAnalysisTable = forwardRef(function DataAnalysisTable<Row extends object>(
	p: DataAnalysisTableProps<Row>,
	ref: React.ForwardedRef<HTMLDivElement>,
) {
	const { config, fields, columns, onConfigChange: emit } = p;
	const labelId = useId();
	const [dialog, open] = useState<'filters' | 'columns' | 'colors'>(),
		[term, setTerm] = useState(config.keyword),
		[previous, setPrevious] = useState(config.keyword);
	if (config.keyword !== previous) {
		setTerm(config.keyword);
		setPrevious(config.keyword);
	}
	const options = useMemo(() => conditionCatalog(fields), [fields]);
	const all = columns.map((c) => c.key),
		map = new Map(columns.map((c) => [c.key, c]));
	const ordered = [...config.columns.order, ...all.filter((k) => !config.columns.order.includes(k))];
	for (const list of [ordered, config.columns.visible]) {
		if (new Set(list).size !== list.length || list.some((k) => !map.has(k)))
			throw new TypeError('Invalid columns.order or columns.visible');
	}
	const visible = config.columns.visible.length ? config.columns.visible : all;
	const defaults = p.defaultColumnKeys?.length ? p.defaultColumnKeys : all;
	const byName = new Map(fields.map((f) => [f.name, f]));
	const effective = columns.map((c) => ({
		...c,
		width: c.width ?? byName.get(c.key)?.width,
		fixed: Object.hasOwn(config.columns.fixed, c.key) ? config.columns.fixed[c.key] : c.fixed,
	}));
	const measuredWidths = columnWidths(effective, config.columns.widths);
	const setColumns = (change: Partial<AnalysisConfig['columns']>) =>
		emit({ ...config, columns: { ...config.columns, ...change } });
	const resetColumns = () =>
		setColumns({
			visible: defaults,
			order: defaults,
			widths: Object.fromEntries(
				effective.filter((c) => c.fixed && c.width === undefined).map((c) => [c.key, measuredWidths[c.key]]),
			),
		});
	const display = new Map(effective.map((c) => [c.key, c]));
	const rendered = ordered
		.filter((k) => visible.includes(k))
		.map((k) => {
			const c = display.get(k)!;
			return c;
		});
	const sortables = fields.filter((f) => f.sortable),
		colors = fields.filter((f) => f.colorable || f.conditionable);
	const palette = p.colorPalette ?? [];
	const colorNames = new Set(defaultColorOptions.map((color) => color.value));
	for (const color of palette) {
		if (!color.value || colorNames.has(color.value))
			throw new TypeError('Invalid or duplicate analysis color: ' + color.value);
		colorNames.add(color.value);
	}
	for (const rule of config.colorRules) {
		if (!colorNames.has(rule.color)) throw new TypeError('Unknown analysis color: ' + rule.color);
	}
	const rowColors = Object.fromEntries(palette.map((color) => [color.value, color.color ?? color.value]));
	const primary = config.sorters[0],
		sort = (field: string | undefined, direction: 'asc' | 'desc') =>
			emit({ ...config, sorters: field === undefined ? [] : [{ field, direction }] });
	const commands = {
		openFilter: () => open('filters'),
		openColumnSettings: () => open('columns'),
		openColorRules: () => open('colors'),
	};
	const submit = () => {
		const keyword = (p.searchMode === 'submit' ? term : config.keyword).trim();
		if (p.searchMode === 'submit' && keyword !== config.keyword) emit({ ...config, keyword });
		p.onSearch?.(keyword, config.searchField);
	};
	const submitKeys = useImeSafeEnter<HTMLInputElement>(submit);
	const searchables = fields.filter((f) => f.searchable);
	const scopeField = searchables.find((f) => f.name === config.searchField);
	if (config.searchField !== undefined && !scopeField)
		throw new TypeError('searchField is not a searchable field: ' + config.searchField);
	const groups = [...new Set(searchables.flatMap((f) => (f.group === undefined ? [] : [f.group])))];
	const scopeTree = [
		{ value: allFields, label: text.allFields },
		...searchables.filter((f) => f.group === undefined).map((f) => ({ value: f.name, label: f.label })),
		...groups.map((group) => ({
			value: groupValue(group),
			label: group,
			children: searchables.filter((f) => f.group === group).map((f) => ({ value: f.name, label: f.label })),
		})),
	];
	const scope = !scopeField
		? [allFields]
		: scopeField.group === undefined
			? [scopeField.name]
			: [groupValue(scopeField.group), scopeField.name];
	const setScope = (path: readonly unknown[] | undefined) => {
		const field = String(path?.at(-1) ?? allFields);
		const { searchField: _previous, ...rest } = config;
		emit(field === allFields ? rest : { ...rest, searchField: field });
	};
	const search = (
		<Input
			size="small"
			className="axc-table-search"
			prefix={<IconSearch aria-hidden />}
			showClear
			aria-label={p.searchPlaceholder ?? text.search}
			placeholder={p.searchPlaceholder ?? text.search}
			value={p.searchMode === 'submit' ? term : config.keyword}
			onChange={(keyword) => {
				setTerm(keyword);
				if (p.searchMode !== 'submit') emit({ ...config, keyword });
			}}
			{...submitKeys}
		/>
	);
	const rowColor = (row: Row) =>
		config.colorRules.find((rule) =>
			p.matchColorRule
				? p.matchColorRule(row, rule)
				: matchesColorCondition((field) => cellValue(row, map.get(field)?.dataIndex ?? field), rule.condition),
		)?.color;
	const filtered = config.condition !== null;
	return (
		<TableFrame
			{...nativeFrameProps(p, [
				'fields',
				'config',
				'onConfigChange',
				'batchActions',
				'savedViewTabs',
				'title',
				'summary',
				'toolbarStart',
				'toolbarEnd',
				'notice',
				'defaultColumnKeys',
				'searchPlaceholder',
				'searchMode',
				'sortControl',
				'features',
				'colorPalette',
				'matchColorRule',
				'onSearch',
				'onRefresh',
				'pagination',
			])}
			ref={ref}
			className={['axc-table-analysis', p.className].filter(Boolean).join(' ')}
			fillHeight={p.fillHeight}
			style={p.style}
			frameProps={p.frameProps}
		>
			{(p.title || p.summary) && (
				<div className="axc-table-header">
					{p.title && <Typography.Title heading={5}>{p.title}</Typography.Title>}
					{p.summary && (
						<Typography.Text type="tertiary" size="small">
							{p.summary}
						</Typography.Text>
					)}
				</div>
			)}
			{typeof p.savedViewTabs === 'function' ? p.savedViewTabs(commands) : p.savedViewTabs}
			<div className="axc-table-tools">
				<Space wrap spacing={8} className="axc-table-tools-group">
					{p.toolbarStart}
					{p.features?.search !== false && (
						<>
							{searchables.length > 0 ? (
								<InputGroup size="small" className="axc-table-search-group">
									<Cascader
										size="small"
										filterTreeNode
										aria-label={text.searchScope}
										className="axc-table-search-scope"
										treeData={scopeTree}
										value={scope}
										// A single-choice Cascader passes the label path; only the field label is shown.
										displayRender={(labels) => (Array.isArray(labels) ? labels.at(-1) : null)}
										onChange={(path) => setScope(path as readonly unknown[] | undefined)}
									/>
									{search}
								</InputGroup>
							) : (
								search
							)}
							{(p.searchMode === 'submit' || p.onSearch) && (
								<Button size="small" theme="solid" type="primary" icon={<IconSearch aria-hidden />} onClick={submit}>
									{text.search}
								</Button>
							)}
						</>
					)}
					{p.features?.advancedFilter !== false && options.length > 0 && (
						<Button
							size="small"
							icon={<IconFilter aria-hidden />}
							type={filtered ? 'primary' : 'tertiary'}
							theme="light"
							onClick={commands.openFilter}
						>
							{text.filters}
						</Button>
					)}
					{p.features?.sort !== false &&
						sortables.length > 0 &&
						(p.sortControl === 'separate' ? (
							<Space wrap spacing={4}>
								<span id={labelId + '-sort'} hidden>
									{text.sort}
								</span>
								<Select
									size="small"
									showClear
									filter
									placeholder={text.sort}
									aria-labelledby={labelId + '-sort'}
									inputProps={{ 'aria-labelledby': labelId + '-sort' }}
									className="axc-table-sort-field"
									optionList={sortables.map((field) => ({ value: field.name, label: field.label }))}
									value={primary?.field}
									onChange={(field) =>
										sort(field === undefined ? undefined : String(field), primary?.direction ?? 'asc')
									}
								/>
								<span id={labelId + '-direction'} hidden>
									{text.sortDirection}
								</span>
								<Select
									size="small"
									aria-labelledby={labelId + '-direction'}
									className="axc-table-sort-direction"
									optionList={[
										{ value: 'asc', label: text.asc },
										{ value: 'desc', label: text.desc },
									]}
									value={primary?.direction ?? 'asc'}
									disabled={!primary}
									onChange={(direction) => primary && sort(primary.field, direction === 'asc' ? 'asc' : 'desc')}
								/>
							</Space>
						) : (
							<Cascader
								size="small"
								showClear
								filterTreeNode
								placeholder={text.sort}
								aria-label={text.sort}
								className="axc-table-sort-field"
								value={primary ? [primary.field, primary.direction] : undefined}
								treeData={sortables.map((f) => ({
									value: f.name,
									label: f.label,
									children: [
										{ value: 'asc', label: text.asc },
										{ value: 'desc', label: text.desc },
									],
								}))}
								onChange={(v) => {
									const [field, direction] = (v ?? []) as string[];
									sort(field, direction === 'asc' ? 'asc' : 'desc');
								}}
							/>
						))}
				</Space>
				<Space wrap spacing={8} className="axc-table-tools-group">
					{p.features?.density !== false && (
						<Select
							size="small"
							insetLabel={text.density}
							insetLabelId={labelId + '-density'}
							aria-labelledby={labelId + '-density'}
							className="axc-table-density"
							value={config.density}
							optionList={densities.map((d) => ({ value: d, label: text[d] }))}
							onChange={(v) => emit({ ...config, density: v as TableDensity })}
						/>
					)}
					{p.features?.columnSettings !== false && (
						<Tooltip content={text.columns}>
							<Button
								size="small"
								type="tertiary"
								theme="light"
								aria-label={text.columns}
								icon={<IconSetting aria-hidden />}
								onClick={commands.openColumnSettings}
							/>
						</Tooltip>
					)}
					{p.features?.colorRules !== false && colors.length > 0 && (
						<Tooltip content={text.colors}>
							<Button
								size="small"
								type="tertiary"
								theme="light"
								aria-label={text.colors}
								icon={<IconColorPalette aria-hidden />}
								onClick={commands.openColorRules}
							/>
						</Tooltip>
					)}
					{p.onRefresh && <RefreshButton onRefresh={p.onRefresh} loading={p.loading} onError={p.onActionError} />}
					{p.toolbarEnd}
				</Space>
			</div>
			{p.notice}
			<TableBody
				rows={p.rows}
				rowKey={p.rowKey}
				columns={rendered}
				density={config.density}
				actions={p.actions}
				actionOverflow={p.actionOverflow}
				actionColumnTitle={p.actionColumnTitle}
				actionColumnFixed={p.actionColumnFixed}
				onActionError={p.onActionError}
				selection={p.selection}
				selectionActions={p.batchActions}
				loading={p.loading}
				empty={p.empty}
				tableProps={p.tableProps}
				{...sizingProps(p)}
				rowHeight={p.rowHeight}
				onRowClick={p.onRowClick}
				rowClassName={p.rowClassName}
				rowStyle={p.rowStyle}
				columnSizing={{
					widths: config.columns.widths,
					onResizeEnd: (_k, _w, widths) => setColumns({ widths: { ...config.columns.widths, ...widths } }),
				}}
				rowColor={rowColor}
				rowColors={rowColors}
			/>
			{p.pagination && <TablePager {...p.pagination} />}
			{dialog === 'filters' && (
				<ConditionDialog
					fields={options}
					value={config.condition}
					onApply={(condition) => emit({ ...config, condition })}
					onClose={() => open(undefined)}
				/>
			)}
			{dialog === 'colors' && (
				<ColorsDialog
					fields={colors}
					colors={palette}
					rules={config.colorRules}
					onChange={(colorRules) => emit({ ...config, colorRules })}
					onClose={() => open(undefined)}
				/>
			)}
			{dialog === 'columns' && (
				<Dialog open title={text.columns} onClose={() => open(undefined)}>
					<Space className="axc-table-column-tools">
						<Button size="small" onClick={() => setColumns({ visible: all })}>
							{text.allColumns}
						</Button>
						<Button size="small" onClick={resetColumns}>
							{text.reset}
						</Button>
					</Space>
					<ColumnSettings
						columns={ordered.map((k) => display.get(k)!)}
						visible={visible}
						onOrder={(order) => setColumns({ order })}
						onToggle={(k) =>
							setColumns({ visible: visible.includes(k) ? visible.filter((v) => v !== k) : [...visible, k] })
						}
						onPin={(key, side) =>
							setColumns({
								fixed: { ...config.columns.fixed, [key]: side },
								widths: { ...config.columns.widths, [key]: measuredWidths[key] },
							})
						}
					/>
				</Dialog>
			)}
		</TableFrame>
	);
}) as <Row extends object>(p: DataAnalysisTableProps<Row> & { ref?: React.Ref<HTMLDivElement> }) => React.ReactElement;
