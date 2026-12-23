# AxcUIKit-TypeScript contributor rules

This repository distributes focused React and TypeScript components through the explicit subpaths of `@axclogo/uikit`. Each component owns its source, tests, examples, and public contract.

## Before you finish

```sh
npm run verify
```

All checks must pass. CI runs the same command, the release gate, and an import check for the package entry points. Do not lower a threshold or budget to make a change pass.

## Shared engineering rules

- Keep parsing and validation in a React-free core. Reject invalid data with structured issues. Preserve valid values as provided and keep editor-only state out of emitted data.
- Build every control on Semi UI (`@douyinfe/semi-ui` and `@douyinfe/semi-icons`, peer `^2.79.0`, developed and tested on 2.79.0). Use the Semi component that fits the scenario (Select with `filter`, Cascader, InputGroup, TagInput, DatePicker, Modal, SideSheet, Popconfirm) instead of composing native controls. Use only APIs present in 2.79.0. There are no control adapters, UI providers or language packs: UI text is Chinese and matches Semi's zh_CN wording.
- Customize Semi only through its public props. Package styles lay out the package's own classes with Semi tokens (`--semi-color-*`, `--semi-border-radius-*`); they never override `.semi-*` classes, use `!important`, hard-code colors, style global elements or import Semi CSS. The host loads Semi CSS, provides any LocaleProvider and switches dark mode with `body[theme-mode="dark"]`.
- Errors and required markers never add height: a required field shows a red `*` on the left, and an invalid control uses `validateStatus="error"` with its message in a Tooltip. Controls in editors, rows and toolbars use `size="small"`.
- Keep component source within its own module. React, React DOM and Semi UI are the shared peers. Code Editor and Diff own the CodeMirror views. The explicit JSON source adapter supplies its JSON language extension.
- Trust typed host props and control callbacks. Do not recheck disabled/read-only state inside callbacks, guard against manually invoked hooks or handlers, coerce wrong types, guess delimiters, or substitute empty/default data for contract violations. Semi owns control interaction semantics; explicit parsers own validation of unknown input. Test user interactions, not forced calls that violate the control contract.
- Add abstractions, dependencies, and public options for concrete use cases. Write English JSDoc for public functions covering their behavior and failure conditions.
- Run strict TypeScript, ESLint, knip, and Prettier. Production code has no `any`, `@ts-ignore`, double casts, `console`, or floating promises. Inline ESLint suppression is disabled.
- Test real behavior on React 18 by driving the Semi controls a user operates, including edge cases (empty, boundary, invalid configuration, async rejection and abort). Every package covers at least 90% of the lines, branches and functions of its whole `src`, enforced by `scripts/test-package.mjs`. Verification prints its results. Maintained API references document interfaces.
- Update the changelog for implementation or protocol changes. Bump the package version when public API references or protocol issue codes change.

## Condition gates

| Rule                                                                                                             | Enforced by                                                   |
| ---------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------- |
| Core code imports only Condition core. Other Condition code imports only its own source, React and Semi UI.      | `scripts/check-boundaries.mjs`                                |
| Components render Semi controls, never native form controls. Styles use Semi tokens without `.semi-*` overrides. | `scripts/check-boundaries.mjs`                                |
| UI copy is Chinese and resides in `src/core/locales/index.ts`.                                                   | `scripts/check-boundaries.mjs`                                |
| Line coverage ≥ 98%, branch coverage ≥ 95%, function coverage ≥ 93%.                                             | `npm run test:condition`                                      |
| Protocol issue codes, ordering and fixture results are stable. All issue codes have fixtures and messages.       | `packages/condition/protocol` and protocol tests              |
| Built-in operators match the pinned `@axclogo/eval` operator table; tests run the real evaluator.                | `packages/condition/tests/eval-protocol.test.ts`              |
| Intended API changes update the interface reference.                                                             | `npm run api` after a build and `npm run api:check` for drift |
| Gzip budgets are 22,000 bytes for JavaScript and 1,500 bytes for CSS.                                            | `npm run size`                                                |

Condition validation returns each issue as `{ code, path, params }`. New failure kinds require a code, a fixture, and a message. Wrong data is reported as an issue and incorrect configuration throws `TypeError`. Persisted condition and decision protocols contain no node IDs.

## JSON Editor gates

The JSON core has no external imports and the standard editor loads independently of the CodeMirror adapter. The suite covers parsing, editing behavior, and the public React controls. TypeScript entry points have maintained API references. The JavaScript and CSS budgets are 18,000 and 1,500 bytes gzip. See the [JSON Editor contract](./docs/architecture.md#json-editor-contract).

## Component contract gates

- UIKit owns each component's design. The only supported host style adjustments are the public `--axc-<component>-*` variables in `scripts/style-contract.mjs` (frame radius, border, background, accent and a few key sizes) and the Semi theme. Package sources read no other `--axc-*` variable except the listed internal ones, a public variable's default is its `var()` fallback (never a plain class declaration), and no source reads a system setting other than the host-controlled light/dark mode (no `prefers-reduced-motion`, `prefers-contrast` or `forced-colors`; motion is chosen by props); `scripts/check-boundaries.mjs` enforces this. Add a public variable only for a recurring small adjustment, never to enable re-skinning. Each README's style table is generated by `npm run css-variables`; `npm run check` fails when it is stale.
- Every rendered component accepts `className` and `style` on its public root. Components with a meaningful imperative or third-party instance expose a typed ref/handle; native root elements forward the relevant HTML attributes and ref.
- Wrappers around Semi or third-party components expose the underlying public props needed by real hosts, or accept a typed pass-through object. Do not silently drop capabilities or replace them with narrower display-only props. Overlay wrappers keep Semi's targets: `className` on the wrapper, `style` on the panel.
- Public signatures use exported types only. Every public export and every member of an exported type has English JSDoc. `npm run api:check` fails on any `(undocumented)` entry or API Extractor warning.
- Test-only helpers that modify DOM prototypes or depend on test environments stay in tests and are never published as production entry points.
- Typed props are trusted. Do not re-check at runtime what the types already guarantee (union members, exclusive props, prop types); express exclusive props as unions instead. Throw `TypeError` only for configuration the types cannot express (duplicate keys or ids, references to missing columns, fields or actors). Do not add fallbacks for misuse.
- Generic packages contain no host-specific schemas, business names, screenshots or acceptance documents. Use small generic fixtures and document only the public contract.
- Breaking contract changes update every in-repo host and the maintained documentation in the same change. Do not add compatibility aliases, optional legacy modes or dual paths.

## Table and graph gates

Table renders through Semi `Table`, including selection, fixed and resizable columns, tree data and virtualization. Both table and graph may import the public Condition entry for condition editing. Keep G6, React Flow and Dagre as optional peers loaded by the canvas that uses them. Host applications import React Flow CSS. Keep both cores free of React and external runtime imports.

Each new core enforces 98% line, 95% branch and 93% function coverage. Table budgets are 32,000 bytes for JavaScript and 4,500 bytes for CSS gzip. Graph budgets are 30,000 and 4,000 bytes. Report budgets are 24,000 bytes for JavaScript and 4,000 bytes for CSS gzip; `npm run test:report-browser` verifies report hierarchy, filtering, collapse, export, narrow reflow and dark contrast. Verify real layout, pointer interactions and canvas behavior in a browser for changes that depend on browser geometry.

## Layout

```text
packages/shared/       language-neutral Issue and UIKitError shared by every parser
packages/condition/    condition builders, protocol, docs, API reference, demo, tests
packages/json-editor/  JSON tree, parameter and source editors, docs, tests
packages/table/        Semi Table base, field columns, tree, analysis and CRUD tables
packages/graph/        relation protocol, graph canvases and workspace primitives
packages/overlay/      topmost-overlay Escape, depth, focus restoration and image preview
packages/drawer/       Semi SideSheet drawer
packages/feedback/     standard dialog, form dialog, copy button and toasts
packages/list/         virtual list with follow and scroll restore, sortable list
packages/diff/         read-only diff viewer and unified diff parser
packages/log-viewer/   read-only log viewer with ANSI colors
packages/chat/         chat data core, thread, composer, queue and streaming Markdown
packages/code-editor/  shared CodeMirror editor
packages/decision-plugins/ plugin decision editor and runtime
packages/report/          read-only strategy, condition and plugin execution reports
tests/                shared DOM setup, helpers, entry type checks and browser fixtures
scripts/              build, demo, boundary, API, size, release and browser checks
```
