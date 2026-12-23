# Architecture

AxcUIKit-TypeScript is one repository of focused React components built on Semi UI. The repository's [contributor rules](https://github.com/axclogo/AxcUIKit-TypeScript/blob/main/AGENTS.md) apply to each component, and each component owns the details of its contract.

## Source and distribution

- `packages/shared/src`: language-neutral structured issue types shared by package parsers and validators.
- `packages/condition/src`, `packages/condition/tests`, `packages/condition/protocol`: condition components and protocol.
- `packages/json-editor/src`, `packages/json-editor/tests`: JSON value editing, tree/form controls and raw JSON drafts.
- `packages/table`, `packages/graph`, `packages/overlay`, `packages/drawer`, `packages/feedback`, `packages/list`, `packages/diff`, `packages/log-viewer`, `packages/chat`, `packages/code-editor`, `packages/decision-plugins`, `packages/report`: tables, graph canvases, shared overlay Escape/focus arbitration, drawer, standard dialogs and toasts, virtual and sortable lists, diff and log viewers, the AI chat module, the shared CodeMirror editor, plugin decisions and read-only execution reports. Chat keeps transport, event protocols, uploads and business cards in the host; its Markdown entry and Mermaid load lazily outside the chat entry.
- One installable package, `@axclogo/uikit`, exposes the explicit component, core and stylesheet subpaths documented in the README. There is no catch-all component barrel. The package installs as a unit. Separate ESM entry graphs keep editors and optional engines independent of one another.
- React-free `core` subpaths load in Node.js 22.18 and later with either `import` or `require()`; both resolve to the same synchronous ESM build. Component subpaths import Semi UI, whose stylesheets require a bundler. [Node.js ESM loading from CommonJS](https://nodejs.org/download/release/v22.18.0/docs/api/modules.html#loading-ecmascript-modules-using-require)
- The root Git package builds all entry points in `prepare`, so maintainers can test a pinned unpublished commit without subdirectory Git installation. Published consumers should install from npm.
- Root scripts own checks, builds and packaging. Condition retains its existing strict coverage and bundle budgets. JSON Editor has 18,000-byte JavaScript and 1,500-byte CSS gzip budgets. Its JavaScript budget is smaller than Condition's because it covers data editing and a source-editor adapter, with CodeMirror packages kept external. Verification leaves no process reports, coverage data or screenshots. The maintained API references in each component document the typed subpaths.

## Shared API principles

- Controlled props contain the authoritative application value. Callbacks emit updated values. Presentation state has its own API where a parent needs to control it. JSON Editor mode selects a view and is distinct from its object-or-text content.
- Typed host props and callbacks are trusted; the editor does not defend against manually invoked callbacks. Explicit parsers validate unknown data at the consuming boundary.
- Parsing checks the public data contract without coercion. An empty or invalid draft can remain visible for editing. Field defaults guide presentation and explicit creation. They do not silently change saved data.
- Core issues have stable codes and paths. The UI shows their Chinese messages; hosts can branch on issue codes and supply their own text.
- Controls are Semi UI components configured only through public props. Rendered roots accept `className` and `style`; meaningful imperative or third-party instances expose typed refs/handles, and native roots forward HTML attributes. Where exposed, `readOnly` preserves inspection and copying while preventing edits. `disabled` makes controls and actions inert.
- Package styles lay out the package's own classes with Semi tokens. UIKit owns the design; the public `--axc-<component>-*` variables in `scripts/style-contract.mjs` are the only supported adjustments, with defaults as `var()` fallbacks so hosts set them on a component root, an ancestor or `:root`. Other classes and values are internal. Styles never override `.semi-*` classes, use `!important`, hard-code host dimensions or colors, or import Semi CSS; the host loads Semi CSS and switches dark mode with `body[theme-mode="dark"]`. Errors never add height: required fields show a red `*` on the left and invalid controls use `validateStatus="error"` with a Tooltip.
- Hosts own networking, authorization, business validation, and persistence. Condition's AI assist invokes the model callback supplied by the host after the user's Generate action.
- Condition simulation is an explicit adapter boundary. `ConditionSimulator` receives the structural type of `@axclogo/eval`'s `simulateCondition` export and calls it only after the user selects a host-owned sample and clicks Run. UIKit does not import WASM, implement operators, validate executor output, persist evidence or turn errors into non-matches. A result is current only while the condition, catalog, executor and selected record references that produced it remain current.

## JSON editor contract

The core is independent of React, DOM, host applications and UI frameworks. `JsonContent = { kind: 'value'; value: JsonValue } | { kind: 'text'; text: string }` accepts any JSON root. `parseJsonValue(unknown)` and `parseJsonContent(content)` return finite JSON data or throw `JsonValidationError` with `{ code, path, params }` issues. Typed host props are trusted; unknown data is checked at the explicit parser boundary. Parsing does not repair, coerce or delete data. Missing values and empty strings are distinct.

`JsonFieldDefinition` describes a root, property or element: label, description, dataType (JSON types or file), required, default, JSON-valued options, multiline, multiple, format (date/date-time), inclusive minimum/maximum and minItems/maxItems constraints, recursive fields/items and additionalProperties. `JsonField` adds the property name. `fields` configures root object properties; `rootField` also describes primitive and array roots. Explicit fields override rootField.fields. Metadata shapes controls; numeric and array-length constraints produce inline invalid-draft hints without coercing or suppressing complete JSON values. Required is a marker; explicit Add actions apply defaults. Undeclared descendants remain schema-free. Extra-property editing can be hidden without deleting saved values.

`jsonSchemaToField(unknown)` converts a draft 2020-12 subset to root metadata, resolving local `$defs`/`$ref` and `$anchor` references, and conservatively merging supported composition forms. Small generic schema fixtures guard the conversion boundary. It does not validate instances, fetch references or normalize defaults. Validation-only constraints, `not` and `discriminator` without dedicated metadata remain visible as description notes; every unsupported encountered keyword or keyword form fails with a schema path. The supported subset and errors are maintained in [the JSON Editor README](../packages/json-editor/README.md#json-schema-conversion). Configuration errors, including duplicate field names and file fields without `renderFileInput`, use `JsonConfigurationError extends TypeError` with structured issues.

`JsonTreeEditor` takes value: JsonValue, onChange, optional fields/rootField, allowExtraParams, emptyLabel, extraLabel, renderFileInput (the host file control for every state), readOnly, disabled and className. Tree editing preserves identity/focus/expansion across equal values, schema refreshes and external changes, reports duplicate keys instead of overwriting, and retains invalid numeric drafts. Blank unfinished rows stay internal until named. Callback values contain no editor IDs. Empty objects, arrays, strings, false, zero and null are preserved. The root can change type but cannot be removed.

`JsonEditor` takes content, onChange(content), onValidValueChange(value, content), mode/defaultMode/onModeChange ('params'|'json'), jsonHeight/jsonPlaceholder, plus parameter presentation props. Invalid JSON stays as text and cannot enter parameter mode. onValidValueChange reports all successfully parsed JSON values, including falsy roots; schema/business validation remains separate. External content is authoritative. Switching to JSON formats once; typing does not reformat. Read-only mode switches do not emit data; disabled mode cannot switch.

The editors render with Semi UI (`Input`, `Select` with `filter`, `TextArea`, `DatePicker`, `Switch`, `Typography`, borderless icon `Button`s with `Tooltip`, and a `RadioGroup type="button"` mode switch), take their colors from Semi tokens and keep their Chinese text in `src/core/locales`. File fields use the typed `renderFileInput` prop with no fallback; the host retains File objects, emits reference strings and renders the field in every state, including read-only (`readOnly`) and disabled. Required fields show a red `*` before the name; key and number errors mark the `Input` with `validateStatus="error"` and show their message in a tooltip, never in an extra row. Numeric and array-length constraints appear beside field names and use the same error/tooltip pattern when a draft violates them. Source mode lazy-loads the optional `@axclogo/uikit/json-editor/codemirror` subpath, which uses the shared Code Editor and the official JSON language support.

## Host integration boundary

Applications import only the documented package subpaths and load Semi UI's stylesheet and theme.
Host-specific schemas may be converted to the public field metadata at the application boundary. Authentication, remote option loading, evaluation and persistence remain outside UIKit; no application-specific state or
compatibility path belongs in this package. Integration tests may install an officially packed local artifact before an
npm release, but committed dependencies must never use a machine-local path.

## Table and graph modules

The [tables](../packages/table/README.md) share BaseTable, built on Semi Table, for row identity, selection, sizing, virtual scrolling and drag sorting. The host owns data requests, saved views, action execution and persistence. Table and graph reuse the public Condition entry for editing conditions.

The [graph module](../packages/graph/README.md) separates strict relation parsing from canvas lifecycles. RelationGraph loads its G6 peer when mounted. GraphWorkbench loads React Flow and Dagre and uses the same workspace primitives. Graph engine peers stay external to the build.

Drawer wraps Semi SideSheet in `@axclogo/uikit/drawer`. `@axclogo/uikit/overlay` owns shared topmost-overlay Escape arbitration, logical depth, focus restoration and image preview. CodeMirror view creation belongs to `@axclogo/uikit/code-editor`; its stylesheet defines the editor geometry tokens. Only the optional JSON source adapter loads that view and the JSON language.

## Decision plugins

`@axclogo/uikit/decision-plugins` is an independent entry. It composes the public Condition editor and lazily loads Code Editor, the JSON source adapter and the JSON editor (for the HTTP body). The Condition entry graph does not load plugin runtimes. See the [plugin contract](../packages/decision-plugins/README.md).

The version-one plugin plan has one optional precondition, one explicitly selected plugin and a mandatory nonempty postcondition. Eval owns all validation, JSONPath projection, comparisons, correlation and evidence. UIKit supplies configuration controls, invokes an enabled plugin only after the precondition passes, and returns JSON to Eval. Original fields and namespaced `plugin.*` outputs are available together to the postcondition. AI always exposes its original text; valid JSON additionally supplies mapped outputs. A JSON parse failure only omits those AI outputs; it does not invent a decision.

The built-in HTTP adapter uses browser fetch and the inline JavaScript adapter uses a terminable Worker. Model loading, AI providers and stored scripts use explicit host services. Missing services are unavailable, never replaced with sample behavior. Custom plugins use the same renderEditor/validate/execute contract. Generic AI assistance is an independently supplied transport, does not run code or make decisions, and writes only explicitly adopted drafts.

Plugin decisions are the only runtime decision protocol; a plan has one optional precondition, one plugin and a mandatory postcondition.

## Execution reports

`@axclogo/uikit/report` is a read-only entry for AxcEval condition and plugin reports plus the host strategy envelope. It never evaluates conditions, chooses If / Else if / Else branches, invokes plugins or measures time. `ConditionReportView` renders the evaluator's frozen tree and operands, `PluginReportView` separates precondition, host call state and postcondition, and `StrategyExecutionReport` composes ordered host strategy cards with filtering, collapse and exact JSON export.

The host owns strategy identity and version, branch selection, configured and final decisions, errors, timestamps and durations. Missing durations remain unknown. Report status is already post-negation; skipped and failed states are never converted to `notMatched`. This checkout vendors the complete source-built AxcEval package with `conditionFields`, `pluginFields`, `reportCondition`, `skipCondition` and `reportPlugin`; report types are imported from that package rather than duplicated. See the [report contract](../packages/report/README.md).
