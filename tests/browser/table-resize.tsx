import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import {
	BaseTable,
	DataAnalysisTable,
	DataCrudTable,
	DataTreeTable,
	getActionColumnWidth,
	getTableContentWidth,
	getTableScrollWidth,
	type AnalysisConfig,
} from '@axclogo/uikit/table';
import '../../packages/table/src/styles.css';

const rows = Array.from({ length: 1 }, (_, id) => ({ id, name: 'Row ' + id, value: id * 10 }));
const nodes = [{ id: 1, name: 'Root', children: [{ id: 2, name: 'Child' }] }];
const actions = [{ key: 'edit', label: 'Edit', onClick: () => {} }];
const displayColumns = [{ key: 'name', width: 160 }];
const fields = [{ name: 'name', label: 'Name', dataType: 'string' as const, searchable: true }];
const filters = [{ key: 'name', label: 'Name', type: 'text' as const }];
const config: AnalysisConfig = {
	keyword: '',
	condition: null,
	sorters: [],
	columns: { visible: [], order: [], widths: {}, fixed: {} },
	density: 'compact',
	colorRules: [],
};
declare global {
	interface Window {
		tableMounts: typeof mounts;
		tableResize: (width: number) => void;
		tableColumnWidth: (width: number) => void;
		tableHelpers: { action: () => number; content: (element: Element) => number; scroll: (element: Element) => number };
		baseTableNode: Element | null;
	}
}

const mounts = { base: 0, tree: 0, crud: 0, analysis: 0 };
Object.assign(window, {
	tableMounts: mounts,
	tableHelpers: {
		action: () => getActionColumnWidth(actions, rows),
		content: getTableContentWidth,
		scroll: getTableScrollWidth,
	},
});

function ColumnTable() {
	const [columnWidth, setColumnWidth] = useState(120);
	useEffect(() => {
		window.tableColumnWidth = (next) => setColumnWidth(next);
	}, []);
	return (
		<BaseTable
			rows={rows}
			rowKey="id"
			columns={[
				{ key: 'name', width: columnWidth, fixed: 'left' },
				{ key: 'value', width: 180 },
			]}
			selection={{}}
			actions={actions}
		/>
	);
}

function Fixture() {
	useEffect(() => {
		window.tableResize = (next) => {
			for (const id of ['tree', 'crud', 'analysis', 'virtual']) {
				const element = document.getElementById(id);
				if (element) element.style.width = next + 'px';
			}
		};
	}, []);
	return (
		<>
			<section id="base" style={{ width: 1157 }}>
				<ColumnTable />
			</section>
			<section id="virtual" style={{ width: 1157, height: 300 }}>
				<BaseTable
					rows={rows}
					rowKey="id"
					fillHeight
					virtualized
					columns={[
						{ key: 'name', width: 120, fixed: 'left' },
						{ key: 'value', width: 900 },
					]}
					actions={actions}
				/>
			</section>
			{!location.search.includes('notree') && (
				<Counted name="tree">
					<section id="tree" style={{ width: 1157 }}>
						<DataTreeTable
							nodes={nodes}
							rowKey="id"
							childrenKey="children"
							defaultExpandedRowKeys={[]}
							columns={displayColumns}
						/>
					</section>
				</Counted>
			)}
			{!location.search.includes('nocomposed') && (
				<Counted name="crud">
					<section id="crud" style={{ width: 1157 }}>
						<DataCrudTable
							rows={rows.slice(0, 2)}
							rowKey="id"
							columns={displayColumns}
							filters={filters}
							onSearch={() => {}}
							pagination={{ total: 1, currentPage: 1, pageSize: 10 }}
						/>
					</section>
				</Counted>
			)}
			{!location.search.includes('nocomposed') && (
				<Counted name="analysis">
					<section id="analysis" style={{ width: 1157 }}>
						<DataAnalysisTable
							rows={rows.slice(0, 2)}
							rowKey="id"
							columns={displayColumns}
							fields={fields}
							config={config}
							onConfigChange={() => {}}
							searchMode="submit"
							tableProps={{ id: 'analysis-semi', tableLayout: 'fixed' }}
						/>
					</section>
				</Counted>
			)}
		</>
	);
}

function Counted({ name, children }: { name: keyof typeof mounts; children: React.ReactNode }) {
	useEffect(() => {
		mounts[name]++;
	}, [name]);
	return children;
}

createRoot(document.getElementById('root')!).render(
	<Counted name="base">
		<Fixture />
	</Counted>,
);
