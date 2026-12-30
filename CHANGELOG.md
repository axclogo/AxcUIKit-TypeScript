# Changelog

## Unreleased

- **Fix: CodeEditor reconfiguration.** `CodeEditor` passed a new `basicSetup` object on every render, and react-codemirror reconfigures the whole view when that prop changes identity, so every parent re-render (each typed character in a controlled host) rebuilt the configuration. `basicSetup` is now memoized; only a real theme or read-only change reconfigures the view.

- **Breaking: report decisions.** `HostReportBranch.configuredDecision` and `HostExecutionReport.finalDecision` are `HostDecision { label, tone? }` instead of any JSON value. The label is shown as written in a wrapping pill, light green for `tone: 'success'` and neutral grey otherwise; UIKit never reads the label to choose a color. `ReportStatus` is no longer exported, and the strategy mode is a quiet grey label.
- **Report emphasis.** The host-selected branch has a primary outline, a thicker accent bar and an outlined 命中 tag, with no fill. Condition results are bordered chips that report operator results, not judgments: 满足 has a primary border and tint, 不满足 is neutral and 未执行 is dashed, never green or red; only a host failure is a solid red tag. Condition groups have a header strip.
- **Condition editor.** The group logic marker is outlined instead of filled. Nested groups share one opaque surface, so the marker hides the bracket line at every depth.
- **Eval peer.** `@axclogo/eval` `^0.6.0` is an optional peer dependency, because the Condition, Decision Plugins and Report declarations import its types. Development uses the published 0.6.0 package instead of a vendored tarball.

## 0.16.0 (2026-12-23)

- **Execution reports.** New `@axclogo/uikit/report` entry with `StrategyExecutionReport`, `ConditionReportView` and `PluginReportView`. It renders AxcEval `reportCondition`, `skipCondition` and `reportPlugin` results without evaluating conditions, selecting branches, invoking plugins or inventing durations. The host envelope owns strategy metadata, branch outcomes, configured/final decisions, optional branch descriptions, errors and timing; duplicate strategy or branch IDs and a `selectedBranchId` that names no branch throw `TypeError`. Reports support decisive-rule highlighting, status/skip filters, controlled collapse, exact JSON export, narrow-container reflow and dark mode. Report types are imported from the complete Eval package instead of duplicated.
- **Report reading.** Branches read `If 不满足 决策 <host decision> <host description>`. Decisions, descriptions, modes and errors are shown exactly as the host wrote them (a string as wrapping text, other JSON compactly); the report has no business vocabulary, decision colors or `action` / `code` / `message` parsing. Rules are numbered sentences (`#1 启用 active 的值 false 等于 true 不满足`) whose numbers survive filtering; skipped rules read as their configured condition and give the skip reason in a keyboard- and touch-reachable tooltip. Groups are bordered blocks headed 全部满足 / 任一满足 / 不全满足 / 都不满足. Value chips wrap and keep every JSON value distinct (`"0"` vs `0`, `["x"]` vs `x`). Views are named `region` / `group` landmarks, disclosures reference their content, and decisive rules are announced. Execution ID, timing and the serialized envelope are confined to one collapsed 技术详情 section.
- **Condition editor layout.** Each group draws a blue left bracket whose marker writes its logic vertically in two characters (全部 / 任一 / 不全 / 都不; the menu and hover title keep 全部满足 / 任一满足 / 不全满足 / 都不满足), so the bracket column is 36px wide. The marker is a Semi Select with a custom trigger; read-only and disabled editors show it in a quiet locked style, and an invalid draft logic shows 无效 with the stored value in its title; rules and nested groups hang off it, nested groups are dashed blocks, and the add / delete actions sit below the rules. An empty group is a single row of its logic marker, the empty-group `*` and the add buttons.
- **Eval 0.5 upgrade.** The development dependency is the complete source-built npm package, including bundler, web, Node, operator and report artifacts. Condition and plugin executors expose `conditionFields` / `pluginFields`; `createPluginEvaluator` adapts the runtime module. Evidence uses `succeeded` / `failed`, plugin replies use `ok` / `failed`, and the editor's display path uses `runPluginReport` / `reportPlugin` with optional rich `renderReport`. UIKit's editor catalog helper is renamed `pluginConditionFields` to avoid colliding with Eval's field query. Removed legacy decision APIs remain absent; there is no persisted legacy plan format in this repository to migrate.

## 0.15.0 (2026-12-23)

- **Condition results.** `ConditionSimulationResult` displays an externally produced `@axclogo/eval` simulation without evaluating it. It shares the simulator's outcome, decisive-rule and short-circuit trace renderer, adds record left/right values and pre/post-negation group results, and throws `TypeError` when result paths or node metadata do not match the condition.
- **Host issues.** `ConditionEditor`, `ConditionAssist` and `PluginDecisionEditor` accept `additionalIssues` using the shared `{ code, path, params, message? }` shape. Condition paths are relative to the condition root; plugin paths are relative to the complete plan, including `precondition` and `postcondition`. Issues annotate the matching field, operator, value source, value, referenced field or group, fall back to the nearest visible ancestor, and never change the edited value. `Issue.message` supplies optional host display text; otherwise built-in codes use Chinese messages and unknown codes display their code.
- **Plugin configuration mode.** `PluginDecisionEditor` accepts `allowExecution={false}` to hide direct tests, sample selection and decision simulation, abort pending execution and prevent every browser `plugin.execute` call. Configuration, output mappings, pre/post conditions and validation remain editable. `samples` is optional in this mode, `requireTest` does not block configuration-only saving, and the Save button remains present only when `onSave` is supplied.
- **Review hardening.** External condition results now validate group aggregation, short-circuit structure and the exact decisive-rule set; incomplete built-in host issues fall back to their code instead of crashing. Plan-level issue markers are keyboard focusable and reserve space so they do not cover controls. Table resize handles are keyboard operable, expose separator semantics, provide a 24px hit area and roll back draft widths on pointer cancellation.

## 0.14.0 (2026-12-22)

- **Fixes.** Semi icons inside UIKit components are `aria-hidden`, so accessible names are the Chinese labels instead of "search 搜索" or "plus 添加条件". A table that switches between plain and virtual rows remounts its Semi Table, which otherwise renders one frame of table rows inside the virtual layout. Chat Markdown passes its raw-HTML plugin as a unified preset, which Semi MarkdownRender's prop check accepts. The graph demo legend uses Semi Tag colors; the unused package legend styles are removed. **Breaking:** a JSON editor file field is one host control in every state. `renderFileInput` now also renders read-only fields, with `FileInputProps.readOnly: true` (before, the editor never called it read-only, never set `readOnly`, and showed only the stored reference or `getFileName` text, so hosts could not show a download or preview). `getFileName` is removed: the host shows the name, link or preview itself, and decides what a missing file looks like.
- **Table fixes.** Column widths now update the real Semi colgroup without remounting the table, including controlled widths, selection widths and action widths. Virtual tables fill wide containers and keep narrow-table horizontal scrolling inside the table body; a non-fixed filler column prevents fixed columns from stretching. Fill-height observers rebind when their frame changes, `DataAnalysisTable` forwards `tableProps`, and virtual `fillHeight` accepts an explicit `height` override. Public native layout helpers expose the default selection width, action width calculation and content/scroll/filler measurements. Browser resize regressions cover geometry and preserve tree expansion, selection, CRUD focus and analysis search drafts.
- **Gates.** The boundary check rejects a Semi icon without `aria-hidden`. The browser style check also runs its fixture with React in development mode and fails on any React warning caused by UIKit, and on any Semi icon that exposes its English name.

- **Fixes.** GraphWorkbench draws edges in read-only mode. `GraphNodeShell` rendered its handles only for connectable nodes, and React Flow draws an edge only between handles, so a read-only canvas showed nodes without any edges. The handles are now always rendered; in read-only they are hidden, non-connectable edge anchors, so read-only edges follow the same route as in edit mode.

## 0.13.0 (2026-12-14)

- **Fixes.** DataCrudTable and DataTreeTable consume their composed props (search, filters, toolbar, tree expansion and the rest) at the component boundary: the table body receives only table props, so React no longer warns about unknown DOM attributes, and native attributes and `frameProps` apply once, to the composed root. The Chat host setup lists `@axclogo/uikit/code-editor/styles.css`, which Markdown code fences need for the `CodeBlock` frame. `llms.txt` no longer names the removed `DataTable`.
- **Gates.** `npm run check` runs `scripts/check-docs.mjs`: each package README lists the stylesheet of every package whose components it renders, traced from the source, and the shipped docs name only current exports.

## 0.12.0 (2026-12-10)

Breaking release. Removed and renamed APIs have no aliases.

- **Removed and renamed exports.**
  - Condition drops the `Axc` prefix: `AxcCondition` → `ConditionEditor` (`AxcConditionProps` → `ConditionEditorProps`), `AxcConditionAssist` → `ConditionAssist`, `AxcConditionSimulator` → `ConditionSimulator`, `AxcAssistAction` → `AssistAction`, `AxcAssistRequest`/`AxcAssistResult`/`AxcAssistTransport` → `AssistRequest`/`AssistResult`/`AssistTransport`, `AxcModelOption` → `ModelOption`, `AxcDecisiveRule` → `DecisiveRule`, `AxcRule` → `ConditionRule`, `AxcSchema` → `ConditionSchema`, `AxcExpectedType` → `ConditionExpectedType`, `AxcIssue`/`AxcIssueCode`/`AxcIssueParams` → `ConditionIssue`/`ConditionIssueCode`/`ConditionIssueParams`, `AxcValidationError` → `ConditionValidationError`, `AxcPath` → `IssuePath`, and every other `AxcCondition*` type → `Condition*` (`ConditionValue`, `ConditionCatalog`, `ConditionOptions`, `ConditionSample`, `ConditionSimulation`, `ConditionSimulationExecutor`, `ConditionEvidence` and the `Condition*Trace` types).
  - JSON Editor: `JsonObjectEditor` → `JsonEditor` (`JsonObjectEditorProps`/`JsonObjectEditorMode` → `JsonEditorProps`/`JsonEditorMode`), `ParamObjectEditor` → `JsonTreeEditor` (`ParamObjectEditorProps` → `JsonTreeEditorProps`), `JsonPath` → `IssuePath`.
  - Table: `DataTable`/`DataTableProps` → `BaseTable`/`BaseTableProps`; `DataColumn` and `CellFormatting` → `TableColumn` with `render`; `CrudMove` → `TableDrop`; `TreeMove` → `TreeDrop`.
  - Graph workbench: `ControlConditionNodeEditor` → `GraphNodeEditor` (`…Props` likewise); `GraphWorkbenchMode` → the boolean `readOnly`; `GraphWorkbenchRightSidebarToolbar` is removed.
  - Chat: `ChatApprovalOption` and `ChatChoiceOption` → `ChoiceOption`; `ChatMarkdownLinkProps` and `ChatProtocolLinkProps` → `ChatLinkProps`; `parseChatMessages` returns the messages and throws `ChatValidationError` (with `issues`) instead of returning `ChatParseResult`.
  - Decision plugins: `registerDecisionPlugins` → `indexDecisionPlugins`; `PluginJson`/`PluginConfig` → `JsonValue`/`JsonObject` from `@axclogo/uikit/json-editor`.
  - The `@axclogo/uikit/testing` entry is removed. `@axclogo/uikit/shared` (`UIKitError`, `Issue`, `IssuePath`) and `@axclogo/uikit/code-editor/styles.css` are new entries.
- **Style contract.** UIKit owns component design. The only supported style adjustments are a short public list of `--axc-<component>-*` variables per component (`scripts/style-contract.mjs`: frame radius, border, background and accent colors, and a few key sizes such as table header heights, the chat column width and the graph height and node width) plus the Semi theme. Their defaults are `var()` fallbacks, so a value set on the component, an ancestor or `:root` applies. All other stylesheet values, including the former per-element geometry variables, are internal. Drawer, Feedback and List have no style variables; their widths and spacing come from props (`width`, `widths`, `style`, `bodyStyle`). The boundary check enforces the contract, each README's "Style variables" table is generated and checked, and `npm run test:style-browser` verifies the variables on real components in Chrome.
- **Root props and pass-through.** Rendered components accept `className`, `style` and native HTML attributes on their root and forward a ref or typed handle. Dialog passes unowned Semi Modal props through (`DialogOwnedModalProps` lists the owned ones); FormDialog accepts every Dialog prop plus `formProps` for Semi Form layout; FormRow forwards native attributes; Table takes `tableProps`; GraphWorkbench takes React Flow props and children; RelationGraph views take a G6 `style`. Dialog and Drawer keep Semi's targets: `className` on the overlay wrapper, `style` on the panel. DataCrudTable, DataTreeTable and DataAnalysisTable apply the host `className` to their root, and composed table `title` accepts any React node.
- **Vocabulary.** Shared structured issues live in `@axclogo/uikit/shared`; the `Axc*` prefix is removed; `open`, `readOnly`, `wrap`, `sidebarSize`, `dataType`, `options`, `queue` and `done` are used consistently; duplicate option and status types are removed. Table presentation props are consolidated into one column, toolbar, drag and density contract. Graph data, layout, visual options and instance access center on host-owned data; `GraphWorkbenchRightSidebarToolbar` and `layout.snapToGrid` are removed (React Flow's `snapToGrid`/`snapGrid` round automatic layout); RelationGraph adds `style` and `visual.cardRadius`; the `compact` workbench node is 180px wide.
- **Table migration.** `DataTable` is removed; use `BaseTable`. `DataColumn`, `CellFormatting`, `type`, `formatter`, `formatters` and `types` are replaced by `TableColumn.render`. `emptyDescription` → `empty`, `refreshLoading` → `loading`, `tableClassName` → `className`. Analysis `enable*` switches → `features.*` (`enableRowHeight` → `features.density`); `AnalysisConfig.rowHeight` → `AnalysisConfig.density`. `toolbarLeft`, `toolbarRight`, `primaryActions` and `searchBefore` are removed: `toolbarStart` renders before search and `toolbarEnd` is the single trailing slot. Tree and CRUD `dragDrop`/`dragSort`/`onMove` → `rowDragDrop`/`onDrop`; `CrudMove` and `TreeMove` → `TableDrop` and `TreeDrop` without computed `nextIndex`, `nextParentKey` or `nextDepth`. Omit `selection` or `rowDragDrop` instead of `enabled: false`. Tree locations drop the `key`, `node` and `nodeIndex` aliases of `rowKey`, `row` and `rowIndex`.
- **Trusted props.** Components no longer re-check at runtime what TypeScript guarantees: unknown densities, drop positions, filter and field types, drawer sizes, relation layouts and directions, exclusive selection, expansion and row-source props, color formats and numeric presentation options. DiffViewer content (`before`/`after`, `hunks` or `binary`), LogViewer source (`text` or `lines`) and sizing (`height` or `autoGrow`), table sizing (`TableSizing`: `virtualized` needs a pixel `height` or `fillHeight`; grouped rows are never virtualized) and icon-only table actions (`TableAction` requires `icon`) are discriminated unions instead of runtime checks. Table `onActionError` is optional: failures without it are shown with `notify.error`, as everywhere else in UIKit. `TypeError` remains only for configuration types cannot express, such as duplicate keys or references to missing columns, fields or actors.
- **Fixes.** The plugin parameter grid lost its action column width during the variable migration, and the table drop indicator lost its accent color; both are restored. The JSON editor type column shows the value type of option fields and 文件 for file fields instead of leaving them blank. The table sort direction select has its own accessible name. Semi Select ignores `aria-label`, so every UIKit select (condition rules, table toolbar, color rules, CRUD filters, plugin editors, JSON editor) now names itself and its search input through `aria-labelledby`; CRUD number ranges name their bounds; chat prompt reason and answer inputs are named; Dialog buttons are named by their visible text instead of Semi's English "confirm"/"cancel". Drawer names its panel after the title, moves focus to the title on open, keeps Tab inside the panel and returns focus on close. Icon-only table actions render as square Semi icon buttons (the action column width was estimated for them). The chat composer keeps the send button and its mode menu on one line, and part headers wrap long titles and tags instead of overlapping. Package rules that lay out Semi controls are scoped so they hold whether the host loads Semi CSS before or after the package.
- **Motion and system settings.** Only light and dark mode follow the host. Components no longer read `prefers-reduced-motion` or `forced-colors`: transitions, the streaming caret and graph viewport animation run the same on every system. The host chooses motion through props: Drawer `animation` (`slide` or `fade`), RelationGraph `visual.animationDuration` (0 moves at once) and Semi `motion` on Dialog. The boundary check rejects sources that read these system settings.
- **Gates.** `npm run api:check` fails on any undocumented public export or member and on API Extractor warnings, and every public member has English JSDoc. CI runs `npm run test:browser` (composer, graph, style variables and stylesheet order independence) and checks every published entry. Test-only geometry helpers, the empty overlay stylesheet, host-specific schemas and acceptance screenshots are removed from the package.

## 0.11.4 (2026-12-10)

- Table density now controls header height, headers stay single-line on a raised Semi surface, tables use visible grid lines, and selection controls keep a visible boundary.

## 0.11.3 (2026-12-09)

- Drawer slide and fade animations no longer follow the operating system's reduced-motion setting.

## 0.11.0

Skipped; no release was published.

## 0.11.1 (Unreleased, folded into 0.11.2)

- Tables add grouped row sources, row class/style context, column wrapping/tooltips/classes, action themes, visible tree range selection, named tree expansion columns and asynchronous `defaultExpandAll`.
- Table composition adds `fillHeight` measurement for virtualized bodies, custom action/empty labels, CRUD header/toolbar/notice slots, single-date and enabled filters, retained empty filter values and pagination total labels.
- Analysis tables add independent feature switches, separate sort controls, refresh loading, presentation props and host-defined color palettes while preserving the existing condition-based color-rule contract.

## 0.11.2 (2026-12-09)

- JSON Editor accepts `minimum`, `maximum`, `minItems` and `maxItems` in converted schemas and field metadata, displays them beside fields, and reports invalid numeric and array-length drafts without changing complete-JSON callback behavior.
- JSON Schema conversion now resolves local `$defs`/`$ref` and `$anchor` references, merges nullable and object `anyOf`/`oneOf`/`allOf` forms conservatively, supports const options and type arrays, and preserves validation-only constraints, `not` and `discriminator` as visible description notes while retaining exact-path rejection for unsupported keywords. Enum/const-implied types now participate in branch applicability and intersection, so inert branch keywords are ignored and impossible options are omitted.
- Add `@axclogo/uikit/testing` with deterministic virtual-list geometry helpers, plus host-integration browser and Vite build checks.
- Chat completes host integration with composer labels/placeholders, named choice prompts, actor/message name visibility, document-scoped Markdown references and accessible part/tool metadata.

## 0.10.0 (2026-12-08)

- Add `@axclogo/uikit/overlay` as the shared depth-aware topmost-overlay Escape and focus-restoration base for Drawer, Dialog and the new ImagePreview wrapper; nested overlays sort above ancestors, same-depth overlays use activation order, one Escape closes only the top layer, and a layer with `closeOnEsc={false}` consumes the key without reaching lower layers.

- ChatQueue accepts host-defined status strings and `statusLabel`, plus typed per-item `capabilities` for reorder, edit, remove, retry, steer and recall. Omitted capabilities retain built-in defaults; running items expose no item actions.

- ChatMarkdown and ChatThread add explicit `protocolLinks` components for host-validated business actions, without relaxing default safe links or artifact URLs.

- DiffViewer and `diffLines` preserve terminal newlines in text comparisons and hunk no-newline markers; a final-newline-only change now produces a hunk instead of disappearing. LF/CRLF remain equivalent. `wordWrap` enables long-line wrapping.

- Virtualized tables measure real row heights through Semi's public row component and variable-size list API, preserving virtualization, wrapped content, fixed columns and header alignment.

- Feedback adds a public `ImagePreview` wrapper and re-exports `OverlayDepthProvider`, `useOverlayEscape` and `OverlayEscape` from `@axclogo/uikit/overlay`; the shared implementation no longer belongs to Feedback, and Drawer depends on Overlay directly.

- Table inline and batch confirmations use Dialog, await asynchronous actions and remain open after failures for explicit retry, matching overflow actions.

- Drawer adds `contentLayout="fill"` for bounded content with host-managed scrolling; document scrolling remains the default.

## 0.9.0 (2026-12-05)

- Preserve a distinct composer focus outline in system forced-colors mode; ordinary light/dark focus styling stays unchanged.
- Keep long attachment names within the composer, with the full name available on hover or keyboard focus, and wrap queue actions on narrow screens so editing, recall and removal remain reachable.

- Add complete, thread-scoped composer draft snapshots and atomic replacement with optional thread/revision checks; preserve uploaded and local attachments, release replaced upload previews and prevent stale sends from clearing newer content. Add the independent pending queue `recall(item)` action without changing inline `edit` semantics.
- Keep notify action toasts on the original success/info/warning/error durations (2/3/4/5 seconds), with close buttons and asynchronous action feedback.
- Document the reproduced Semi 2.79 development StrictMode initial-open/conditional-mount Portal limitation and the verified public visible-prop usage, without patching dependencies.
- Reveal renamed tools' original names in a tooltip on header hover and keyboard focus, including collapsed calls.

- Fix extra keyboard stops around condition, plugin, chat queue and table action controls. Keep validation hints mounted and visible while either the pointer or focus remains inside, including errors that appear after the first render.
- Preserve VirtualList's measurement cache across scrolling and unrelated renders, while invalidating keys for reordered or replaced data. Defer full-log ANSI stripping until copy or download, and stop countdown updates for answered or expired chat prompts. No public APIs change.
- Fix FormDialog field wrappers becoming extra keyboard tab stops through Semi Tooltip. Preserve focus on the actual controls, keep validation tooltips open while focus moves within a field, and provide persistent accessible error targets for Semi's aria-errormessage links without adding layout height. No public APIs change.

## 0.8.0 (2026-12-04)

- Refine component surfaces within Semi: quieter headers in JSON, plugin, graph, diff, log and code views; recessed condition groups; clearer JSON labels and log line numbers; aligned chat messages and prompts, visible keyboard focus and reduced-motion handling.
- Keep dense editors usable in narrow host containers: condition rows reflow, JSON and plugin grids scroll locally, table tools wrap without overlap, and chat composer actions retain their own row when needed. Dialogs stay within the viewport and multi-column forms stack in narrow bodies; drawer titles wrap instead of losing content. No public APIs or data protocols change.

## 0.7.0 (2026-12-03)

0.7.0 is a breaking release throughout. Removed and renamed APIs have no aliases, deprecated paths or compatibility shims; each export has one import path. Migrate by following the entries below.

- Test setup: resolve Semi's ESM wrappers through data URLs so the shared DOM setup remains compatible with the Node 22.18 TypeScript loader. Explicit asynchronous assertion messages also avoid Node 22.18 repeatedly parsing transformed test source during retries.

- Decision plugins: the HTTP JSON body is edited in the JSON editor (parameter tree and source, loaded lazily) instead of a text area. An empty body shows 添加 and the editor opens on `{}`; tree edits are stored as two-space JSON text, so `body` stays a string. Hosts also import `@axclogo/uikit/json-editor/styles.css`. Query parameter, header and output lists become tables laid out like the JSON editor tree, with the add action in the header and a remove action on every line; outputs read name, type, JSONPath.
- Chat: a pending prompt's outline and its countdown are one 2 px outline over the card border that recedes counterclockwise from the top-left corner (primary, then warning and danger) and is gone at zero; the top `Progress` bar and the halo are removed. The artifact summary and links sit under the title, aligned past the file icon, instead of flush with the card edge.

- Chat: the composer passes `placeholder` and `inputLabel` (its input is named 消息 by default) and no longer shows Semi's borderless text area frame inside its own. Approval and question cards are regions named by their title (`data-prompt-id`). Escape cancels an in-message edit (not while composing). Content blocks carry `data-part-id`, tool groups `data-part-group`. An opened tool call shows its raw `toolName` when `toolLabel` or `title` renames it. `showActorName(message, previous)` hides the sender name per message. Markdown resolves link reference definitions across blocks.
- Graph removes `GraphWorkbenchEditor`, `GraphWorkbenchEditorSection` and their props types, which only renamed `GraphWorkspaceInspector` and `GraphWorkspaceInspectorSection`. Table and graph no longer re-export the condition types (`AxcConditionValue`, `AxcRule`, `ConditionField` and the rest); import them from `@axclogo/uikit/condition`.
- Graph splits by engine. `RelationGraph` moves to `@axclogo/uikit/graph/relation` (needs `@antv/g6`) and `GraphWorkbench`, `GraphNodeShell`, the editor components and their types to `@axclogo/uikit/graph/workbench` (needs `@xyflow/react` and `@dagrejs/dagre`). `@axclogo/uikit/graph` keeps the engine-free workspace primitives and relation parser. Bundlers resolve dynamic imports too, so the shared entry used to require all engines even for a relation graph; the build check now walks every chunk of each entry.
- Feedback: `Dialog` adds `closeOnly` (one 关闭 button, `closeText`); `DialogProps` is now `ConfirmDialogProps | CloseOnlyDialogProps`. `notify.*` accepts `{ action: { text, onClick } }` for one button such as 撤销, with a close button and at least 6 s. Drawer adds `subtitle`.
- Chat: `ChatThread` adds `composerRef` (`ChatComposerHandle` with `setText`, `insertText`, `focus`) and `slots.composerTools` for host controls in the input bar (`ChatComposer` takes `ref` and `tools`). Approval prompts take `approveOptions` for scoped approval such as 本 Agent / 本会话; `ChatRespondAnswer` becomes `{ approved: true, option?, reason? } | { approved: false, reason? } | { answer }`.
- Shared interactions: `@axclogo/uikit/feedback` exports `useAsyncAction` and `useImeSafeEnter`, and every component uses them for host callbacks (loading, no double run, failures to `onError` or `notify.error`) and Enter handling (never during IME composition; the table and graph searches and the color-rule input were not IME safe before). `notify.error` accepts any thrown value. Chat and Log Viewer share the list's 回到底部 follow button; **breaking:** `VirtualList` drops `latestLabel`. Table overflow confirmations use the feedback `Dialog` instead of `Modal.confirm`, and a refresh failure without `onActionError` shows a toast instead of an unhandled rejection.
- Chat: Markdown renders through Semi `MarkdownRender` (`format="md"`, tables as Semi `Table`, fences as `CodeBlock`), dropping the `react-markdown` and `remark-gfm` dependencies. Reasoning, tool calls and groups always start collapsed and render as quiet rows without borders, colored bars or a gradient; finished parts show no status tag. The assistant answer is plain text and only the user's message sits in a soft bubble. Pending approval and question cards stand out with a primary outline; prompts accept `createdAt`/`expiresAt` for a countdown bar and seconds tag, after which the card stops taking answers. `ChatThread` adds `loadArtifact`: artifact cards offer 预览, which opens the text in a `Drawer` (Markdown for markdown artifacts).
- Visual overhaul on one 4/8/12/16 px spacing scale with Semi radius tokens: every component draws its own bordered frame with a header bar (Table, Diff, Log Viewer, Code Editor, Graph, Condition, Decision Plugins, JSON Editor, List). Chat uses a framed thread with message bubbles, part cards, a composer box and a queue strip whose items open in a Popover. Drawer content and footer get padded wrappers. The analysis table toolbar keeps search and filter on the left and density with icon-only 列设置, 填色规则 and 刷新 buttons (tooltips and accessible names) on the right in one row. `LogViewer` adds `title` for the start of its header bar.
- Add `@axclogo/uikit/chat`: `ChatThread`, `ChatComposer` and `ChatQueue` on a React-free core (`@axclogo/uikit/chat/core`: message, part, prompt, queue and event types, strict `parseChatMessages`, immutable `applyChatEvent` that throws on unknown ids, `safeHref` and usage/duration formatters). The thread is virtualized with bottom following, per-thread scroll restore and `role="log"`; it renders text, reasoning (auto-collapsing), tool calls (consecutive calls grouped with failed and running ones surfaced), artifacts, notices and errors, approval and question prompts with a `renderPromptDetail` slot, message actions gated by flags and callbacks, edit with a confirmed impact preview, and usage. The composer handles IME composition, Enter/Shift+Enter, send modes, stop, attachments (picker, drop, paste; previews revoked once; cancellable uploads with per-file failures), stable `requestId`s and per-thread drafts. `@axclogo/uikit/chat/markdown` renders streamed Markdown (remend, GFM, memoized blocks, CodeBlock fences, safe links) and closed Mermaid diagrams through the optional `mermaid` peer, loaded lazily.
- Add `@axclogo/uikit/diff` (`DiffViewer` on CodeMirror merge views; `diff/core` with `parseUnifiedDiff`, `diffLines` and `diffStats`), `@axclogo/uikit/log-viewer` (`LogViewer` with ANSI colors, follow, wrap, `maxLines`, copy and download; `log-viewer/core` with `parseAnsi`, `splitLines` and `trimLines`) and `@axclogo/uikit/list` (`VirtualList` with follow and `restoreKey`, `SortableList` with drag and keyboard reordering). Table column settings use `SortableList`; hosts also import `@axclogo/uikit/list/styles.css`.
- Code Editor adds `CodeBlock` (read-only code with a language label and copy) and exports `semiHighlight`. Feedback adds `CopyButton` and `Dialog` `okType`, `okText` and `cancelText`. JSON Editor adds `advanced` fields shown in a collapsed 高级配置（N） section, with the `invalid_advanced_field` configuration issue.
- New runtime dependencies: `@tanstack/virtual-core`, `@codemirror/merge`, `@codemirror/state`, `@codemirror/view` and `remend`; `mermaid` is an optional peer.
- Add `@axclogo/uikit/feedback`: `Dialog` (Semi Modal with 取消/确定, small/medium/large widths and promise-aware confirm), `FormDialog` with `FormDialog.Row` for 2–3 related fields per row (width follows the widest row; required fields show a red `*` before the label and errors turn the control red with a tooltip instead of a message row) and `notify` toasts with fixed durations, shown on a new Feedback gallery page. Table dialogs use `Dialog`; hosts also import `@axclogo/uikit/feedback/styles.css`. The analysis density control is a Select.
- Condition groups show their logic in one Select: 全部满足, 任一满足, 不全满足 and 都不满足 map to `combinator` and `not` (the stored protocol is unchanged; `allowNot={false}` offers only the first two). Negated groups are no longer coloured, so red only marks problems. `object` fields offer only 为空 and 不为空, matching the AxcEval operator table.
- Condition adds `containsAny` (包含任一) and `containsAll` (包含全部) for string and free-text array fields; every built-in operator list matches the `@axclogo/eval@0.4.0` operator table (`operators.json`), and tests compare them and run the real evaluator through a pinned development dependency. Negated groups use a calm border and a faint tint so their controls no longer look invalid.
- A tree row action click no longer toggles the row's expansion, and RelationGraph keeps the first render error in its alert instead of replacing it with a follow-up failure.
- Every package's tests cover at least 90% of its source lines, branches and functions, enforced per package next to the stricter core gates.
- Relation graph data keeps ids, names and relation types exactly as provided instead of trimming them; whitespace-only values are still rejected.
- JSON Editor removes `disabledKeys` and `onDisabledKeysChange` with the property enable switch, and `schemaMode`, which no longer changed the rendering. Every tree row has the same height and the add and delete actions sit in fixed, aligned slots.
- Code Editor shows read-only content as a code block (no gutter, fold markers or active line; fill background, padding, content height). Drawer adds `animation` (`'slide'`, the default, or `'fade'`) with an ease-out curve and no longer depends on the reduced-motion preference.
- every component renders Semi UI. `@douyinfe/semi-ui` and `@douyinfe/semi-icons` `^2.79.0` are peer dependencies (developed and tested on 2.79.0), and React support is now 18.3 only because Semi UI 2.79.0 does not run on React 19. The host loads Semi CSS, provides any `LocaleProvider` and switches dark mode with `body[theme-mode="dark"]`; package stylesheets only lay out their own classes with Semi tokens, and a boundary check rejects `.semi-*` overrides, `!important`, hard-coded colors, global selectors and Semi CSS imports. Component entries need a bundler; the React-free `core` entries still load in plain Node.
- remove control replacement and language packs. Condition removes `AxcUIProvider`, `AxcUIProviderProps`, `useAxcLocale`, `AxcUIComponents`, every `Axc*Props` control type, `en`, `zhCN`, `AxcLocale` and `AxcAssistPromptContext`; `formatIssue(issue)` and `conditionAssistRequest` take no locale. JSON Editor removes `JsonEditorProvider(+Props)`, `en`, `zhCN`, `JsonEditorLocale`, the slot types and the `SourceEditorProps` re-export. Table removes `TableUIProvider`, `TableControls`, `TableControl`, `TableUIProviderProps`, `en`, `zhCN` and `Locale`. Graph removes its `locale` props and `Locale`, `en` and `zhCN`; Drawer removes `en` and `zhCN`; decision plugins remove the `language` and `theme` props. All UI text is Chinese.
- Errors and required markers never add height: a required field or a rule with a problem shows a red `*` on the left, and the invalid control uses `validateStatus="error"` with its message in a Tooltip. Editors, rows and toolbars use small controls.
- Condition uses filterable Selects (no separate search box), `Input` with `inputMode="decimal"` that keeps number drafts, `TagInput` word lists with line-split paste, `DatePicker`, a provider → model `Cascader` for AI assistance and borderless small buttons. A negated group is a padded block with a danger border and tint. "Add group" is hidden at the depth limit.
- JSON Editor shows one aligned grid (name, type, value, actions) with a `RadioGroup type="button"` mode switch. File fields use the typed `renderFileInput` prop (optional `getFileName` for read-only names); a file field without it throws `JsonConfigurationError` with the renamed code `missing_file_input` and params `{ prop: 'renderFileInput' }` (was `missing_file_slot` with `{ slot: 'FileInput' }`). Source mode lazy-loads `@axclogo/uikit/json-editor/codemirror`. A new parameter shows only its key input.
- tables render through Semi `Table` (selection with cross-page keys, fixed and resizable columns, tree data, virtualization, Empty, Spin, Pagination). `BaseTableProps` drops `groups` and `fillHeight`; `TablePagination` uses Semi's pagination props; `onActionError` is an explicit prop; `actionOverflow` moves extra row actions into a Dropdown; CRUD filters add boolean, number, number range, text and date range types. `@tanstack/virtual-core` is no longer a dependency. Density defaults to compact. Analysis fields add `searchable` and `group`, the config adds optional `searchField`, and a search scope `Cascader` joins the keyword box; `onSearch` receives the scope. `toolbarStart` and `searchBefore`, which were declared but never rendered, now render at the start of the toolbar.
- analysis color rules store a single-level `condition` (`AxcConditionValue` with `=`, `!=` and `contains`) instead of `field`, `operator` and `value`, evaluated in first-match order by the core `matchesColorCondition`.
- Drawer wraps Semi `SideSheet` with `small`, `medium`, `large` and `full` widths (`widths` overrides them), `closeOnEsc`, `maskClosable`, a separately scrolling body and Esc closing only the top drawer. Code Editor takes its frame, gutter, selection, cursor, active line and syntax colors from Semi tokens when no `theme` is given and adds `autoGrow`, `minHeight` and `maxHeight`. Graph canvases read Semi tokens and follow dark mode; RelationGraph restyles in place on a theme switch, keeping node positions.
- remove `AxcDecision`, `AxcDecisionAssist` and the decision-plan protocol (`emptyDecision`, `validateDecision(Plan)`, `parseDecision(Plan)`, `decisionPlan`, `decisionFields`, `decisionSchema`, `decisionResultSchema`, `decisionRequest`, `parseDecisionOutput`, `decisionAssistRequest`, `parseDecisionResult` and their types), with the `outputName` and `enumOptions` issue codes and the `decisionAssist`/`decisionRun` prompts. AI and other runtime decisions use `@axclogo/uikit/decision-plugins`, which reuses `AxcCondition` for its pre- and postconditions.
- Add the explicit `decision-plugins` entry: optional precondition, five built-in plugins (AI, model, JavaScript, HTTP, script), mandatory postcondition, JSONPath output mapping and real/sample simulation through Eval 0.4. The editor binds every enabled identifier-named catalog field as `input.<name>`. Plugin execution failures stay visible with their original cause, and HTTP configuration changes invalidate the required test.
- Export generic `AxcAssistAction` for developer-enabled drafting in built-in and custom plugins. Drafts require explicit adoption; changing the transport cancels stale responses.
- Add flat, tree, analysis and CRUD tables with explicit row keys; validated relation records, the G6 relation viewer, a shared graph workspace and a controlled React Flow editor with Dagre layout (graph engines are optional peers); Drawer and Code Editor; explicit table and graph component, core and CSS subpaths with TypeScript API references; and a local interactive gallery for every component.

## 0.6.2

- Activate token-free npm publication through the verified GitHub Actions Trusted Publisher.

## 0.6.1

- Publish the package as `@axclogo/uikit` and use `@axclogo/eval` for the optional WebAssembly executor.
- Add `AxcConditionSimulator`, a controlled sample picker and execution-trace view for the `@axclogo/eval` `simulateCondition` export. It shows the final result, decisive rules, negated groups, short-circuit positions and skipped nodes without implementing evaluation inside UIKit.
- Add typed simulation, trace and optional evidence callback contracts. Evaluator failures remain visible and are forwarded unchanged; stale results disappear when their condition, catalog, executor or selected record changes. UIKit does not retain records, results or evidence.
- Document the integration boundary and add English/Chinese simulator copy. Sample ids are explicit, non-empty and unique; invalid sample configuration throws instead of selecting a guessed record.
- Publish public releases through npm Trusted Publisher with workflow-bound OIDC and automatic provenance. Release jobs contain no npm token or token fallback, reject an uninitialized package explicitly and test every Registry decision path.
- Remove application-specific integration notes from public architecture documentation and align npm, LLM and component guidance with the published package contract.
- Document `@axclogo/eval` as the optional npm-installed WebAssembly executor for condition simulation.

## 0.5.0

- Separate public editor entry points, shared draft state, and core error types. Validate field configuration once per entry, use one Schema keyword dispatch, and remove unreachable option/file fallbacks. Preserve unexpected parser exceptions instead of relabeling them as JSON syntax errors. File slot paths are undefined for unnamed drafts, rather than guessed as empty property names; empty select placeholders remain explicit choices.

- JSON Editor accepts every JSON root type in both tree and source modes. Replace `JsonContent.kind: 'object'` with `'value'`, `parseJsonObject` with `parseJsonValue`, and `onValidObjectChange` with `onValidValueChange`; no legacy aliases are retained. Editor component names stay unchanged.
- Add recursive `JsonFieldDefinition` metadata (`fields`, `items`, `additionalProperties`, `format`), root metadata through `rootField`, and JSON-valued options, including null, objects and arrays. Hosts still own required/type/business validation; defaults are only applied by explicit actions.
- Add the React-free `jsonSchemaToField` converter for an explicit draft 2020-12 subset. Unsupported keywords/forms and malformed schemas throw `JsonConfigurationError` (a `TypeError`) with structured issue paths. Replace the obsolete `expected_object` issue with configuration/schema issue codes documented in the JSON Editor README.
- Add `file` fields and the host-owned `FileInput` slot. Only opaque string references enter JSON; missing slots fail explicitly, and read-only views show the reference plus the host-rendered display name.
- Add controlled `disabledKeys` / `onDisabledKeysChange` for root object properties. Toggles never change JSON values or clean up absent names. Add English and Chinese messages for the new UI and issues.

- Remove duplicate event guards, invalid selection recovery and exotic property-descriptor checks from JSON Editor. Trust typed object content without validating it again during rendering. Remove Condition list/range substitutions for non-array host values. Document the host and slot responsibility boundary.

## 0.4.0

- Distribute Condition and JSON Editor together as `@axclogo/uikit` from the AxcUIKit-TypeScript repository.
- Existing Condition exports are available at `@axclogo/uikit/condition`, `@axclogo/uikit/condition/core` and `@axclogo/uikit/condition/styles.css`. Condition names, data contracts and protocol fixtures stay the same.
- Add a structured JSON object editor with tree and parameter form editing, raw JSON drafts, pluggable controls, and a CodeMirror source adapter.

## 0.3.0

- Add an optional `ModelSelect` UI adapter receiving original model/provider metadata. Hosts can use cascading model pickers without parsing labels; model ids and AI protocols stay unchanged.

## 0.2.0

This release makes the package language-neutral, gives errors a machine-readable shape, and fixes
several editor bugs. The stored condition and decision JSON format is **unchanged**; existing data stays valid
(except values that were already broken, see below).

### Breaking changes and migration

1. **English is the default language.** All UI text, error messages and model prompts now come from a locale.
   To keep the previous Chinese UI, wrap your components:
   `<AxcUIProvider locale={zhCN}>…</AxcUIProvider>` (`zhCN` is exported from `@axc/condition` and `/core`).
   Request builders take the locale as a last argument: `conditionAssistRequest(model, req, current, catalog, zhCN)`,
   `decisionAssistRequest(…, zhCN)`, `decisionRequest(value, input, catalog, zhCN)`, `decisionFields(outputs, zhCN)`.

2. **Validation errors are `AxcValidationError` with every issue.** `parseCondition`, `parseDecisionPlan`,
   `parseConditionResult`, `parseDecisionResult`, `parseDecisionOutput`, `decisionRequest` and the assist request builders
   used to throw a plain `Error` with one Chinese message. They now throw `AxcValidationError` whose `issues` lists every
   problem as `{ code, path, params }`. `message` is a language-neutral debug string (`$.rules[0].value: type`).
   If you matched on message text, switch to `error.issues[i].code` and render with `formatIssue(issue, locale)`.
   To get issues without exceptions, use the new `validateCondition` / `validateDecisionPlan`.

3. **`parseCondition(value, catalog, allowEmpty)` → `parseCondition(value, catalog, { allowEmpty })`.**
   Replace a trailing `true` with `{ allowEmpty: true }`.

4. **Configuration mistakes throw `TypeError`.** Invalid `maxLevels`, duplicate field names, host fields named `ai.*`
   (decision APIs) and `values` on a non-string field are reported as `TypeError`, including during render.

5. **`values` is only allowed on `string`, `enum` and `array` fields** (type-level and runtime). Before, a
   `number`/`boolean` field with `values` rendered and generated strings that the parser always rejected, so no such
   configuration ever worked. Migration: use `dataType: 'enum'` with string options, or drop `values`.

6. **Built-in operators no longer carry a `label`**, and `ConditionOperator.label` is optional. If you displayed
   `operatorsFor(field)[i].label`, use `locale.operators[name]` (`array.<name>` for array text fields). Custom operators
   may still set `label`, which takes precedence.

7. **The "multi-word" editing mode is removed.** It silently merged same-field `contains` rules in a group, could not be
   controlled by the host, and made a row jump into another when its operator changed. Every rule is now its own row.
   Stored data is unaffected. For bulk keyword entry, declare a list operator such as
   `{ name: 'containsAny', valueShape: 'list', label: '…' }` and evaluate it yourself. The `.axc-keyword-row` and
   `.axc-mode` classes are gone.

8. **Number drafts are parsed strictly.** `' '`, `'0x10'`, `'Infinity'` and similar text stay strings (and are reported
   as `type` issues) instead of becoming `0`, `16` or `Infinity`.

9. **`regex` / `notRegex` values must compile** as a JavaScript `RegExp` (`regex` issue). Previously any text passed.

10. **Checkbox adapters render `label` as visible text.** Components no longer wrap `Checkbox` in a `<label>` with a
    second text node. Custom `Checkbox` adapters should show `label`. The `.axc-inline` class is replaced by
    `.axc-native-checkbox` on the default checkbox.

11. **Errors are shown next to their row.** `AxcCondition` and `AxcDecision` no longer render one alert at the bottom;
    each rule, group and decision control shows its own issues. `AxcDecision` no longer wraps its multi-select and
    textarea in `<label>` elements; the control `label` is the accessible name.

12. **Blank `model` or `requirement` in assist request builders** throws `AxcValidationError` (`required` at `model` /
    `requirement`). `decisionRequest` reports a missing model as `required` at `model` and missing inputs as `required`
    at `input.<field>`.

13. **Schema details.** Text values use `pattern: "\\S"` (non-blank) instead of `minLength: 1`, matching the parser.
    The generated `$defs` layout is otherwise the same.

14. **`AxcUIProvider` renders no wrapper element** and no longer takes `className` / `style`. Put theme classes,
    CSS variables or `data-axc-theme` on your own container instead.

15. **`dist/` is no longer committed.** Installing from git runs `prepare`, which builds the package. If you vendor the
    repository, run `npm ci && npm run build`.

### Fixed

- Rules, nested groups and decision outputs use stable internal keys. Deleting a middle row no longer gives the next
  row the deleted row's search text or tag draft.
- `index.js` and `core.js` share one chunk instead of each bundling the core.

### Added

- `validateDecision` / `parseDecision`: the plan plus the runtime model check (previously only inside `AxcDecision`).
- `docs/ui-adapters.md` (+ zh-CN): per-control guide, checklist, AI prompt, and a tested Ant Design 5 adapter; shipped in the package.
- Control contract: `invalid` and `describedBy` on every control. Default controls set `aria-invalid` and
  `aria-describedby`, linking each control to its error text. Custom adapters should forward them.
- `validateCondition`, `validateDecisionPlan`, `AxcValidationError`, `formatIssue`, `formatPath`, `en`, `zhCN`,
  `useAxcLocale`, and the `AxcIssue`, `AxcIssueCode`, `AxcLocale` types.
- `AxcUIProvider` `locale` prop.
- Tests on React 18 and 19 with Testing Library and happy-dom; JSON Schema ↔ parser consistency tests; GitHub Actions CI;
  Prettier; ESLint (no inline disables); API reports (`api/`); frozen protocol fixtures (`protocol/`); coverage, size
  and CHANGELOG/version gates; `AGENTS.md`; knip (unused files, exports and dependencies fail `npm run check`); stricter boundary checks (no native controls outside `src/ui`, non-submit buttons, no hard-coded UI text).

## 0.1.1

- Hosts can restrict condition groups to AND and OR (`allowNot: false`).

## 0.1.0

- Initial release.
