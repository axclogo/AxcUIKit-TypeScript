# AxcUIKit-TypeScript

English | [简体中文](./README.zh-CN.md)

[![CI](https://github.com/axclogo/AxcUIKit-TypeScript/actions/workflows/ci.yml/badge.svg)](https://github.com/axclogo/AxcUIKit-TypeScript/actions/workflows/ci.yml)

Focused React and TypeScript editors for application data. Build query filters and condition trees, configure AI decision rules, or edit any JSON value through a tree, parameter form, and raw JSON source. AxcUIKit-TypeScript is a component collection, not a complete UI framework or design system. Applications supply their own design system, business logic, and persistence.

## Component catalog

| Module                                                    | Includes                                                                                                                                        | Import                            |
| --------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------- |
| [Shared](./packages/shared/README.md)                     | Language-neutral structured issue types shared by parsers and validators.                                                                       | `@axclogo/uikit/shared`           |
| [Condition](./packages/condition/README.md)               | Query builder and condition editor, strict validation, AI-assisted drafts, and sample simulation through `@axclogo/eval`.                       | `@axclogo/uikit/condition`        |
| [JSON Editor](./packages/json-editor/README.md)           | Any JSON root, recursive field metadata, JSON Schema conversion, host file controls, property switches, and optional CodeMirror source editing. | `@axclogo/uikit/json-editor`      |
| [Decision Plugins](./packages/decision-plugins/README.md) | Precondition, five built-in plugins, required postcondition, JSONPath output mapping and simulation.                                            | `@axclogo/uikit/decision-plugins` |
| [Execution Reports](./packages/report/README.md)          | Read-only strategy, condition and plugin reports with branch hierarchy, filters, collapse and JSON export.                                      | `@axclogo/uikit/report`           |
| [Table](./packages/table/README.md)                       | Flat, tree, analysis and CRUD tables with reorder, visibility and color controls.                                                               | `@axclogo/uikit/table`            |
| [Graph](./packages/graph/README.md)                       | Relation viewer (`/graph/relation`) and editable graph workspace (`/graph/workbench`).                                                          | `@axclogo/uikit/graph`            |
| [Drawer](./packages/drawer/README.md)                     | Semi SideSheet drawer with size steps, fixed title, close button and optional footer.                                                           | `@axclogo/uikit/drawer`           |

| [Overlay](./packages/overlay/README.md) | Shared topmost-overlay Escape arbitration, logical nesting depth and focus restoration for Drawer, Dialog and custom overlays. | `@axclogo/uikit/overlay` |
| [Code Editor](./packages/code-editor/README.md) | Shared CodeMirror editor with host-selected language extensions. | `@axclogo/uikit/code-editor` |
| [Feedback](./packages/feedback/README.md) | Standard dialog, form dialog with 2–3 field rows, `notify` toasts, copy button, and the shared `useAsyncAction` and `useImeSafeEnter` hooks. | `@axclogo/uikit/feedback` |
| [Chat](./packages/chat/README.md) | AI conversation thread with streaming Markdown, reasoning, grouped tool calls, approvals and questions, a queue and an IME-safe composer with attachments; a React-free data core. | `@axclogo/uikit/chat` |
| [Diff](./packages/diff/README.md) | Read-only unified and split diff viewer with a unified diff parser and line diff. | `@axclogo/uikit/diff` |
| [Log Viewer](./packages/log-viewer/README.md) | Virtualized read-only log viewer with ANSI colors, follow, wrap, copy and download. | `@axclogo/uikit/log-viewer` |
| [List](./packages/list/README.md) | Virtual list with bottom following and per-key scroll restore, and a drag and keyboard sortable list. | `@axclogo/uikit/list` |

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
`npm install @axclogo/uikit@0.8.0`. TypeScript declarations are included. There is intentionally no `@axclogo/uikit` root
entry: import only the explicit subpaths below so unused editors and the CodeMirror adapter stay out of the application.

| Use                                      | Import                                       |
| ---------------------------------------- | -------------------------------------------- |
| Shared structured issues                 | `@axclogo/uikit/shared`                      |
| Condition React components and contracts | `@axclogo/uikit/condition`                   |
| React-free condition parsing             | `@axclogo/uikit/condition/core`              |
| Condition styles                         | `@axclogo/uikit/condition/styles.css`        |
| JSON Editor React components             | `@axclogo/uikit/json-editor`                 |
| React-free JSON parsing                  | `@axclogo/uikit/json-editor/core`            |
| JSON Editor styles                       | `@axclogo/uikit/json-editor/styles.css`      |
| Optional CodeMirror source control       | `@axclogo/uikit/json-editor/codemirror`      |
| Table components and contracts           | `@axclogo/uikit/table`                       |
| React-free table helpers                 | `@axclogo/uikit/table/core`                  |
| Table styles                             | `@axclogo/uikit/table/styles.css`            |
| Engine-free graph workspace and parser   | `@axclogo/uikit/graph`                       |
| React-free relation parser               | `@axclogo/uikit/graph/core`                  |
| G6 relation graph                        | `@axclogo/uikit/graph/relation`              |
| React Flow graph workbench               | `@axclogo/uikit/graph/workbench`             |
| Graph styles                             | `@axclogo/uikit/graph/styles.css`            |
| Overlay Escape/focus arbitration         | `@axclogo/uikit/overlay`                     |
| Drawer                                   | `@axclogo/uikit/drawer`                      |
| Drawer styles                            | `@axclogo/uikit/drawer/styles.css`           |
| Code Editor                              | `@axclogo/uikit/code-editor`                 |
| Code Editor styles                       | `@axclogo/uikit/code-editor/styles.css`      |
| Dialog, forms, toasts and copy           | `@axclogo/uikit/feedback`                    |
| Feedback styles                          | `@axclogo/uikit/feedback/styles.css`         |
| Decision plugins                         | `@axclogo/uikit/decision-plugins`            |
| Decision plugin styles                   | `@axclogo/uikit/decision-plugins/styles.css` |
| Strategy, condition and plugin reports   | `@axclogo/uikit/report`                      |
| Report styles                            | `@axclogo/uikit/report/styles.css`           |
| Virtual and sortable lists               | `@axclogo/uikit/list`                        |
| List styles                              | `@axclogo/uikit/list/styles.css`             |
| Diff viewer and parser                   | `@axclogo/uikit/diff`                        |
| React-free diff parser                   | `@axclogo/uikit/diff/core`                   |
| Diff styles                              | `@axclogo/uikit/diff/styles.css`             |
| Log viewer and parser                    | `@axclogo/uikit/log-viewer`                  |
| React-free log parser                    | `@axclogo/uikit/log-viewer/core`             |
| Log viewer styles                        | `@axclogo/uikit/log-viewer/styles.css`       |
| Chat thread, composer and queue          | `@axclogo/uikit/chat`                        |
| React-free chat protocol                 | `@axclogo/uikit/chat/core`                   |
| Chat Markdown renderer                   | `@axclogo/uikit/chat/markdown`               |
| Chat styles                              | `@axclogo/uikit/chat/styles.css`             |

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
	ConditionEditor,
	emptyCondition,
	parseCondition,
	type ConditionValue,
	type ConditionField,
} from '@axclogo/uikit/condition';
import '@axclogo/uikit/condition/styles.css';

const fields: ConditionField[] = [
	{ name: 'title', label: '标题' },
	{ name: 'price', label: '价格', dataType: 'number' },
];

export function FilterEditor({ onSave }: { onSave: (value: ConditionValue) => void }) {
	const [value, setValue] = useState(emptyCondition);
	return (
		<>
			<ConditionEditor fields={fields} value={value} onChange={setValue} />
			<Button onClick={() => onSave(parseCondition(value, { fields }))}>保存</Button>
		</>
	);
}
```

JSON Editor also uses controlled state and accepts any JSON root value:

```tsx
import { useState } from 'react';
import { JsonEditor, type JsonContent } from '@axclogo/uikit/json-editor';
import '@axclogo/uikit/json-editor/styles.css';

export function SettingsEditor() {
	const [content, setContent] = useState<JsonContent>({ kind: 'value', value: { enabled: true } });
	return <JsonEditor content={content} onChange={setContent} />;
}
```

The JSON editor loads CodeMirror lazily, only when source mode is first shown. The
Condition simulator similarly does not bundle evaluation; applications explicitly supply the compatible `@axclogo/eval`
function. Complete contracts live in the component guides above.

## Shared design principles

- Editors take controlled data and emit changes as values. Applications own persistence, execution, network requests, and authorization; the optional simulator delegates to the evaluator function supplied by the application.
- Core modules parse and validate data independently of React. Validation errors are structured issues with stable codes, paths and params.
- Controls are Semi UI components configured through their public props. UIKit owns the look of its components; hosts make small adjustments through a short list of public style variables and Semi's theme.
- Each module owns its public API, tests, and documentation. See the component guide for data contracts.

[Repository architecture](./docs/architecture.md) · [Release process](./docs/releasing.md) · [Contributor rules](https://github.com/axclogo/AxcUIKit-TypeScript/blob/main/AGENTS.md) · [Changelog](./CHANGELOG.md)

## Host customization

UIKit owns each component's design. Hosts may adjust a few things and restyle nothing else:

- **Theme.** Colors, fonts and dark mode follow the host's Semi theme (`body[theme-mode="dark"]`).
- **Style variables.** Each component has a short public list of `--axc-<component>-*` variables, such as `--axc-table-radius`, `--axc-table-header-compact-height`, `--axc-chat-user-bubble-background` or `--axc-graph-node-width`: frame radius, border and background colors, an accent and a few key sizes. Set them on the component, an ancestor or `:root`. The lists live in [`scripts/style-contract.mjs`](./scripts/style-contract.mjs) and in the "Style variables" section of each component guide. Package classes and every other stylesheet value are internal and may change in any release; overriding them is unsupported.
- **Props.** Rendered components accept `className`, `style` and native HTML attributes on their root and forward a ref (or a typed handle such as `CodeEditorHandle`) for layout and integration. Wrappers pass the underlying public props through: `tableProps` (Semi Table), Dialog (Semi Modal), Drawer (Semi SideSheet), `FormDialog.formProps` (Semi Form layout), GraphWorkbench (React Flow) and the G6 `style` of RelationGraph views. Dialog and Drawer follow Semi: `className` on the overlay wrapper, `style` on the panel.

```css
.reports-page {
	--axc-table-radius: 4px;
	--axc-table-header-compact-height: 32px;
}
```

Typed props are trusted as given: TypeScript rejects invalid combinations, and the components do not re-check them at runtime or work around misuse. Only unknown data at a parser boundary (`parseCondition`, `parseJsonValue`, `parseChatMessages`, relation graph data, unified diffs) is validated.

## Contributing

Use Node.js 22.18 or later. Run `npm ci` to install and build, and `npm run verify` to run formatting, type, boundary, lint, unused-code, React 18 tests, API, and bundle checks. After `npx playwright install chromium`, `npm run test:browser` checks the composer, the graph canvases and host style variables in a real browser. Use `npm run dev` to open the interactive Condition, JSON Editor, Table and Graph gallery at [localhost:5178](http://127.0.0.1:5178).

[MIT license](./LICENSE)

## Tables and graphs

Version 0.7.0 adds flat, tree, analysis and CRUD tables with explicit row keys. Import components from `@axclogo/uikit/table` and load `@axclogo/uikit/table/styles.css`. The analysis condition dialog also uses `@axclogo/uikit/condition/styles.css`. See the [table guide and example](./packages/table/README.md).

Use `@axclogo/uikit/graph/core` for relation parsing. Import RelationGraph from `@axclogo/uikit/graph/relation` (install `@antv/g6@^5.1.1`) and GraphWorkbench from `@axclogo/uikit/graph/workbench` (install `@xyflow/react@12.11.1` and `@dagrejs/dagre@3.1.4`, then import `@xyflow/react/dist/style.css`); each entry references only its own engine. `@axclogo/uikit/graph` has the engine-free workspace primitives. Load `@axclogo/uikit/graph/styles.css` with any of them. See the [graph guide and example](./packages/graph/README.md).

Drawer and Code Editor are available from `@axclogo/uikit/drawer` and `@axclogo/uikit/code-editor`. Import `@axclogo/uikit/drawer/styles.css` for the drawer layout. [Drawer guide](./packages/drawer/README.md) · [Code Editor guide](./packages/code-editor/README.md)

The plugin gallery runs the published `@axclogo/eval` 0.6.0 web package. `@axclogo/eval` (`^0.6.0`) is an optional peer: Condition, Decision Plugins and Report import its types, so install it when you use those entries. Run `npm run dev` and open [Condition](http://127.0.0.1:5178/#condition) and switch to 插件判断. The gallery exercises all five presets and a custom plugin; AI/model/script services use explicitly labeled local demonstration callbacks. HTTP and JavaScript run in the browser.

Complete composer drafts, conditional replacement and pending queue recall are documented in the [Chat contract](./packages/chat/README.md#complete-drafts-and-asynchronous-queue-recall). Semi 2.79 development StrictMode portal limitations and the verified visibility pattern are documented in [Feedback](./packages/feedback/README.md#react-18-strictmode-and-semi-279-portals).

Host integration checks cover named multi-choice chat prompts, composer labels/placeholders, actor/message name visibility and document-scoped Markdown references. Run `npm run verify`, `npm run test:relation-build` and `npm run test:composer-browser` for the corresponding checks. DOM-only geometry helpers stay in the repository test suite and are not published.
