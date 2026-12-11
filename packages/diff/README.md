# Diff

`@axclogo/uikit/diff` is a read-only diff viewer built on CodeMirror merge views and Semi UI. `@axclogo/uikit/diff/core` parses unified diffs and computes line diffs without React. UI text is Chinese and matches Semi's zh_CN wording.

```tsx
import { DiffViewer } from '@axclogo/uikit/diff';
import '@axclogo/uikit/diff/styles.css';
```

Host setup: load Semi's CSS and switch dark mode with `body[theme-mode="dark"]`. Colors come from Semi tokens, so the viewer follows the host theme.

## `DiffViewer`

Pass `before` and `after` together, or `hunks`, or neither with `binary`.

| Prop              | Type                        | Description                                                                                          |
| ----------------- | --------------------------- | ---------------------------------------------------------------------------------------------------- |
| `before`          | `string`                    | Text before the change. Requires `after`.                                                            |
| `after`           | `string`                    | Text after the change. Requires `before`.                                                            |
| `hunks`           | `DiffHunk[]`                | Hunks of a unified diff, for example from `parseUnifiedDiff`. Exclusive with `before`/`after`.       |
| `binary`          | `boolean`                   | Shows 二进制文件，无法显示差异 instead of content. No content may be given.                          |
| `truncated`       | `boolean`                   | Shows 差异已截断 above the content that is given.                                                    |
| `view`            | `'unified' \| 'split'`      | Layout. Default `unified`.                                                                           |
| `onViewChange`    | `(view: DiffView) => void`  | Shows a segmented 统一/并排 switch and reports the choice. Without it the layout is fixed.           |
| `stats`           | `{ added, removed }`        | Shown as `+N` and `−N`. `diffStats(hunks)` computes them.                                            |
| `language`        | CodeMirror `Extension`      | Language support, for example `json()`. Keep it stable across renders. Token colors use Semi tokens. |
| `wrap`            | `boolean`                   | Wrap long lines to the available width. Default false.                                               |
| `label`           | `string`                    | Accessible name. Default 差异.                                                                       |
| `maxHeight`       | `number \| string`          | Longer diffs scroll.                                                                                 |
| `onCopy`          | `(text: string) => unknown` | Replaces the clipboard write of the copy button.                                                     |
| `className`       | `string`                    | Applied to the outer element.                                                                        |
| `style`           | `CSSProperties`             | Applied to the outer element.                                                                        |
| native attributes | React div attributes        | Forwarded to the outer element.                                                                      |
| `ref`             | `Ref<HTMLDivElement>`       | Identifies the outer element.                                                                        |

The view is read-only, selectable and copyable. The copy button copies `after` for texts and the reconstructed unified diff for `hunks`.

With `hunks`, each hunk starts with its `@@ -a,b +c,d @@` header on both sides. The split view therefore shows only the context the hunks carry, not the whole file, and line numbers are hidden.

`DiffViewer` throws `TypeError` when texts and hunks are both given, when only one of `before` and `after` is given, when nothing is given without `binary`, and when `binary` is combined with content.

## Core

- `parseUnifiedDiff(text)` returns `DiffHunk[]` (`oldStart`, `oldLines`, `newStart`, `newLines`, `lines` of `{ type: 'context' | 'add' | 'remove', text, noNewline? }`). File headers (`diff`, `index`, `---`, `+++`, mode and rename lines) between hunks are skipped. Malformed headers, unknown prefixes and hunks that do not match their header counts throw `DiffParseError` with the 1-based `line`. The error extends `UIKitError`; its `issues` contain a camelCase `code`, a zero-based input-line `path`, and `params.line`.
- `diffLines(before, after, context = 3)` computes a minimal line diff (Myers) and groups changes into hunks with `context` lines around them. LF and CRLF are equivalent, but the final terminator is significant: texts that differ only in that terminator replace the last line and mark the unterminated side with `noNewline`. Empty text and one empty terminated line are also distinct.
- `diffStats(hunks)` returns `{ added, removed }`.

## Interactive example

Run `npm run dev` and open [Diff](http://127.0.0.1:5178/#diff).

`DiffViewer` compares the supplied text without adding a terminal newline. A missing
final newline can therefore mark the previous last line as changed when text is
appended. CodeMirror normalizes CRLF/LF for display and comparison; this is not a
byte-level comparison. Copy preserves the original `after`, including its line
endings. Hunk rendering respects each side's final `noNewline` flag; synthetic
hunk headers separate context blocks rather than representing original file text.

Use `wrap` to wrap long lines to the available width in either layout. It is false
by default, matching CodeEditor. Wrapped content remains selectable and scrolls
vertically within `maxHeight`; unwrapped content scrolls horizontally.

## Styling

The package stylesheet uses Semi tokens for colors. Supported style adjustments
are listed in [Style variables](#style-variables); other stylesheet values are
internal. Motion does not depend on system settings.

<!-- css-variables:start -->

## Style variables

These are the only supported style adjustments. Set them on the component, an ancestor or `:root`; each default is the `var()` fallback where the package reads it, and Semi tokens in a default follow the host theme. Other classes and values are internal and may change. Generated from `scripts/style-contract.mjs` by `npm run css-variables`.

| Variable                       | Default                           | Adjusts                               |
| ------------------------------ | --------------------------------- | ------------------------------------- |
| `--axc-diff-radius`            | `var(--semi-border-radius-large)` | Corner radius of the viewer frame.    |
| `--axc-diff-border-color`      | `var(--semi-color-border)`        | Border color of the frame and header. |
| `--axc-diff-background`        | `var(--semi-color-bg-1)`          | Frame background.                     |
| `--axc-diff-header-background` | `var(--semi-color-bg-0)`          | Header bar background.                |

<!-- css-variables:end -->
