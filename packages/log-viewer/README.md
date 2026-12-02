# Log Viewer

`@axclogo/uikit/log-viewer` is a read-only, virtualized log viewer on Semi UI, built on `VirtualList` from `@axclogo/uikit/list`. UI text is Chinese and matches Semi's zh_CN wording.

```tsx
import { LogViewer } from '@axclogo/uikit/log-viewer';
import '@axclogo/uikit/list/styles.css';
import '@axclogo/uikit/log-viewer/styles.css';
```

Host setup: load Semi's CSS, switch dark mode with `body[theme-mode="dark"]`, and import the list stylesheet as well as the log viewer stylesheet. Without `height` or `autoGrow` the viewer fills its parent, so the parent needs a definite height.

## `LogViewer`

| Prop           | Type                      | Description                                                                                                                     |
| -------------- | ------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| `text`         | `string`                  | Log text, split on `\n` or `\r\n`. Exclusive with `lines`.                                                                      |
| `lines`        | `readonly string[]`       | Log lines. Exclusive with `text`.                                                                                               |
| `follow`       | `boolean`                 | Keep the last line in view while lines arrive. Scrolling up pauses; a 跟随 button over the list scrolls to the end and resumes. |
| `wrap`         | `boolean`                 | Wrap long lines (rows are measured). Otherwise one line per row with horizontal scrolling.                                      |
| `onWrapChange` | `(wrap: boolean) => void` | Shows an 自动换行 switch in the toolbar; called with the new value.                                                             |
| `ansi`         | `boolean`                 | Render ANSI SGR colors and bold. Default `true`. When `false`, lines show as given.                                             |
| `maxLines`     | `number`                  | Keep the last N lines (non-negative integer) and show 已省略前 M 行 above them. Line numbers keep counting from the full input. |
| `downloadName` | `string`                  | File name of the download button. The button is shown only when given.                                                          |
| `height`       | `number \| string`        | Fixed height. Exclusive with `autoGrow`.                                                                                        |
| `autoGrow`     | `boolean`                 | Grow with the content up to `maxHeight`. Wrapped lines are not counted, so wrapped content scrolls inside the box.              |
| `maxHeight`    | `number`                  | Largest height in pixels of an `autoGrow` viewer. Default 400.                                                                  |
| `label`        | `string`                  | Accessible name of the log (`role="log"`).                                                                                      |
| `title`        | `ReactNode`               | Content at the start of the header bar, such as a title or line count.                                                          |
| `className`    |                           | Applied to the outer element.                                                                                                   |

Copy and download use the visible text (after `maxLines`) without ANSI escape sequences, or the raw lines when `ansi` is `false`. The download is a Blob object URL that is revoked right after the click.

`LogViewer` throws `TypeError` when both `text` and `lines` are given, when both `height` and `autoGrow` are given, and when `maxLines` is not a non-negative integer.

## ANSI

Supported: reset (0), bold (1, 22), foreground 30–37 / 90–97 / 39, background 40–47 / 100–107 / 49. Colors map to Semi palette tokens (`--semi-<color>-<n>`) and text tokens for the black and white variants. Other well-formed SGR codes (underline, 256 and true color) are ignored. Anything else that starts with ESC is kept as literal text.

## Core

`@axclogo/uikit/log-viewer/core` has no React: `parseAnsi(line)`, `splitLines(text)` and `trimLines(lines, maxLines)`. See [the API reference](api/core.api.md).
