# Execution Reports

[Axclogo UIKit](../../README.md)

Read-only strategy, condition and plugin execution reports aligned with the AxcEval report protocol. UIKit displays the
stored report exactly as supplied; it never evaluates conditions, chooses branches, invokes plugins or reconstructs
missing operands.

## Install

```sh
npm install @axclogo/uikit @axclogo/eval react @douyinfe/semi-ui @douyinfe/semi-icons
```

Peers: React ^18.3, Semi UI / Semi Icons ^2.79.0 and `@axclogo/eval` ^0.6.0, whose report types the public
declarations import. Load Semi CSS once in the host.

```ts
import '@axclogo/uikit/report/styles.css';
```

## Components

| Component                 | Purpose                                                                                                | Input                               |
| ------------------------- | ------------------------------------------------------------------------------------------------------ | ----------------------------------- |
| `StrategyExecutionReport` | Business-first execution summary, ordered strategy/branch checklist, filters, collapse and JSON export | Host `HostExecutionReport` envelope |
| `ConditionReportView`     | Nested condition groups and rule operands                                                              | AxcEval `ConditionReport`           |
| `PluginReportView`        | Precondition, host call state and postcondition                                                        | AxcEval `PluginReport`              |

```tsx
import { StrategyExecutionReport } from '@axclogo/uikit/report';

<StrategyExecutionReport report={hostExecutionReport} catalog={savedCatalog} />;
```

The three views forward root native attributes, `className`, `style` and a typed `HTMLDivElement` ref. Condition and
plugin views accept `filter`, `pathPrefix`, `collapsedPaths` and `onCollapsedPathsChange`; `conditionGroupPaths` and
`pluginGroupPaths` provide the keys for controlled collapse state.

## Host data

`HostExecutionReport` is a UI envelope, not an AxcEval scheduling API. The host supplies and persists:

- execution ID, overall status, optional start time, measured duration and final decision;
- strategy ID, version, name, execution order, optional mode, selected branch and measured strategy duration;
- each branch ID, If / Else if / Else label, configured decision, optional description and recorded outcome;
- the error of each failed branch;
- the saved catalog when custom operator labels or referenced-field labels are needed.

Strategy IDs must be unique, branch IDs unique within their strategy, and `selectedBranchId` must name one of the
strategy's branches; otherwise `StrategyExecutionReport` throws `TypeError` during render.

Missing durations render as `—`; a real `0` renders as `0ms`. Configured branch decisions and the final host decision
are displayed separately. Else selection is host data and never creates a synthetic condition tree.

The report contains no business vocabulary. A decision is `{ label, tone? }`: `label` is shown exactly as written, and
`tone: 'success'` shows it in light green while omitting `tone` shows it in neutral grey. UIKit never reads the label to
choose a color, so `{ label: '通过' }` stays grey. Errors are shown as written: a string as text, any other JSON value as
compact JSON.

## Report semantics

- `matched` is 满足, `notMatched` is 不满足 and `skipped` is 未执行. They are neutral text, because they report what an
  operator produced rather than a good or bad outcome; the decision carries the emphasis. Only a host `failed` branch is a
  solid red 执行失败 tag.
- Groups read 全部满足 / 任一满足, or 不全满足 / 都不满足 when negated. Group status is already the post-negation result;
  UIKit does not negate it again.
- Skipped rules have no operands; they read as their configured condition (`标题 title 的值 不为空`). Hovering 未执行 shows the
  skip reason.
- `false`, `0`, `""`, `null`, arrays, objects and text that looks like them remain distinct. Missing `expected` means a unary operator; an explicit
  `expected: null` is a real comparison value.
- For `valueSource: "field"`, `value` is the target field identifier and `operands.expected` is its record value.
- `decisiveRules` alone controls key-rule highlighting. Filters preserve ancestors and never infer decisiveness from
  `matched`.
- Plugin `needPlugin` means waiting for the host, not a negative result. `pre: null` means no precondition is configured.

Each branch reads `If 不满足 决策 [label] description`; the host-selected branch has a primary outline, a thicker
accent bar and an outlined 命中 tag; the description says what the branch decides and
wraps on narrow screens. Each rule is one numbered sentence: `#1 label field 的值 actual operator expected
status`, with values in monospace chips; long values wrap and are never cut off. Rule numbers follow the
full tree, so filters never renumber. Each group is a bordered block headed by its logic and status, and nested groups
indent inside it. Every JSON value reads differently: plain text is unquoted, while text that would look like another
value (`"0"`, `"null"`, `""`) is quoted, and arrays and objects are compact JSON (`["x"]` differs from `x`). Execution ID, start time, duration and the serialized envelope live only in the collapsed 技术详情 section of
`StrategyExecutionReport`. JSON export writes the exact host envelope passed to it.

## AxcEval integration

`@axclogo/eval` 0.6.0 provides the report APIs and the shared report declarations. Generate reports in the host with that package, then pass the plain JSON results to these views:

```ts
import { reportCondition, skipCondition, reportPlugin } from '@axclogo/eval/web';

const conditionReport = reportCondition(condition, catalog, record, false);
const skippedReport = skipCondition(condition, catalog, 'earlierBranchMatched', false);
const pluginReport = reportPlugin(plan, catalog, record); // needPlugin
const decidedReport = reportPlugin(plan, catalog, record, reply);
```

Do not call simulation/evaluation and reporting twice for the same attempt. Plugin execution, replies, scheduling,
decisions and clocks remain host-owned.

The gallery demo uses frozen AxcEval fixtures and performs no evaluation. Its source data lives in
`packages/report/demo/data.ts` and is checked against the protocol fixtures in `packages/report/tests/fixtures`.

## API reference

See the maintained [React interface](./api/index.api.md). Protocol types are re-exported from this entry so hosts do not
need separate Condition or Decision Plugins type imports.

<!-- css-variables:start -->

## Style variables

These are the only supported style adjustments. Set them on the component, an ancestor or `:root`; each default is the `var()` fallback where the package reads it, and Semi tokens in a default follow the host theme. Other classes and values are internal and may change. Generated from `scripts/style-contract.mjs` by `npm run css-variables`.

| Variable                         | Default                           | Adjusts                                                                              |
| -------------------------------- | --------------------------------- | ------------------------------------------------------------------------------------ |
| `--axc-report-radius`            | `var(--semi-border-radius-large)` | Corner radius of strategy cards.                                                     |
| `--axc-report-border-color`      | `var(--semi-color-border)`        | Border color of strategy cards, branch separators, the toolbar and condition groups. |
| `--axc-report-background`        | `var(--semi-color-bg-1)`          | Strategy card background.                                                            |
| `--axc-report-header-background` | `var(--semi-color-fill-0)`        | Strategy card header background.                                                     |
| `--axc-report-accent`            | `var(--semi-color-primary)`       | Highlight for evaluator-declared decisive rules.                                     |

<!-- css-variables:end -->
