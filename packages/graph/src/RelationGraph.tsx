import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import type { Graph, IElementEvent } from '@antv/g6';
import { Button, ButtonGroup, Empty, Input, Tag, Tooltip } from '@douyinfe/semi-ui';
import { IconExpand, IconMinus, IconPlus, IconRefresh, IconSearch } from '@douyinfe/semi-icons';
import { normalizeRelationGraph, RelationGraphDataError } from './core/index.js';
import { useImeSafeEnter } from '@axclogo/uikit/feedback';
import { text } from './core/locales/index.js';
import {
	relationGraphPointerMoved,
	relationGraphRendererNodeId,
	relationGraphRendererRelationId,
	relationGraphSelectionForRelation,
} from './core/selection.js';
import {
	GraphWorkspace,
	GraphWorkspaceToolbar,
	GraphWorkspacePanelSection,
	GraphWorkspaceCanvas,
} from './workspace.js';
import { GraphAlert, GraphBusy } from './notice.js';
import { loadRuntime } from './relation/g6-runtime.js';
import {
	readTheme,
	createRelationGraphOptions,
	fitRelationGraphView,
	applyRelationGraphSelection,
} from './relation/g6-options.js';
import { relationGraphToG6Data, relationGraphToG6Layout } from './relation/g6-adapter.js';
import type { RelationGraphProps, RelationGraphLayout } from './types.js';

const force: RelationGraphLayout = { type: 'force' };
function dataErrorMessage(error: RelationGraphDataError) {
	const params = error.params ?? {};
	switch (error.code) {
		case 'invalidJson':
			return text.invalidJson;
		case 'inputType':
			return text.invalidInput;
		case 'missingColumns':
			return text.missingColumns(String(params.columns));
		case 'duplicateColumn':
			return text.duplicateColumn;
		case 'invalidColumnName':
			return text.invalidColumnName;
		case 'rowWidth':
			return text.rowWidth(params.expected, params.actual);
		case 'type':
			return text.invalidFieldType;
		case 'required':
			return text.requiredField;
		case 'invalidColor':
			return text.invalidColor;
		case 'conflictingNode':
			return text.conflictingNode(String(params.id));
		case 'relationTypeMismatch':
			return text.relationTypeMismatch;
		case 'duplicateRelation':
			return text.duplicateRelation;
		case 'undeclaredTarget':
			return text.undeclaredTarget(String(params.target));
	}
}
interface Session {
	graph: Graph;
	enqueue: (fn: () => Promise<void>) => void;
	signature?: string;
	rendered: boolean;
	/** The theme mode whose colors the canvas currently uses. */
	mode: string;
}

const DEFAULT_ZOOM_RANGE: readonly [number, number] = [0.25, 3];
function publishGraph(p: RelationGraphProps, graph: Graph | null) {
	const ref = p.graphRef;
	if (typeof ref === 'function') ref(graph);
	else if (ref) (ref as { current: Graph | null }).current = graph;
	if (graph) p.onGraphReady?.(graph);
}
function watchThemeMode(listener: () => void) {
	const observer = new MutationObserver(listener);
	observer.observe(document.body, { attributes: true, attributeFilter: ['theme-mode'] });
	return () => observer.disconnect();
}
const themeMode = () => document.body.getAttribute('theme-mode') ?? 'light';
/**
 * Display a controlled read-only relationship graph. Relation data is parsed at this boundary and data errors are shown
 * in the canvas; typed settings are trusted as given.
 */
export function RelationGraph(p: RelationGraphProps) {
	const parsed = useMemo(() => {
		try {
			return { model: normalizeRelationGraph(p.data) };
		} catch (e) {
			if (!(e instanceof RelationGraphDataError)) throw e;
			return { error: dataErrorMessage(e) };
		}
	}, [p.data]);
	const normalized = parsed.model;
	let modelKey: string | undefined;
	try {
		modelKey = JSON.stringify(normalized);
	} catch {
		// Non-JSON host values remain valid data; they simply cannot reuse the previous model by signature.
	}
	const stableModel = useRef<{ key?: string; model?: typeof normalized }>({ key: modelKey, model: normalized });
	if (modelKey === undefined || stableModel.current.key !== modelKey)
		stableModel.current = { key: modelKey, model: normalized };
	const model = stableModel.current.model;
	const mount = useRef<HTMLDivElement>(null),
		latest = useRef(p),
		modelRef = useRef(model);
	latest.current = p;
	modelRef.current = model;
	const [session, setSession] = useState<Session>(),
		[error, setError] = useState<string>(),
		[busy, setBusy] = useState(false),
		[term, setTerm] = useState(''),
		[miss, setMiss] = useState(false),
		[retry, setRetry] = useState(0);
	// A light/dark switch restyles the existing canvas from the new Semi tokens and keeps node positions.
	const mode = useSyncExternalStore(watchThemeMode, themeMode);
	const hasData = !!model?.nodes.length;
	const [min, max] = p.zoomRange ?? DEFAULT_ZOOM_RANGE;
	const draggable = p.nodeDraggable ?? true,
		straight = p.straightEdges ?? false;
	useEffect(() => {
		const el = mount.current;
		if (!hasData || !el) return;
		let stopped = false,
			graph: Graph | undefined,
			observer: ResizeObserver | undefined,
			queue = Promise.resolve();
		let start: { x: number; y: number } | undefined,
			moved = false;
		const down = (e: PointerEvent) => {
				start = { x: e.clientX, y: e.clientY };
				moved = false;
			},
			move = (e: PointerEvent) => {
				if (start && relationGraphPointerMoved(start, { x: e.clientX, y: e.clientY })) moved = true;
			};
		el.addEventListener('pointerdown', down);
		el.addEventListener('pointermove', move);
		setBusy(true);
		setError(undefined);
		const showError = (error: unknown) => {
			if (stopped) return;
			// Keep the first failure: later queued work on a broken canvas would only mask its cause.
			const message = error instanceof Error ? error.message || error.name : String(error);
			setError((current) => current ?? message);
			setBusy(false);
		};
		void loadRuntime()
			.then((api) => {
				if (stopped) return;
				const g = new api.Graph(
					createRelationGraphOptions({
						container: el,
						minZoom: min,
						maxZoom: max,
						nodeDraggable: draggable,
						straightEdges: straight,
						theme: readTheme(el),
						visual: latest.current.visual,
					}),
				);
				graph = g;
				g.on(api.NodeEvent.CLICK, (e: IElementEvent) => {
					const n = modelRef.current?.nodes.find((n) => relationGraphRendererNodeId(n.id) === e.target.id);
					if (n && !moved) latest.current.onSelectionChange?.({ id: n.id, type: 'node' });
				});
				g.on(api.EdgeEvent.CLICK, (e: IElementEvent) => {
					const r = modelRef.current?.relations.find((r) => relationGraphRendererRelationId(r.key) === e.target.id);
					if (r && !moved)
						latest.current.onSelectionChange?.(
							relationGraphSelectionForRelation(r, latest.current.selectionMode ?? 'node-and-relation'),
						);
				});
				g.on(api.CanvasEvent.CLICK, () => {
					if (!moved) latest.current.onSelectionChange?.(null);
				});
				observer = new ResizeObserver(() => g.resize());
				observer.observe(el);
				setSession({
					graph: g,
					rendered: false,
					mode: themeMode(),
					enqueue: (fn) => {
						queue = queue
							.then(async () => {
								if (!stopped) await fn();
							})
							.catch(showError);
					},
				});
			})
			.catch(showError);
		return () => {
			stopped = true;
			setSession(undefined);
			if (graph) publishGraph(latest.current, null);
			observer?.disconnect();
			el.removeEventListener('pointerdown', down);
			el.removeEventListener('pointermove', move);
			void queue.then(() => graph?.destroy());
		};
	}, [hasData, min, max, draggable, straight, retry, p.visual?.padding, p.visual?.parallelEdgeDistance]);
	const layout = p.layout ?? force,
		signature = JSON.stringify([model?.nodes.map((n) => n.id), model?.relations.map((r) => r.key), layout]);
	const { resolveNodeView, resolveRelationView, fitViewMinZoom } = p;
	const resolvedViews = useMemo(() => {
		if (!model) return {};
		try {
			const nodes = model.nodes.map((node) => resolveNodeView?.(node));
			const relations = model.relations.map((relation) => resolveRelationView?.(relation));
			return { nodes, relations, key: JSON.stringify([nodes, relations]) };
		} catch (error) {
			return { error: error instanceof Error ? error.message || error.name : String(error) };
		}
	}, [model, resolveNodeView, resolveRelationView]);
	const views = useRef(resolvedViews);
	views.current = resolvedViews;
	useEffect(() => {
		if (!session || !model || !mount.current) return;
		const container = mount.current;
		let stale = false;
		session.enqueue(async () => {
			if (stale) return;
			const currentViews = views.current;
			if (currentViews.error !== undefined) {
				setError(currentViews.error);
				setBusy(false);
				return;
			}
			const theme = readTheme(container);
			const nodeViews = new Map(model.nodes.map((node, index) => [node.id, currentViews.nodes?.[index]]));
			const relationViews = new Map(
				model.relations.map((relation, index) => [relation.key, currentViews.relations?.[index]]),
			);
			const data = relationGraphToG6Data(model, {
				theme,
				resolveNodeView: (node) => nodeViews.get(node.id),
				resolveRelationView: (relation) => relationViews.get(relation.key),
				visual: latest.current.visual,
			});
			const g = session.graph,
				changed = session.signature !== signature;
			if (session.mode !== mode) {
				const styles = createRelationGraphOptions({
					container,
					minZoom: min,
					maxZoom: max,
					nodeDraggable: draggable,
					straightEdges: straight,
					theme,
					visual: latest.current.visual,
				});
				g.setNode(styles.node!);
				g.setEdge(styles.edge!);
				session.mode = mode;
			}
			setError(undefined);
			setBusy(true);
			g.setLayout(relationGraphToG6Layout(latest.current.layout ?? force));
			if (!changed)
				for (const n of data.nodes) {
					const [x, y] = g.getElementPosition(n.id);
					n.style = { ...n.style, x, y };
				}
			g.setData(data);
			if (changed) {
				await g.render();
				session.signature = signature;
				if (!stale) {
					await fitRelationGraphView(g, fitViewMinZoom, latest.current.visual?.animationDuration);
					if (!session.rendered) {
						session.rendered = true;
						publishGraph(latest.current, g);
					}
				}
			} else await g.draw();
			if (!stale) {
				await applyRelationGraphSelection(g, model, latest.current.selected);
				setBusy(false);
			}
		});
		return () => {
			stale = true;
		};
	}, [
		session,
		model,
		signature,
		resolvedViews.key,
		resolvedViews.error,
		retry,
		fitViewMinZoom,
		mode,
		min,
		max,
		draggable,
		straight,
		p.visual?.cardSize,
		p.visual?.cardRadius,
		p.visual?.nodeFontSize,
		p.visual?.relationFontSize,
		p.visual?.animationDuration,
		p.visual?.padding,
		p.visual?.parallelEdgeDistance,
	]);
	useEffect(() => {
		if (!model || !session) return;
		session.enqueue(() => applyRelationGraphSelection(session.graph, model, p.selected));
	}, [session, model, p.selected]);
	const canvasKeys = (event: React.KeyboardEvent<HTMLDivElement>) => {
		if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
		const target = event.target as HTMLElement | null;
		if (target?.closest('input, textarea, select, [contenteditable="true"]')) return;
		if (event.key === 'Escape' && p.selected) {
			event.stopPropagation();
			latest.current.onSelectionChange?.(null);
			return;
		}
		if (!session) return;
		const animation = p.visual?.animationDuration;
		if (event.key === '+' || event.key === '=') session.enqueue(() => session.graph.zoomBy(1.2, false));
		else if (event.key === '-') session.enqueue(() => session.graph.zoomBy(0.8, false));
		else if (event.key === '0' || event.key.toLowerCase() === 'f')
			session.enqueue(() => fitRelationGraphView(session.graph, latest.current.fitViewMinZoom, animation));
		else return;
		event.preventDefault();
	};
	const search = () => {
		const q = term.trim().toLowerCase();
		if (!q) return;
		const matches =
			model?.nodes.filter((n) => n.name.toLowerCase().includes(q) || n.id.toLowerCase().includes(q)) ?? [];
		setMiss(!matches.length);
		if (!matches.length) return;
		const selected = p.selected;
		const i = selected?.type === 'node' ? matches.findIndex((n) => n.id === selected.id) : -1;
		const n = matches[(i + 1) % matches.length];
		p.onSelectionChange?.({ id: n.id, type: 'node' });
		session?.enqueue(() => session.graph.focusElement(relationGraphRendererNodeId(n.id), false));
	};
	const searchKeys = useImeSafeEnter<HTMLInputElement>(search);

	return (
		<GraphWorkspace
			className={p.className}
			style={p.style}
			tabIndex={0}
			role="region"
			aria-label={typeof p.title === 'string' ? p.title : text.graph}
			onKeyDown={canvasKeys}
			sidebarSize={p.sidebarSize}
			rightSidebar={
				p.inspector !== undefined ? (
					<GraphWorkspacePanelSection grow title={p.inspectorTitle ?? text.inspector}>
						{p.inspector}
					</GraphWorkspacePanelSection>
				) : undefined
			}
			toolbar={
				p.showToolbar === false ? undefined : (
					<GraphWorkspaceToolbar title={p.title ?? text.graph}>
						<Tag>
							{model?.nodes.length ?? 0} {text.nodes} · {model?.relations.length ?? 0} {text.relations}
						</Tag>
						<Input
							className="axc-graph-search"
							size="small"
							showClear
							prefix={<IconSearch aria-hidden />}
							aria-label={p.searchPlaceholder ?? text.search}
							placeholder={p.searchPlaceholder ?? text.search}
							value={term}
							onChange={(v) => {
								setTerm(v);
								setMiss(false);
							}}
							{...searchKeys}
						/>
						{miss && (
							<span role="status">
								<Tag color="orange">{text.noMatch}</Tag>
							</span>
						)}
						{p.toolbar}
					</GraphWorkspaceToolbar>
				)
			}
		>
			<GraphWorkspaceCanvas>
				<div className="axc-graph-mount" ref={mount} />
				{parsed.error !== undefined || (hasData && error !== undefined) ? (
					<GraphAlert
						title={parsed.error !== undefined ? text.invalidData : text.renderFailed}
						detail={parsed.error ?? error}
						onRetry={
							parsed.error === undefined && error !== undefined
								? () => {
										setError(undefined);
										setBusy(true);
										setRetry((value) => value + 1);
									}
								: undefined
						}
					/>
				) : !hasData ? (
					(p.empty ?? <Empty description={text.empty} />)
				) : (
					busy && <GraphBusy />
				)}
				{hasData && session && (
					<ButtonGroup className="axc-graph-controls">
						{(
							[
								['zoomIn', <IconPlus aria-hidden key="zoomIn" />, () => session.graph.zoomBy(1.2, false)],
								['zoomOut', <IconMinus aria-hidden key="zoomOut" />, () => session.graph.zoomBy(0.8, false)],
								[
									'fit',
									<IconExpand aria-hidden key="fit" />,
									() => fitRelationGraphView(session.graph, fitViewMinZoom, p.visual?.animationDuration),
								],
								[
									'layout',
									<IconRefresh aria-hidden key="layout" />,
									async () => {
										await session.graph.layout(relationGraphToG6Layout(layout));
										await fitRelationGraphView(session.graph, fitViewMinZoom, p.visual?.animationDuration);
									},
								],
							] as const
						).map(([name, icon, fn]) => (
							<Tooltip key={name} content={text[name]}>
								<Button
									size="small"
									className="axc-graph-control"
									icon={icon}
									aria-label={text[name]}
									onClick={() => session.enqueue(fn)}
								/>
							</Tooltip>
						))}
					</ButtonGroup>
				)}
			</GraphWorkspaceCanvas>
		</GraphWorkspace>
	);
}
