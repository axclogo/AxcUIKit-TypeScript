# Condition builders

English | [简体中文](./README.zh-CN.md)

[AxcUIKit-TypeScript](../../README.md)

A lightweight **React query builder / condition builder / filter builder** for apps where users (or an LLM)
define AND/OR rules that you store as JSON and run on your own backend.

## The problems it solves

| Problem                                                                                                                                                                                 | What Axc does                                                                                                                                                                                                                                                 |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Saved filters break at runtime.** Builders happily emit `"1"` for a number field, empty groups, unknown fields or `2023-02-30`, and you find out when the backend evaluates the rule. | One parser (`parseCondition`) checks every rule against your field catalog: types are never coerced, dates must be real, datetimes need a time zone, ranges must be ordered, regexes must compile. Call it before saving.                                     |
| **"Generate a filter from a sentence" with an LLM is unreliable.** Models invent fields, return strings for numbers, wrap JSON in Markdown, or quietly approximate what was asked.      | Every request carries a JSON Schema built from your catalog (for structured output). The answer goes through the same parser, is shown as a preview with the model's explanation, and only **Apply** writes it back. Cancelled or stale requests are dropped. |
| **Errors are one string you cannot act on.** You get the first message, in one language, and cannot tell which row it belongs to.                                                       | Validation returns **every** issue as `{ code, path, params }`. The editor marks the offending control red and explains it in a tooltip, without adding a line. Your code branches on `code`; `formatIssue(issue)` gives the Chinese message.                 |
| **The builder brings its own UI.** Its inputs and dropdowns do not match your design system.                                                                                            | Built directly on [Semi UI](https://semi.design) 2.79.0 (`Select`, `Input`, `Cascader`, `TagInput`, `DatePicker`, `Checkbox`, `Tooltip`, …), so it follows your Semi theme and dark mode with no extra props.                                                 |
| **Heavy entry graph.**                                                                                                                                                                  | The Condition entry is about 10 KB gzip (Semi, React and React DOM are peers, not bundled); the stylesheet is under 1 KB gzip and only lays out rows.                                                                                                         |
| **AI-based decisions are expensive and hard to combine with rules.** You want rules to pre-filter what reaches the model, and rules on the model's output afterwards.                   | Plugin decisions in [`@axclogo/uikit/decision-plugins`](../decision-plugins/README.md) reuse `ConditionEditor` for an optional precondition before the AI or another plugin and a postcondition over its outputs.                                             |
| **A complex rule is hard to verify before saving.** A user needs to try one real record and see which condition determined the result or was skipped.                                   | `ConditionSimulator` sends the selected sample to `@axclogo/eval` and renders its decisive rules and exact short-circuit trace. UIKit never reimplements evaluation, stores evidence or hides evaluator errors.                                               |

Axc edits and validates. It does not implement rule evaluation, call models or store data. For browser simulation,
`ConditionSimulator` delegates to the `@axclogo/eval` function supplied by your app; production execution and persistence
remain host-owned. The framework-free protocol in `@axclogo/uikit/condition/core` is also usable in Node.js.

| Light                                                                                                                                | Dark                                                                                                                                                  |
| ------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| ![Condition editor](https://raw.githubusercontent.com/axclogo/AxcUIKit-TypeScript/main/packages/condition/docs/images/condition.png) | ![Condition editor, dark theme](https://raw.githubusercontent.com/axclogo/AxcUIKit-TypeScript/main/packages/condition/docs/images/condition-dark.png) |

Problems mark the control they belong to (a red `*` at the start of the row for missing input) and explain themselves in a tooltip. AI candidates are previewed before they are applied.

### When to use it

- You need users to build AND/OR filter rules (nested groups, typed fields, ranges, lists, field-to-field comparisons) and save them as JSON.
- You want an LLM to draft those rules from a sentence, with the output constrained by JSON Schema and validated before it is applied.
- Your app already uses [Semi UI](https://semi.design) and you want the builder to match it.

### When not to use it

- You need SQL, MongoDB, CEL or JsonLogic export bundled into the editor, or an evaluator bundled into UIKit. The
  simulator requires the explicit `@axclogo/eval` function supplied by your application;
  [react-querybuilder](https://github.com/react-querybuilder/react-querybuilder) and
  [react-awesome-query-builder](https://github.com/ukrbublik/react-awesome-query-builder) ship formatters and more widgets.
- You want drag-and-drop rule reordering.

## Contents

- [Install](#install)
- [Quick start](#quick-start)
- [The three components](#the-three-components)
- [API reference](#api-reference)
- [Errors](#errors)
- [Interface](#interface)
- [Condition protocol](#condition-protocol)
- [AI assist protocol](#ai-assist-protocol)
- [FAQ](#faq)
- [Development](#development)

## Install

```sh
npm install @axclogo/uikit
```

React 18, `@douyinfe/semi-ui` and `@douyinfe/semi-icons` (`^2.79.0`, developed and tested on 2.79.0) are peer dependencies; Semi UI 2.79.0 does not support React 19.

```sh
npm install react@18 react-dom@18 @douyinfe/semi-ui@2.79.0 @douyinfe/semi-icons@2.79.0
```

Semi's own styles come with its ES build, so your bundler needs no extra Semi CSS import for this package. Import React components from `@axclogo/uikit/condition`, React-free parsers from
`@axclogo/uikit/condition/core`, and the stylesheet from `@axclogo/uikit/condition/styles.css`. The package has no root entry.
Pin an exact npm version when upgrades must be controlled.

Node.js 22.18+ is required for installation and development. The browser runtime code targets ES2022.

## Quick start

```tsx
import { useState } from 'react';
import { Button } from '@douyinfe/semi-ui';
import { ConditionEditor, emptyCondition, parseCondition, type ConditionField } from '@axclogo/uikit/condition';
import '@axclogo/uikit/condition/styles.css';

const fields: ConditionField[] = [
	{ name: 'title', label: '标题' },
	{ name: 'price', label: '价格', dataType: 'number' },
];

export function Filter() {
	const [value, setValue] = useState(emptyCondition);
	return (
		<>
			<ConditionEditor fields={fields} value={value} onChange={setValue} />
			<Button onClick={() => save(parseCondition(value, { fields }))}>保存</Button>
		</>
	);
}
```

`onChange` may emit unfinished drafts. The editor marks problems on their controls. `parseCondition` returns the
original typed value or throws `ConditionValidationError`; model candidate parsing and request construction throw the
same `UIKitError` subclass. There is no union-result parser path.

## The four components

| Component                   | Purpose                                                     | External work                                      |
| --------------------------- | ----------------------------------------------------------- | -------------------------------------------------- |
| `ConditionEditor`           | Edit a condition tree                                       | None                                               |
| `ConditionAssist`           | Edit a condition tree with an AI assistant                  | Calls the host model on Generate                   |
| `ConditionSimulator`        | Run a selected sample and explain the exact execution trace | Calls the supplied `@axclogo/eval` function on Run |
| `ConditionSimulationResult` | Read-only view of an already completed external simulation  | None; never evaluates                              |

### ConditionEditor

```tsx
<ConditionEditor fields={fields} value={value} onChange={setValue} maxLevels={3} allowNot={false} />
```

### ConditionAssist

```tsx
const assist: AssistTransport = {
	models: [{ id: 'model-a', label: '模型 A', provider: '供应商' }],
	// Call your model and resolve to the parsed JSON object it returned.
	generate: (request, signal) => myModelClient.json(request, { signal }),
};

<ConditionAssist fields={fields} value={value} onChange={setValue} assist={assist} />;
```

The candidate is previewed (and can be edited) first. Only applying it calls `onChange`.

### ConditionSimulator

Install the official `@axclogo/eval` npm package, then pass its real WebAssembly export directly. UIKit has no evaluator
dependency, so apps that do not render the simulator do not load WASM.

```sh
npm install @axclogo/eval
```

```tsx
import { simulateCondition } from '@axclogo/eval';
import { ConditionSimulator } from '@axclogo/uikit/condition';

const [sampleId, setSampleId] = useState<string | null>('order-42');

<ConditionSimulator
	fields={fields}
	value={value}
	samples={[{ id: 'order-42', label: '订单 #42', record: order }]}
	selectedSampleId={sampleId}
	onSelectedSampleIdChange={setSampleId}
	simulate={simulateCondition}
	onEvidence={keepSnapshots ? saveSnapshot : undefined}
/>;
```

The result shows the final match, every decisive rule, group logic (全部满足 / 任一满足 / 不全满足 / 都不满足), the short-circuit position and nodes that were
not evaluated. A result disappears as soon as its condition, catalog, executor or selected record changes, so stale
output is never presented as current. Invalid conditions and records remain evaluator errors; the component displays
the error and forwards its original value through `onError`. Evidence is opt-in and is never retained by UIKit.
Evidence outcomes use `succeeded` or `failed`; plugin replies use `ok` or `failed`.

### ConditionSimulationResult

Use this read-only component for a decision that has already completed. It performs no evaluation and accepts the real
`simulateCondition` result together with the condition and catalog that produced it.

```tsx
import { ConditionSimulationResult } from '@axclogo/uikit/condition';

<ConditionSimulationResult fields={fields} value={value} result={simulation} record={record} />;
```

It shows the same outcome, decisive rules and exact short-circuit trace as `ConditionSimulator`. With `record`, every
rule also shows its left value and fixed or referenced right value; negated groups show their result before and after
negation. Omit `record` to show rules without values. A result whose paths, node kinds, fields, operators, group logic,
child results, short-circuit structure or decisive-rule set do not match `value` throws `TypeError`.

### Host-provided issues

`ConditionEditor` and `ConditionAssist` accept `additionalIssues?: readonly Issue[]`. Paths are relative to the condition
root, for example `['rules', 0, 'value']`. Built-in and host issues appear together on the matching field, operator,
value source, value, referenced field or group. A path that no longer exists falls back to the nearest visible ancestor.
Issues never change `value` or appear in emitted conditions.

```tsx
<ConditionEditor
	fields={fields}
	value={value}
	onChange={setValue}
	additionalIssues={[{ code: 'event.unavailable', path: ['rules', 0, 'field'], message: '该事件不提供此字段' }]}
/>
```

`Issue.message` is optional host display text. Without it, built-in codes use UIKit's Chinese messages and unknown
codes display their code.

## API reference

See the maintained [React interface](./api/index.api.md) and [core interface](./api/core.api.md) for all exports.
Public names have no `Axc` prefix: `ConditionEditor`, `ConditionAssist`, `ConditionSimulator`, `ConditionSimulationResult`, `ConditionValue`,
`ConditionRule`, `ConditionIssue`, `ConditionIssueCode`, `ConditionIssueParams`, `ConditionExpectedType`,
`ConditionValidationError` and `AssistAction`. Paths use the shared `IssuePath`; issues extend the shared `Issue`.

### Component props

The two editors take the catalog props plus required `value` and `onChange`, optional `disabled`, `readOnly` and
`additionalIssues`. Use `readOnly` explicitly for a non-editable view. All components forward a root `ref`, merge
`className` and `style`, and pass native HTML attributes to their root element. The simulator has a separate controlled
sample and execution contract; `ConditionSimulationResult` takes `result` and optional `record` instead.

| Prop               | Type                                | Notes                                                                                           |
| ------------------ | ----------------------------------- | ----------------------------------------------------------------------------------------------- |
| `fields`           | `ConditionField[]`                  | The fields users can filter on. Names must be unique.                                           |
| `maxLevels`        | `number` (default `5`)              | Maximum group depth, including the root.                                                        |
| `allowNot`         | `boolean` (default `true`)          | `false` hides 不全满足 and 都不满足 and rejects `not: true` (editor, parser and schema).        |
| `value`            | `ConditionValue`                    | Controlled value. Update it immutably.                                                          |
| `onChange`         | `(value) => void`                   | Required; use `readOnly` for a non-editable view.                                               |
| `disabled`         | `boolean`                           | Keeps the layout, disables every control.                                                       |
| `readOnly`         | `boolean`                           | Disables every control and hides add/remove buttons and the assistant.                          |
| `allowEmpty`       | `boolean` (`ConditionEditor*` only) | Accept an empty root group. Nested groups are never empty. Assist candidates must be non-empty. |
| `additionalIssues` | `readonly Issue[]` (editors)        | Host problems relative to the condition root; displayed with built-in issues.                   |
| `assist`           | `AssistTransport` (`*Assist` only)  | Model list and `generate` callback for the assistant.                                           |

`ConditionSimulator` additionally takes `samples`, controlled `selectedSampleId` /
`onSelectedSampleIdChange`, and the `simulateCondition` function as `simulate`. Optional `onResult`, `onError` and
`onEvidence` callbacks expose the exact evaluator outputs. Sample ids must be non-empty and unique; ambiguous
configuration throws `TypeError` instead of choosing a record.

### `ConditionField`

```ts
type ConditionField = {
	name: string; // unique key, used verbatim (dots are not paths)
	label: string;
	dataType?: 'string' | 'number' | 'boolean' | 'date' | 'datetime' | 'enum' | 'array' | 'object'; // default 'string'
	description?: string;
	disabled?: boolean; // shown but not selectable; rules using it are invalid
	operators?: ConditionOperator[]; // replaces the built-in operators
	options?: ConditionOption[]; // only for 'string' | 'enum' | 'array'
	valueSources?: Array<'value' | 'field'>; // default ['value']
};
```

`options` holds string options, so it is only allowed on string-valued types. Declaring it on
`number`, `boolean`, `date`, `datetime` or `object` is a TypeScript error and a runtime `TypeError`.

### Core functions (`@axclogo/uikit/condition` and `@axclogo/uikit/condition/core`)

| Function                                                           | Purpose                                                                |
| ------------------------------------------------------------------ | ---------------------------------------------------------------------- |
| `emptyCondition()`                                                 | `{ combinator: 'and', not: false, rules: [] }`, a draft.               |
| `validateCondition(value, catalog, { allowEmpty }?)`               | Returns every `ConditionIssue`; `[]` means valid.                      |
| `parseCondition(value, catalog, { allowEmpty }?)`                  | Returns the original typed value or throws `ConditionValidationError`. |
| `conditionSchema(catalog)`                                         | JSON Schema 2020-12 for model output. Still parse the result.          |
| `operatorsFor(field)`                                              | The operators the editor, schema and parser use for a field.           |
| `conditionAssistRequest({ model, requirement, current, catalog })` | Builds `{ model, prompt, response_schema }`.                           |
| `parseConditionResult(input, catalog)`                             | Returns `{ explanation, value }` or throws `ConditionValidationError`. |
| `formatIssue(issue)` / `formatPath(path)`                          | Chinese issue message / `$.rules[0].value`.                            |

React-only exports: the four components, `AssistAction` and their prop types. `conditionCatalogForEval(catalog)`
is the explicit Eval boundary adapter: it maps public field `options` to Eval's `values` without changing the
public catalog. `ConditionSimulator` applies it automatically. `ConditionFieldsExecutor` types the Eval
`conditionFields(condition, catalog, allowEmpty)` query, which returns depth-first unique field and reference-target
names independently of short-circuiting.

## Errors

Validators never stop at the first problem. Each issue has:

```ts
type ConditionIssue = { code: ConditionIssueCode; path: Array<string | number>; params?: object };
// e.g. { code: 'type', path: ['rules', 0, 'value'], params: { expected: 'number' } }
```

Request builders throw `ConditionValidationError` (a `UIKitError`) with an `issues` array. Its
`message` (`$.rules[0].value: type`) is for logs only. Branch on `code`, show `formatIssue(issue)`.

| Code               | Params     | Meaning                                                                     |
| ------------------ | ---------- | --------------------------------------------------------------------------- |
| `type`             | `expected` | Wrong JSON type (`object`, `array`, `string`, `number`, `boolean`, `null`). |
| `unknownKey`       | `key`      | Property not in the protocol.                                               |
| `required`         |            | Missing value or blank text.                                                |
| `empty`            |            | Empty group or list.                                                        |
| `duplicate`        | `value`    | Repeated list item.                                                         |
| `combinator`       |            | Not `and` / `or`.                                                           |
| `tooDeep`          | `max`      | Deeper than `maxLevels`.                                                    |
| `negationDisabled` |            | `not: true` while `allowNot` is false.                                      |
| `unknownField`     | `field`    | Unknown or disabled field.                                                  |
| `unknownOperator`  | `operator` | Operator not offered for the field.                                         |
| `fieldRefInvalid`  |            | Field reference not allowed or target missing / of another type.            |
| `fieldRefRequired` |            | The field only accepts field references.                                    |
| `rangeLength`      |            | A range needs two values.                                                   |
| `rangeOrder`       |            | Lower bound greater than upper bound.                                       |
| `option`           | `value`    | Not an enabled option.                                                      |
| `date`             |            | Not a real `YYYY-MM-DD` date.                                               |
| `datetime`         |            | Not an ISO datetime with seconds and an offset.                             |
| `regex`            |            | Does not compile as a JavaScript `RegExp`.                                  |

Configuration mistakes (duplicate field names, `options` on a number field, `maxLevels: 0`)
are programming errors and throw `TypeError`, also during render.

## Interface

The interface is Chinese only; there are no locale options. Every control is a Semi UI control and there is nothing to replace.

| Part                                                                                                                            | Semi control                                                                                                                                                                                                                                                     |
| ------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Field, operator                                                                                                                 | `Select` (the field list filters as you type)                                                                                                                                                                                                                    |
| Text                                                                                                                            | `Input`                                                                                                                                                                                                                                                          |
| Number                                                                                                                          | `Input` with `inputMode="decimal"`; the draft stays as typed and text that is not a number stays text so validation reports it                                                                                                                                   |
| Word lists                                                                                                                      | `TagInput` (Enter adds a word, a multi-line paste adds one word per line, blanks and repeats drop)                                                                                                                                                               |
| Option lists                                                                                                                    | `Select` (multiple, filter, clearable)                                                                                                                                                                                                                           |
| Date, datetime                                                                                                                  | `DatePicker` (datetimes show local time and are stored as UTC ISO strings)                                                                                                                                                                                       |
| Group logic                                                                                                                     | `Select` (size small) shown as a blue vertical two-character marker (全部 / 任一 / 不全 / 都不) on the group's left bracket; the menu and hover title use the full names 全部满足, 任一满足, 不全满足, 都不满足; the last two are hidden with `allowNot={false}` |
| Delete                                                                                                                          | `Button` borderless small, `type="danger"`, `IconDelete`; add, generate, apply and cancel are borderless small; the AI model is a provider → model `Cascader` with search                                                                                        |
| A rule is one line: field, operator, optional value source, value and delete, all `size="small"`. Validation never adds a line: |

- A rule or group with a problem puts a red `*` at its start; the group's `*` carries its message in a tooltip.
- The control with a problem turns red (`validateStatus="error"`) and its message appears in a tooltip on hover or focus.
- Problems of a whole group (for example an empty group) appear as a red `*` in that group's action row, below its rules.
  Each group draws a blue bracket on its left with the group logic in the middle; every rule and nested group hangs off it. An empty group is a single row: logic marker, red `*` and the add buttons. Nested groups are dashed blocks with 添加条件 / 添加条件组 and delete at their bottom; negation changes no colour. The "add group" button is hidden once `maxLevels` is reached.
  Import `@axclogo/uikit/condition/styles.css`. It contains layout only (gaps, widths, borders) and uses Semi CSS variables, so Semi's light and dark themes apply without extra props.

## Condition protocol

```json
{
	"combinator": "or",
	"not": false,
	"rules": [
		{ "field": "title", "operator": "contains", "value": "alpha" },
		{ "field": "price", "operator": "between", "value": [10, 20] },
		{ "combinator": "and", "not": true, "rules": [{ "field": "status", "operator": "null", "value": null }] }
	]
}
```

- Groups have exactly `combinator`, `not` and `rules`. Rules have `field`, `operator`, `value` and optionally `valueSource: "field"`. Nothing else, and no node IDs.
- Values keep their type: numbers are numbers, booleans are booleans, everything else is a string. Nothing is coerced.
- Operator shapes: `none` → `null`; `scalar` → one value; `list` → non-empty, unique array; `range` → `[from, to]` with `from ≤ to`.
- `date` is `YYYY-MM-DD`. `datetime` is ISO with seconds and `Z` or `±HH:mm`. The editor shows local time and stores UTC.
- `array` fields with `options` are option sets (`hasAny`, `hasAll`, `hasNone`); without `options` they are text lists (`contains`, `doesNotContain`, `containsAny`, `containsAll`).
- `object` fields offer only `null` and `notNull`.
- A rule may compare with another field only if the field's `valueSources` includes `'field'`; the target must be enabled and of the same `dataType`.
- Custom operators declare `name`, `valueShape` and optionally `label`. Axc validates the shape; you implement the semantics.

| `dataType`          | Built-in operators                                                                                                                        |
| ------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| `string`            | `=` `!=` `contains` `doesNotContain` `beginsWith` `endsWith` `regex` `notRegex` `in` `notIn` `containsAny` `containsAll` `null` `notNull` |
| `number`            | `=` `!=` `>` `>=` `<` `<=` `between` `notBetween` `isZero` `isNotZero` `null` `notNull`                                                   |
| `date`, `datetime`  | `=` `!=` `>` `>=` `<` `<=` `between` `notBetween` `null` `notNull`                                                                        |
| `boolean`           | `=` `!=` `null` `notNull`                                                                                                                 |
| `enum`              | `=` `!=` `in` `notIn` `null` `notNull`                                                                                                    |
| `array` + `options` | `hasAny` `hasAll` `hasNone` `null` `notNull`                                                                                              |
| `array`             | `contains` `doesNotContain` `containsAny` `containsAll` `null` `notNull`                                                                  |
| `object`            | `null` `notNull`                                                                                                                          |

This table is the same as `@axclogo/eval/operators.json` from the complete AxcEval 0.5 source package, the evaluator's frozen operator protocol; the test suite compares them entry by entry. Eval expects `values`; map `options` to `values` only at that external dependency boundary.

`conditionSchema(catalog)` is generated from the same operator table as the parser. It cannot express
range order, regex syntax, calendar validity or datetime offsets, so schema-valid output must still go through `parseCondition`.

## AI assist protocol

```ts
interface AssistTransport {
	models: ModelOption[]; // { id, label, provider? }; ids are opaque to Axc
	generate(request: AssistRequest, signal: AbortSignal): Promise<unknown>;
}
interface AssistRequest {
	model: string;
	prompt: string;
	response_schema: object; // JSON Schema of { explanation: string, value: … }
}
```

- `generate` must resolve to parsed JSON, not text and not an HTTP envelope. Axc does not strip Markdown fences, unwrap strings, fix fields or retry.
- An invalid answer shows its issues and cannot be applied:

- A rejected promise shows your error message.
- **Cancel waiting**, a change to the edited value, disabling the editor, or unmounting aborts `signal` and ignores the late result. Whether the provider stops (and stops billing) is up to you.
- If you switch between records, give the component a `key` per record so drafts do not carry over.

## FAQ

**Why must I call `parseCondition` myself?** The editor needs to hold drafts (a rule without a value yet). Saving is your decision, so validation is explicit.

**Is `regex` safe?** Axc only checks that the pattern compiles as a JavaScript `RegExp`. It cannot detect catastrophic backtracking (ReDoS). If you evaluate user-supplied patterns on a server, use a linear-time engine (for example RE2), a timeout, or disable the regex operators via `field.operators`.

**Why does the protocol have no node IDs?** IDs would leak editor state into stored data and model prompts. The editor keeps stable React keys internally, so deleting a row never hands its state to a neighbour.

**What happened to the "multi-word" mode?** It merged same-field `contains` rules implicitly and could not be controlled by the host. To enter many words at once, use the built-in list operators `containsAny` (包含任一) and `containsAll` (包含全部): the value is a list of words matched as case-insensitive substrings. On free-text arrays they are labelled 任一项包含任一词 / 任一项包含全部词.

**Does it work with server rendering?** Yes. Components render without browser APIs; the assistant only runs in event handlers.

**Can I use it without React?** Use `@axclogo/uikit/condition/core`: types, validation, schemas, prompts and Chinese messages with no dependencies.

**Which React versions are supported?** React 18 only, because Semi UI 2.79.0 does not run on React 19.

## Development

```sh
npm ci            # also builds dist/ via `prepare`
npm run verify    # everything CI runs; see AGENTS.md for each rule and its check
npm run check     # TypeScript + boundary rules + ESLint + knip
npm run api       # update the Condition interface reference in packages/condition/api/ after an intended API change
npm test          # all tests on React 18
npm run build     # dist/: ESM, CSS and .d.ts
npm run format    # Prettier
npm run dev       # demo at http://127.0.0.1:5178/#condition
npm run demo:build # build once; then open packages/condition/demo/index.html directly
```

```text
src/core/         protocol: types, operators, validation, schemas, prompts, Chinese text in locales/ (no dependencies)
src/internal/     editor helpers shared by the components
src/components/   the three public components
tests/            node:test + Testing Library + happy-dom
```

License: MIT.

<!-- css-variables:start -->

## Style variables

These are the only supported style adjustments. Set them on the component, an ancestor or `:root`; each default is the `var()` fallback where the package reads it, and Semi tokens in a default follow the host theme. Other classes and values are internal and may change. Generated from `scripts/style-contract.mjs` by `npm run css-variables`.

| Variable                       | Default                           | Adjusts                                      |
| ------------------------------ | --------------------------------- | -------------------------------------------- |
| `--axc-condition-radius`       | `var(--semi-border-radius-large)` | Corner radius of condition groups.           |
| `--axc-condition-border-color` | `var(--semi-color-border)`        | Border color of condition groups.            |
| `--axc-condition-background`   | `var(--semi-color-bg-1)`          | Background of the top-level condition group. |

<!-- css-variables:end -->
