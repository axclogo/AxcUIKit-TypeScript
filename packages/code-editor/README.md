# Code Editor

A controlled text editor backed by CodeMirror 6. Plain text requires just the component. Import the official extension for each language your application uses. For SQL, install `@codemirror/lang-sql`; for Markdown, install `@codemirror/lang-markdown`. Keep extensions stable across renders.

```tsx
import { useState } from 'react';
import { CodeEditor } from '@axclogo/uikit/code-editor';
import { sql, PostgreSQL } from '@codemirror/lang-sql';

const language = sql({ dialect: PostgreSQL, schema: { documents: ['id', 'title'] } });

export function Query() {
	const [value, setValue] = useState('SELECT title FROM documents');
	return <CodeEditor label="Query" value={value} onChange={setValue} language={language} wordWrap />;
}
```

The SQL extension provides dialect support and schema-aware completion. Markdown and JSON use `markdown()` and `json()` from their official language packages. Extra CodeMirror extensions can supply completion sources and diagnostics. Without a `theme`, the frame, gutter, selection, cursor and active line use Semi tokens, so the editor follows the host's `body[theme-mode]` switch. Pass `light`, `dark` or `none` to use the CodeMirror themes instead. The editor accepts a CSS height or a pixel number (default 220px when editable); set `autoGrow` with `minHeight` and `maxHeight` to size it to its content. Tab moves focus. Read-only (`readOnly`) renders like a Markdown code block: no line numbers, fold markers, active line or caret, a `--semi-color-fill-0` background with rounded corners and 12px 16px padding, syntax highlighting kept, text still selectable and copyable, and the height follows the content unless you pass `height`. Switching `readOnly` off restores the editing look. Disabled editors leave the tab sequence. Mod-Enter invokes the supplied run callback and Mod-S invokes the save callback. The application owns execution, persistence and error reporting.

The shared text-control contract is exported as `SourceTextProps`.

For structured JSON, use the JSON editor's source editor, which renders this component with the JSON extension. JSON parsing and invalid text belong to the JSON editor.

## `CodeBlock`

Read-only code block with an optional `languageLabel` and a copy button (`CopyButton` from `@axclogo/uikit/feedback`). It renders `CodeEditor` read-only, so `language` is a CodeMirror extension supplied by the caller (import it lazily to keep the block's bundle small). Props: `code`, `languageLabel`, `language`, `label` (accessible name, default 代码), `wordWrap`, `maxHeight`, `onCopy` (replaces the clipboard write) and `className`.

```tsx
import { CodeBlock } from '@axclogo/uikit/code-editor';
<CodeBlock code={source} languageLabel="json" language={json()} maxHeight={320} />;
```

[Public interface](api/index.api.md)
