# AxcUIKit-TypeScript

English | [简体中文](./README.zh-CN.md)

[![CI](https://github.com/axclogo/AxcUIKit-TypeScript/actions/workflows/ci.yml/badge.svg)](https://github.com/axclogo/AxcUIKit-TypeScript/actions/workflows/ci.yml)

Focused React and TypeScript editors for application data. Build query filters and condition trees, configure AI decision rules, or edit any JSON value through a tree, parameter form, and raw JSON source. AxcUIKit-TypeScript is a component collection, not a complete UI framework or design system. Applications supply their own design system, business logic, and persistence.

## Component catalog

| Module                                                    | Includes                                                                                                                                                                           | Import                            |
| --------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------- |
| [Condition](./packages/condition/README.md)               | Query builder and condition editor, strict validation, AI-assisted drafts, and sample simulation through `@axclogo/eval`.                                                          | `@axclogo/uikit/condition`        |
| [JSON Editor](./packages/json-editor/README.md)           | Any JSON root, recursive field metadata, JSON Schema conversion, host file controls, property switches, and optional CodeMirror source editing.                                    | `@axclogo/uikit/json-editor`      |
| [Decision Plugins](./packages/decision-plugins/README.md) | Precondition, five built-in plugins, required postcondition, JSONPath output mapping and simulation.                                                                               | `@axclogo/uikit/decision-plugins` |
| [Table](./packages/table/README.md)                       | Flat, tree, analysis and CRUD tables with reorder, visibility and color controls.                                                                                                  | `@axclogo/uikit/table`            |
| [Graph](./packages/graph/README.md)                       | Relation viewer (`/graph/relation`) and editable graph workspace (`/graph/workbench`).                                                                                             | `@axclogo/uikit/graph`            |
| [Drawer](./packages/drawer/README.md)                     | Semi SideSheet drawer with size steps, fixed title, close button and optional footer.                                                                                              | `@axclogo/uikit/drawer`           |
| [Code Editor](./packages/code-editor/README.md)           | Shared CodeMirror editor with host-selected language extensions.                                                                                                                   | `@axclogo/uikit/code-editor`      |
| [Feedback](./packages/feedback/README.md)                 | Standard dialog, form dialog with 2–3 field rows, `notify` toasts, copy button, and the shared `useAsyncAction` and `useImeSafeEnter` hooks.                                       | `@axclogo/uikit/feedback`         |
| [Chat](./packages/chat/README.md)                         | AI conversation thread with streaming Markdown, reasoning, grouped tool calls, approvals and questions, a queue and an IME-safe composer with attachments; a React-free data core. | `@axclogo/uikit/chat`             |
| [Diff](./packages/diff/README.md)                         | Read-only unified and split diff viewer with a unified diff parser and line diff.                                                                                                  | `@axclogo/uikit/diff`             |
| [Log Viewer](./packages/log-viewer/README.md)             | Virtualized read-only log viewer with ANSI colors, follow, wrap, copy and download.                                                                                                | `@axclogo/uikit/log-viewer`       |
| [List](./packages/list/README.md)                         | Virtual list with bottom following and per-key scroll restore, and a drag and keyboard sortable list.                                                                              | `@axclogo/uikit/list`             |

## Installation

```sh
npm install @axclogo/uikit
```

The package requires Node.js 22.18 or later. React 18.3, React DOM and Semi UI (`@douyinfe/semi-ui` and
`@douyinfe/semi-icons` `^2.79.0`, developed and tested on 2.79.0) are peer dependencies. Semi UI 2.79.0 does not run on
React 19, so the components support React 18 only:

```sh
npm install @axclogo/uikit react@18 react-dom@18 @douyinfe/semi-ui@2.79.0 @douyinfe/semi-icons@2.79.0
```

The application loads Semi's stylesheet once (`@douyinfe/semi-ui/dist/css/semi.min.css`), provides a Semi
`LocaleProvider` if it needs one, and switches dark mode with `body[theme-mode="dark"]`. UIKit never imports Semi CSS,
never overrides `.semi-*` classes and takes every color from Semi tokens, so its components follow the host theme.
Component text is Chinese.

Pin an exact npm version when the application needs controlled upgrades, for example
`npm install @axclogo/uikit@0.7.0`. TypeScript declarations are included. There is intentionally no `@axclogo/uikit` root
entry: import only the explicit subpaths below so unused editors and the CodeMirror adapter stay out of the application.

| Use                                      | Import                                  |
| ---------------------------------------- | --------------------------------------- |
| Condition React components and contracts | `@axclogo/uikit/condition`              |
| React-free condition parsing             | `@axclogo/uikit/condition/core`         |
| Condition styles                         | `@axclogo/uikit/condition/styles.css`   |
| JSON Editor React components             | `@axclogo/uikit/json-editor`            |
| React-free JSON parsing                  | `@axclogo/uikit/json-editor/core`       |
| JSON Editor styles                       | `@axclogo/uikit/json-editor/styles.css` |
| Optional CodeMirror source control       | `@axclogo/uikit/json-editor/codemirror` |

Install from Git only when testing an unpublished commit. Pin the tag or commit because Git installation runs the
repository build:

```sh
npm install github:axclogo/AxcUIKit-TypeScript#COMMIT_SHA
```

## Basic usage

Condition values are controlled application state. Import the stylesheet once in the application's entry or component
bundle, and parse a draft before persisting it:

```tsx
import { useState } from 'react';
import { Button } from '@douyinfe/semi-ui';
import {
	AxcCondition,
	emptyCondition,
	parseCondition,
	type AxcConditionValue,
	type ConditionField,
} from '@axclogo/uikit/condition';
import '@axclogo/uikit/condition/styles.css';

const fields: ConditionField[] = [
	{ name: 'title', label: '标题' },
	{ name: 'price', label: '价格', dataType: 'number' },
];

export function FilterEditor({ onSave }: { onSave: (value: AxcConditionValue) => void }) {
	const [value, setValue] = useState(emptyCondition);
	return (
		<>
			<AxcCondition fields={fields} value={value} onChange={setValue} />
			<Button onClick={() => onSave(parseCondition(value, { fields }))}>保存</Button>
		</>
	);
}
```

JSON Editor also uses controlled state and accepts any JSON root value:

```tsx
import { useState } from 'react';
import { JsonObjectEditor, type JsonContent } from '@axclogo/uikit/json-editor';
import '@axclogo/uikit/json-editor/styles.css';

export function SettingsEditor() {
	const [content, setContent] = useState<JsonContent>({ kind: 'value', value: { enabled: true } });
	return <JsonObjectEditor content={content} onChange={setContent} />;
}
```

The JSON editor loads CodeMirror lazily, only when source mode is first shown. The
Condition simulator similarly does not bundle evaluation; applications explicitly supply the compatible `@axclogo/eval`
function. Complete contracts live in the component guides above.

## Shared design principles

- Editors take controlled data and emit changes as values. Applications own persistence, execution, network requests, and authorization; the optional simulator delegates to the evaluator function supplied by the application.
- Core modules parse and validate data independently of React. Validation errors are structured issues with stable codes, paths and params.
- Controls are Semi UI components configured through their public props. Module styles only lay out their own classes with Semi tokens.
- Each module owns its public API, tests, and documentation. See the component guide for data contracts.

[Repository architecture](./docs/architecture.md) · [Release process](./docs/releasing.md) · [Contributor rules](https://github.com/axclogo/AxcUIKit-TypeScript/blob/main/AGENTS.md) · [Changelog](./CHANGELOG.md)

## Contributing

Use Node.js 22.18 or later. Run `npm ci` to install and build, and `npm run verify` to run formatting, type, boundary, lint, unused-code, React 18 tests, API, and bundle checks. Use `npm run dev` to open the interactive Condition, JSON Editor, Table and Graph gallery at [localhost:5178](http://127.0.0.1:5178).

[MIT license](./LICENSE)

## Tables and graphs

Version 0.7.0 adds flat, tree, analysis and CRUD tables with explicit row keys. Import components from `@axclogo/uikit/table` and load `@axclogo/uikit/table/styles.css`. The analysis condition dialog also uses `@axclogo/uikit/condition/styles.css`. See the [table guide and example](./packages/table/README.md).

Use `@axclogo/uikit/graph/core` for relation parsing. Import RelationGraph from `@axclogo/uikit/graph/relation` (install `@antv/g6@5.1.1`) and GraphWorkbench from `@axclogo/uikit/graph/workbench` (install `@xyflow/react@12.11.1` and `@dagrejs/dagre@3.1.4`, then import `@xyflow/react/dist/style.css`); each entry references only its own engine. `@axclogo/uikit/graph` has the engine-free workspace primitives. Load `@axclogo/uikit/graph/styles.css` with any of them. See the [graph guide and example](./packages/graph/README.md).

Drawer and Code Editor are available from `@axclogo/uikit/drawer` and `@axclogo/uikit/code-editor`. Import `@axclogo/uikit/drawer/styles.css` for the drawer layout. [Drawer guide](./packages/drawer/README.md) · [Code Editor guide](./packages/code-editor/README.md)

The plugin gallery runs the published `@axclogo/eval` 0.4 web build, a pinned development dependency. Run `npm run dev` and open [Condition](http://127.0.0.1:5178/#condition) and switch to 插件判断. The gallery exercises all five presets and a custom plugin; AI/model/script services use explicitly labeled local demonstration callbacks. HTTP and JavaScript run in the browser.

## 0.8.0 host integration

Graph canvases have separate public entries: import `RelationGraph` from `@axclogo/uikit/graph/relation` and `GraphWorkbench` from `@axclogo/uikit/graph/workbench`. The shared `graph` entry has engine-free primitives; no compatibility aliases are provided. RelationGraph requires only G6; Workbench requires React Flow and Dagre. All graph engines remain optional peers because requirements depend on the imported entry.

`Dialog` supports `closeOnly`/`closeText`; `notify.*` accepts one `{ action: { text, onClick } }` while retaining the standard duration; `Drawer.subtitle` adds a description below its title. Chat adds external draft handles, composer tools/labels/placeholders, named multi-choice prompts, IME-safe Escape editing, part ids, original-tool tooltips, actor/message name visibility, and CommonMark reference links. See [Chat integration](packages/chat/README.md#host-integration-08) and [public jsdom test geometry](packages/testing/README.md).

Validation: `npm run verify`, `npm run test:relation-build` (Vite 7 with React Flow/Dagre absent), and `npm run test:composer-browser` (light/dark hover/focus screenshots). Git dependencies run `prepare` to build source and declarations; install a pushed full commit using `npm install github:axclogo/AxcUIKit-TypeScript#<commit>`.
