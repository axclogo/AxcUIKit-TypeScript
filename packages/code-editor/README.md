# Code Editor

A controlled text editor backed by CodeMirror 6. Plain text requires just the component. Import the official extension for each language your application uses. For SQL, install `@codemirror/lang-sql`; for Markdown, install `@codemirror/lang-markdown`. Keep extensions stable across renders.

```tsx
import { useRef, useState } from 'react';
import { CodeEditor, type CodeEditorHandle } from '@axclogo/uikit/code-editor';
import '@axclogo/uikit/code-editor/styles.css';
import { sql, PostgreSQL } from '@codemirror/lang-sql';

const language = sql({ dialect: PostgreSQL, schema: { documents: ['id', 'title'] } });

export function Query() {
	const [value, setValue] = useState('SELECT title FROM documents');
	const editor = useRef<CodeEditorHandle>(null);
	return (
		<>
			<CodeEditor
				ref={editor}
				label="Query"
				value={value}
				onChange={setValue}
				language={language}
				wrap
				style={{ minWidth: 320 }}
			/>
			<button type="button" onClick={() => editor.current?.focus()}>
				Focus editor
			</button>
		</>
	);
}
```

The SQL extension provides dialect support and schema-aware completion. Markdown and JSON use `markdown()` and `json()` from their official language packages. Extra CodeMirror extensions can supply completion sources and diagnostics. Without a `theme`, the frame, gutter, selection, cursor and active line use Semi tokens, so the editor follows the host's `body[theme-mode]` switch. Pass `light`, `dark` or `none` to use the CodeMirror themes instead.

`height`, `minHeight` and `maxHeight` accept a pixel number or CSS length. The editable default is 220px; set `autoGrow` with `minHeight` and `maxHeight` to size it to its content. Tab moves focus. Read-only (`readOnly`) renders like a Markdown code block: no line numbers, fold markers, active line or caret, syntax highlighting kept, text still selectable and copyable, and the height follows the content unless you pass `height`. Switching `readOnly` off restores the editing look. Disabled editors leave the tab sequence. Mod-Enter invokes the supplied run callback and Mod-S invokes the save callback. The application owns execution, persistence and error reporting.

`CodeEditor` forwards native div attributes such as `id`, `data-*` and ARIA attributes to its root. `className` and `style` also apply to that root. Its typed ref exposes `focus()` and `getView(): EditorView | undefined`; callers own the lifetime of the returned view.

The shared text-control contract is exported as `SourceTextProps`.

For structured JSON, use the JSON editor's source editor, which renders this component with the JSON extension. JSON parsing and invalid text belong to the JSON editor.

## Styling

Import `@axclogo/uikit/code-editor/styles.css`. The stylesheet provides the `CodeBlock` frame and default editor geometry; colors come from Semi tokens. Size the editor with `height`, `minHeight` and `maxHeight`. Supported style adjustments are listed in [Style variables](#style-variables); other stylesheet values are internal.

Motion does not depend on system settings.

## `CodeBlock`

Read-only code block with an optional `languageLabel` and a copy button (`CopyButton` from `@axclogo/uikit/feedback`). It renders `CodeEditor` read-only, so `language` is a CodeMirror extension supplied by the caller (import it lazily to keep the block's bundle small).

Props: `code`, `languageLabel`, `language`, `label` (accessible name, default 代码), `wrap`, `maxHeight`, `onCopy` (replaces the clipboard write), native div attributes, `className`, `style` and a ref to the root `HTMLDivElement`.

```tsx
import { CodeBlock } from '@axclogo/uikit/code-editor';
<CodeBlock code={source} languageLabel="json" language={json()} wrap maxHeight={320} />;
```

[Public interface](api/index.api.md)

<!-- css-variables:start -->

## Style variables

These are the only supported style adjustments. Set them on the component, an ancestor or `:root`; each default is the `var()` fallback where the package reads it, and Semi tokens in a default follow the host theme. Other classes and values are internal and may change. Generated from `scripts/style-contract.mjs` by `npm run css-variables`.

| Variable                         | Default                            | Adjusts                                           |
| -------------------------------- | ---------------------------------- | ------------------------------------------------- |
| `--axc-code-editor-radius`       | `var(--semi-border-radius-medium)` | Corner radius of the editable editor.             |
| `--axc-code-editor-border-color` | `var(--semi-color-border)`         | Border color of the editor and code block frames. |
| `--axc-code-editor-background`   | `var(--semi-color-bg-0)`           | Background of the editable editor.                |
| `--axc-code-block-radius`        | `var(--semi-border-radius-large)`  | Corner radius of the code block frame.            |
| `--axc-code-block-background`    | `var(--semi-color-bg-1)`           | Code block frame background.                      |

<!-- css-variables:end -->
