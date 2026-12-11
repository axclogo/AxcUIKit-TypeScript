import { useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { addEdge, applyEdgeChanges, applyNodeChanges, reconnectEdge, Panel } from '@xyflow/react';
import type { Graph } from '@antv/g6';
import { RelationGraph } from '../src/relation.js';
import type { RelationGraphSelection } from '../src/index.js';
import { GraphWorkbench, type GraphWorkbenchEdge, type GraphWorkbenchNode } from '../src/workbench.js';
import '@douyinfe/semi-ui/dist/css/semi.min.css';
import '@xyflow/react/dist/style.css';
import '../src/styles.css';

declare global {
	interface Window {
		__relationGraph?: Graph;
	}
}

const initialNodes: GraphWorkbenchNode[] = ['Alpha', 'Beta', 'Gamma'].map((title, index) => ({
	id: String(index),
	position: { x: index * 300, y: 0 },
	data: {
		view: { title, badges: ['One', 'Two', 'Three', 'Four', 'Five'], metrics: [{ label: 'Count', value: index }] },
	},
}));

function App() {
	const [selected, setSelected] = useState<RelationGraphSelection | null>(null);
	const [nodes, setNodes] = useState(initialNodes);
	const [edges, setEdges] = useState<GraphWorkbenchEdge[]>([{ id: 'ab', source: '0', target: '1' }]);
	const [down, setDown] = useState(false);
	const [readOnly, setReadOnly] = useState(false);
	const [reconnects, setReconnects] = useState(0);
	const nextId = useRef(initialNodes.length);
	return (
		<main style={{ display: 'grid', gap: 24, padding: 24 }}>
			<section>
				<h1>Relation canvas</h1>
				<RelationGraph
					title="References"
					data={[
						{ id: 'a', name: 'Alpha', related_id: 'b', relation_type: 'links', owner: 'Ada' },
						{ id: 'b', name: 'Beta', related_id: null, relation_type: null, owner: 'Grace' },
					]}
					selected={selected}
					onSelectionChange={setSelected}
					graphRef={(graph) => (window.__relationGraph = graph ?? undefined)}
					layout={{ type: 'dagre', direction: 'LR' }}
					visual={{ animationDuration: 180 }}
				/>
			</section>
			<section>
				<h1>Workbench canvas</h1>
				<div style={{ display: 'flex', gap: 8, marginBottom: 8 }}>
					<button onClick={() => setDown((value) => !value)}>Toggle layout</button>
					<button onClick={() => setReadOnly((value) => !value)}>Toggle readonly</button>
					<button
						onClick={() => {
							const id = String(nextId.current++);
							setNodes((current) => [
								...current,
								{ id, position: { x: 0, y: 300 }, data: { view: { title: 'Node ' + id } } },
							]);
						}}
					>
						Add node
					</button>
					<span role="status">Reconnects: {reconnects}</span>
				</div>
				<GraphWorkbench
					title="Flow"
					nodes={nodes}
					edges={edges}
					layout={{ direction: down ? 'down' : 'right' }}
					readOnly={readOnly}
					autoPanOnConnect={false}
					onNodesChange={(changes) => setNodes((current) => applyNodeChanges(changes, current))}
					onEdgesChange={(changes) => setEdges((current) => applyEdgeChanges(changes, current))}
					onConnect={(connection) => setEdges((current) => addEdge(connection, current))}
					onReconnect={(oldEdge, connection) => {
						setEdges((current) => reconnectEdge(oldEdge, connection, current));
						setReconnects((value) => value + 1);
					}}
				>
					<Panel position="top-right">Host child</Panel>
				</GraphWorkbench>
			</section>
		</main>
	);
}

createRoot(document.getElementById('root')!).render(<App />);
