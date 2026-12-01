import { Tag } from '@douyinfe/semi-ui';
import { text } from './core/locales/index.js';
import type { CellFormatting, DataColumn, DataTableProps, TableCell } from './types.js';
import { TableBody } from './BaseTable.js';
/** Build the cell renderer of a typed column. Unknown types and missing date formatters throw TypeError. */
export function cellFormatter<Row, Cell extends TableCell<Row>>(
	column: DataColumn<Row, Cell>,
	{ types, formatters }: CellFormatting,
) {
	const kind = column.type ?? 'text';
	const custom = types && Object.hasOwn(types, kind) ? types[kind] : undefined;
	if (!custom && !['text', 'number', 'boolean', 'json', 'date', 'datetime'].includes(kind))
		throw new TypeError('Unregistered column type: ' + kind);
	if ((kind === 'date' || kind === 'datetime') && !formatters?.[kind])
		throw new TypeError('Missing formatter for ' + kind);
	return (cell: Cell) => {
		if (column.render) return column.render(cell);
		const { value, row, rowIndex } = cell;
		if (column.formatter) return column.formatter(value, row, rowIndex);
		if (custom) return custom(value);
		if (value === undefined || value === null) return '';
		if (kind === 'date' || kind === 'datetime') return formatters![kind]!(value);
		if (kind === 'boolean') {
			if (typeof value !== 'boolean') throw new TypeError(column.key + ' must contain a boolean');
			return <Tag color={value ? 'green' : 'grey'}>{value ? text.yes : text.no}</Tag>;
		}
		if (kind === 'number' && typeof value !== 'number') throw new TypeError(column.key + ' must contain a number');
		return kind === 'json' || typeof value === 'object' ? JSON.stringify(value) : String(value);
	};
}
/** Display typed fields using the shared table engine. Unknown types and missing date formatters throw TypeError. */
export function DataTable<Row extends object>(props: DataTableProps<Row>) {
	const columns = props.columns.map((column) => ({ ...column, render: cellFormatter(column, props) }));
	return <TableBody {...props} columns={columns} />;
}
