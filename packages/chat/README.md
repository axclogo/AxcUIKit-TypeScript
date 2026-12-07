# Chat

Chat data model, parser and event reducer (React-free core), plus a complete thread UI (`ChatThread`) and its building blocks (`ChatComposer`, `ChatQueue`, `ChatMarkdown`), all on Semi UI.

```ts
import { ChatThread, ChatComposer, ChatQueue } from '@axclogo/uikit/chat';
import { ChatMarkdown } from '@axclogo/uikit/chat/markdown';
import { parseChatMessages, applyChatEvent, safeHref, formatUsage } from '@axclogo/uikit/chat/core';
```

## Host setup

The host loads Semi's stylesheet once and, for dark mode, sets `body[theme-mode="dark"]`. Import the package styles of every package the thread uses:

```ts
import '@douyinfe/semi-ui/dist/css/semi.min.css';
import '@axclogo/uikit/chat/styles.css';
import '@axclogo/uikit/list/styles.css';
import '@axclogo/uikit/feedback/styles.css';
```

Peers: `react`, `react-dom`, `@douyinfe/semi-ui`, `@douyinfe/semi-icons`. `mermaid` (^12) is an optional peer, loaded by a dynamic `import()` only when a closed `mermaid` fence is rendered. Math formulas are not supported. UI text is Chinese. The thread loads `@axclogo/uikit/chat/markdown` lazily (`React.lazy`), so the chat entry does not contain the Markdown renderer.

## Core (`@axclogo/uikit/chat/core`)

The core is React-free and imports nothing external.

### Types

`ChatMessage`, `ChatPart` (`text`, `reasoning`, `tool`, `artifact`, `notice`, `error`, `custom`), `ChatActor`, `ChatAttachment`, `ChatArtifactRef`, `ChatUsage`, `ChatMessageActions`, `ChatPrompt` (with optional `createdAt`/`expiresAt` from `ChatPromptDeadline`), `ChatQueueItem`, `ChatSendMode`, `ChatEvent`, `ChatIssue`, `ChatParseResult`. React keys come only from ids. `ChatPrompt` has no `detail` field; the thread renders extra detail through `renderPromptDetail`.

### `parseChatMessages(input: unknown): ChatParseResult`

Returns `{ messages }` (the same objects, not copies) or `{ issues }`. It never throws and never coerces.

Policy: strict, like the graph and condition parsers.

- Unknown keys, wrong types, unknown part `type`, unknown literals and missing required fields are issues.
- `createdAt` must be an ISO 8601 timestamp with a time zone and a real calendar date.
- `usage` token counts are non-negative integers; `size` and `durationMs` are non-negative finite numbers.
- Message ids are unique; part ids are unique within their message.
- `tool.args`, `tool.output` and `custom.data` accept any value.

Each issue is `{ code, path }` with `code` one of `type`, `required`, `unknown_key`, `enum`, `date`, `range`, `duplicate_id` and `path` like `messages[0].parts[1].text`. Issues come in document order.

### `applyChatEvent(messages, event): ChatMessage[]`

Returns a new array. Inputs are never changed and untouched messages and parts keep their identity.

| Event            | Effect                                                                                                                                                           |
| ---------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `message.upsert` | Replace the message with the same id in place, or append.                                                                                                        |
| `message.remove` | Remove the message.                                                                                                                                              |
| `part.upsert`    | Replace the part with the same id in place, or append.                                                                                                           |
| `part.delta`     | Append `text` to a `text` or `reasoning` part, or `argsPreview` to a `tool` part.                                                                                |
| `message.finish` | Set the status. Parts still `pending` or `running` take the same final status. A given `error` appends a non-retryable `error` part with id `error:<messageId>`. |

Throws `ChatEventError` (`code`: `unknown_message`, `unknown_part`, `invalid_delta`) for an id that is not present and for a delta on a part type that lacks the field.

### `safeHref(href: string): string | undefined`

Returns `href` unchanged for `http(s)://host…`, `mailto:…`, a single-slash path (`/a/b`) and `#anchor`. Everything else returns `undefined`: other schemes, `//host`, relative paths such as `a/b`, backslashes, whitespace and control characters.

### Formatters

- `formatTokens(1234)` → `1.2k`; below 1000 as is, then `k`, `M`, `B` with one decimal and no trailing `.0`.
- `formatUsage({ inputTokens, outputTokens, cachedTokens? })` → `输入 1.2k · 输出 340 · 缓存 800`.
- `formatDuration(ms)` → `850ms`, `1.5s`, `12s`, `1min 5s`, `2min` (minutes are not rolled into hours).

## ChatComposer

```tsx
import { ChatComposer } from '@axclogo/uikit/chat';
import '@axclogo/uikit/chat/styles.css';

<ChatComposer
	threadId={threadId}
	running={running}
	sendModes={['send', 'enqueue', 'priority', 'insert']}
	defaultSendMode="enqueue"
	onSend={async ({ requestId, text, mode, attachments }) => api.send(...)}
	onStop={stop}
	upload={(file, signal) => api.upload(file, signal)}
/>;
```

| Prop                       | Description                                                                                                                                                                                                                                                                                                                                                 |
| -------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `threadId`                 | Drafts are kept per thread while the composer stays mounted.                                                                                                                                                                                                                                                                                                |
| `running`                  | With `onStop`, shows a stop button.                                                                                                                                                                                                                                                                                                                         |
| `sendModes`                | Non-empty list of `'send' \| 'enqueue' \| 'priority' \| 'insert'`. One mode renders a plain button, several a split button whose menu lists the other modes. Empty throws `TypeError`.                                                                                                                                                                      |
| `defaultSendMode`          | Mode of the primary button and the submit key. Required and one of `sendModes` when there are several modes, otherwise `TypeError`.                                                                                                                                                                                                                         |
| `onSend(payload)`          | `payload = { requestId, text, mode, attachments }`. Resolve to clear the submitted draft and refocus; a subsequent edit or replacement survives an older result. A rejection keeps the draft and shows its message in a tooltip on the send button. `requestId` stays the same while text, attachments and mode are unchanged, and is a new UUID otherwise. |
| `onStop`                   | Called by the stop button while `running`. While attachments upload, the same button reads cancel and aborts the upload instead.                                                                                                                                                                                                                            |
| `upload(file, signal)`     | Called once per file when sending, sequentially. Without it there is no attachment entry. A file that uploaded is not uploaded again on retry. A failure keeps the draft and marks that file red with the reason in a tooltip.                                                                                                                              |
| `accept`                   | File types for the picker, drops and paste (`image/*,.pdf`).                                                                                                                                                                                                                                                                                                |
| `disabledReason`           | Disables the composer and explains in a tooltip.                                                                                                                                                                                                                                                                                                            |
| `inputLabel`               | Accessible name of the input. Default 消息.                                                                                                                                                                                                                                                                                                                 |
| `tools`                    | Host controls at the start of the input bar (model picker, mode switch). Clicks there never open the file picker.                                                                                                                                                                                                                                           |
| `ref`                      | `ChatComposerHandle`: `getDraft()`, `setDraft(draft, expected?)`, `setText(text)` replaces the draft text (attachments stay), `insertText(text)` inserts at the caret or appends, `focus()`.                                                                                                                                                                |
| `placeholder`, `submitKey` | `submitKey` is `'enter'` (default, Shift+Enter inserts a newline) or `'mod-enter'`.                                                                                                                                                                                                                                                                         |

Enter never sends while an input method composes text. Image previews use object URLs that are revoked exactly once. An in-flight send is bound to its thread: after a thread switch or unmount it never changes the new thread's draft or state.

### Complete drafts and asynchronous queue recall

`ChatComposerDraft` is `{ text: string; attachments: readonly (ChatAttachment | File)[] }`. Uploaded attachments are displayed, removable and sent directly; pending local `File` objects require `upload`. Order is preserved. `getDraft()` returns a detached `ChatComposerDraftSnapshot` with `threadId` and `revision` as well as that content. Successfully uploaded files are returned as `ChatAttachment` objects; remaining files stay local.

`setDraft(draft)` atomically replaces the active thread's content and returns `true`. It aborts in-progress uploads, releases their local image URLs and clears obsolete send errors. It does not delete remote attachments or cancel a backend request already accepted by `onSend`. An older send result cannot clear a new draft or change a newer send's loading/error state.

For asynchronous recall, capture `const expected = composerRef.current!.getDraft()` before confirmation and cancellation. After the host atomically cancels the pending queue item, call `composerRef.current?.setDraft({ text: item.text, attachments: item.attachments ?? [] }, expected)`. This returns `false` without changing content if the active `threadId` or content revision differs. The host must retain the returned queue item for recovery when replacement fails; cancellation is not undone by UIKit. Typing, choosing/removing files, setting content and successful send clearing advance the revision, even when the text later returns to its earlier value.

Drafts are isolated by `threadId` only while this composer stays mounted. The host owns persistence across unmounts. Capture the handle before unmount if needed: its `getDraft()` remains readable for saving the last snapshot, while `setDraft()` returns `false` after unmount. React clears `composerRef.current` on unmount. Do not reuse a saved snapshot's revision as a persistent version after remounting.

## ChatQueue

```tsx
<ChatQueue items={queue} actions={{ reorder, edit, recall, remove, retry, steer }} />
```

`items` are `ChatQueueItem`s, shown in two labelled groups (queued, insert). `status` accepts the built-in `pending`, `accepted`, `running` and `failed` values or a host-defined string; `statusLabel` overrides the displayed text, and an unlabelled custom status is shown as supplied. `capabilities` is a partial map of `reorder`, `edit`, `remove`, `retry`, `steer` and `recall` to booleans. An omitted capability keeps the built-in status/mode default; a custom status exposes no actions until the host declares them. Explicit `false` suppresses a legacy action, while explicit `true` can enable an action such as `retry` for an aborted item. Callbacks are still required, steering still requires queue mode and stays disabled for attachments, and `running` items never expose item actions or drag handles.

Every control shows only when its callback exists:
`reorder(ids)` adds drag handles (SortableList, also ArrowUp/ArrowDown on the handle) plus move up, move down and set-as-next, and receives the ids of the changed group in their new order; `edit(id, text)` inline edit (Enter saves unless composing, Escape cancels, a rejection keeps the field open); `remove(id)` after a Popconfirm; `retry(id)` on failed items, whose error shows in a tooltip; `steer(id)` turns a queued item into an insert and is disabled with an explanation for items with attachments. A rejected callback shows an error toast. `recall(item)` adds a separate **取回** button for pending items, receives the full item including attachments and prevents duplicate invocation while pending. The host owns overwrite confirmation, atomic cancellation and draft replacement. UIKit never edits or removes the item itself; `edit(id, text)` remains inline editing.

```tsx
const queue: ChatQueueItem[] = [
	{
		id: 'job-42',
		text: '继续生成报告',
		mode: 'queue',
		status: 'aborted',
		statusLabel: '已中止',
		capabilities: { retry: true, edit: false },
	},
];
```

## Markdown (`@axclogo/uikit/chat/markdown`)

```tsx
import { ChatMarkdown } from '@axclogo/uikit/chat/markdown';
import { json } from '@codemirror/lang-json';

<ChatMarkdown text={text} streaming={running} languages={{ json: json() }} />;
```

| Prop            | Type                                                                      | Description                                                                                                                        |
| --------------- | ------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| `text`          | `string`                                                                  | Markdown source.                                                                                                                   |
| `streaming`     | `boolean`                                                                 | While true the last block is repaired with `remend` and Mermaid fences show their source.                                          |
| `Link`          | `ComponentType<{ href: string; children: ReactNode }>`                    | Link component. Default: Semi `Typography.Text` link, new tab, `rel="noopener noreferrer"`. Receives only `safeHref`-allowed URLs. |
| `protocolLinks` | `Record<string, ComponentType<{ href: string; children: ReactNode }>>`    | Custom protocol components keyed by lowercase scheme without `:`. The host validates entity, parameters and permissions.           |
| `languages`     | `Record<string, Extension>` or `(name: string) => Extension \| undefined` | CodeMirror language extensions by fence name, supplied by the host and kept stable. Default: plain monospace.                      |

Behavior:

- Rendering uses Semi `MarkdownRender` with `format="md"` (plain Markdown, no MDX expressions or imports), so headings, paragraphs, links and tables are Semi components; tables are an unpaginated small Semi `Table`. `MarkdownRender` compiles with `new Function`; a Content Security Policy must allow `unsafe-eval`.
- The text is split into top-level blocks at blank lines outside code fences (a blank line inside a list or before an indented continuation does not split). Finished blocks are memoized, so only the last block re-renders while text grows.
- GFM: tables, task lists (read-only Semi Checkbox), strikethrough, autolinks. Raw HTML is shown as text. Images show their alt text only. Link reference definitions resolve across blocks (definitions inside code fences are ignored); footnotes that span blocks are not resolved.
- Code fences render with `CodeBlock` (language label from the fence, copy button, no source button).
- Mermaid: only closed `mermaid` fences render, and not while `streaming` is true. Rendering is debounced by 120 ms, loads `mermaid` with a dynamic `import()` (install the optional peer `mermaid` ^12), uses `securityLevel: 'strict'`, follows `body[theme-mode]` and re-renders on theme change. Stale renders never replace newer ones. On error the message, a 重试 button and a 查看源码/查看图表 toggle appear.
- Math formulas are not supported.

## ChatThread

```tsx
<ChatThread
	threadId={threadId}
	messages={messages}
	actors={actors}
	prompts={prompts}
	queue={queue}
	running={running}
	sendModes={['send', 'enqueue', 'insert']}
	defaultSendMode="send"
	onSend={send}
	onStop={stop}
	upload={upload}
	onRespond={respond}
	onRetry={retry}
	onRegenerate={regenerate}
	onPreviewEdit={previewEdit}
	onEdit={edit}
	onFork={fork}
	onFeedback={feedback}
	queueActions={{ reorder, edit: editQueued, remove, retry: retryQueued, steer }}
	renderPromptDetail={(prompt) => <DiffViewer before={a} after={b} />}
/>
```

The thread fills its parent (or `height`). It is a column of header slot, virtual message list, composer top slot, queue and composer. Use `applyChatEvent` to keep `messages` up to date while the assistant streams.

| Prop                                                                                                                                                    | Description                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| ------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `threadId`                                                                                                                                              | Scroll position and composer draft are kept per thread id.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| `messages`, `actors`                                                                                                                                    | `ChatMessage[]` and `ChatActor[]`. A message whose `actorId` is not in `actors` (system messages excepted) throws `TypeError`. Message ids are the React keys.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| `prompts`                                                                                                                                               | Pending approval and question prompts, rendered after the messages.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| `queue`, `queueActions`                                                                                                                                 | `ChatQueueItem[]` shown above the composer, and the callbacks of `ChatQueue`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| `running`, `sendModes`, `defaultSendMode`, `disabledReason`, `placeholder`, `inputLabel`, `accept`, `upload`, `onStop`                                  | Passed to `ChatComposer` (see below).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| `onSend(payload)`                                                                                                                                       | Sends a message; returns a promise. Without it there is no composer. A rejection keeps the draft and shows its message in a tooltip next to the send button.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| `slots`                                                                                                                                                 | `{ header, empty, composerTop, composerTools }`. `empty` replaces the default Semi `Empty` (shown when there are no messages and no prompts). `composerTools` goes to the composer's `tools`. `composerRef` receives the composer's `ChatComposerHandle`.                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| `renderPart(part, message)`                                                                                                                             | Renders `custom` parts. A `custom` part without it throws `TypeError`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| `renderPromptDetail(prompt)`                                                                                                                            | Extra content inside an approval card, for example a diff.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| `loadArtifact(artifact, signal)`                                                                                                                        | Returns a promise of the artifact's text. Enables the 预览 drawer of artifact cards.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| `Link`, `protocolLinks`, `toolLabel(name)`, `languages`                                                                                                 | Link component (receives only `safeHref`-allowed URLs); custom protocol components for host-validated business actions; display name of a tool (a part's `title` wins; the raw `toolName` shows on header hover/focus and in opened calls); CodeMirror languages for Markdown fences and, under the `json` key, for tool arguments and output. The package never imports a language itself, so without `languages` code is plain monospace.                                                                                                                                                                                                                                                 |
| `onRespond(promptId, { approved: true, option?, reason? } \| { approved: false, reason? } \| { answer })`                                               | Answers a prompt. Without it prompts are read-only. While it runs the clicked button loads; a rejection shows an error toast and the card stays actionable.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| `onCopy(message, text)`, `onRetry`, `onRegenerate`, `onEdit(message, text)`, `onPreviewEdit(message)`, `onFork`, `onFeedback(message, 'good' \| 'bad')` | Message action callbacks. A button shows only when `message.actions` enables it **and** its callback exists. Copy needs only the flag and writes the clipboard unless `onCopy` is given; it is hidden while the message is `pending` or `streaming`. Retry shows only for messages in the `error` status. A rejected callback shows an error toast. `recall(item)` adds a separate **取回** button for pending items, receives the full item including attachments and prevents duplicate invocation while pending. The host owns overwrite confirmation, atomic cancellation and draft replacement. UIKit never edits or removes the item itself; `edit(id, text)` remains inline editing. |
| `height`, `className`                                                                                                                                   | Container size.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |

Rendering:

- Text parts use `ChatMarkdown`; the last text part of a `streaming` message is rendered as streaming.
- Every content block has `data-part-id`; a tool group has `data-part-group` (the id of its first call) and, when opened, each call its own `data-part-id`. Prompt cards are `<section>` regions named by their title with `data-prompt-id`.
- `showActorName(message, previous)` returns whether a message shows its sender's name, for example `false` for consecutive messages of one actor; avatar, time and status stay.
- Reasoning, tool calls and tool groups are quiet collapsed rows and always start collapsed; a panel the user opens stays open (the choice survives scrolling out of the virtual window). The status tag shows only for states that need attention (pending, running, failed, aborted); finished parts show none.
- `tool`: the header shows the label, status and duration. Opened, it shows arguments (`argsPreview` while running), summary (Markdown), raw output as a read-only JSON `CodeBlock`, error and artifact links. Values that `JSON.stringify` rejects show the real error message.
- Two or more consecutive `tool` parts form a group titled `调用 N 个工具` with an overall status (`进行中`, `有失败`, `已中止`; none once all are done). Running and failed calls appear as tags in the collapsed header.
- `artifact` is a card with the title and kind next to a file icon, and below them, aligned with the title, the summary and size with the download link (only `safeHref` URLs). With `loadArtifact` it offers 预览, which opens a medium `Drawer` and shows the loaded text: Markdown for `kind: 'markdown'`, a `CodeBlock` labelled with the kind otherwise; switching artifacts aborts the previous load and a rejection shows its message. Without `loadArtifact` it links to `viewUrl` as 查看. Hosts also import `@axclogo/uikit/drawer/styles.css`. `notice` is a compact Semi `Banner`. `error` is an inline message with `重试` when `retryable` and `onRetry` exists. A message in the `error` status shows its error even when it has content.
- Edit: the edit button turns a message into a text area; Escape cancels (not while an input method composes). Confirming calls `onPreviewEdit` (when given) and shows its description in a danger dialog; only the dialog's confirmation calls `onEdit`.
- Approval cards show title, tool name, risk tag, read-only JSON arguments, the detail slot, `批准`/`拒绝` and an optional reason field (`allowReason`). `approveOptions: [{ id, label }]` replaces 批准 with one button per scope (for example 仅本次 / 本 Agent / 本会话, the first one solid) next to 拒绝; the chosen `id` arrives as `option`. Question cards show options as buttons and a free-text field (`allowFreeText`). Answered and expired prompts are inert. A pending card has a 2 px primary outline over its border and a question icon, so it stands out from messages without looking like an error. With `expiresAt` (ISO time; `createdAt` sets where the window starts, default the first render) the outline is the countdown (`role="progressbar"`): it recedes counterclockwise from the top-left corner, turns warning under 30% and danger under 10%, and is gone when time runs out, while a header tag counts down (`45 秒`, `1 分 05 秒`) every second. At zero the card stops taking answers and shows 已过期 until the host sends the new status.
- The list follows the bottom (within 80px), shows `回到底部` when the user scrolls away, restores the scroll position per `threadId`, and has `role="log"` with `aria-live="polite"`. Thousands of messages stay virtualized.

## Visuals

`ChatThread` is one bordered frame (large radius, content clipped to it). `slots.header` becomes a header bar with a bottom border. Messages sit in a centered 1,120 px column with an 18 px gap. User messages are right-aligned primary-tinted bubbles, assistant messages are bordered cards with a soft shadow, system messages a centered note. Each message has a meta line (name, `HH:mm` from `createdAt`, a tag while streaming, failed or aborted) and actions that appear on hover or keyboard focus. A caret blinks after the streaming text. Reasoning, tool, group, artifact and error parts are cards with a tinted border; calls inside a group are compact steps with a colored left bar. The composer is one bordered box with attachment chips, the input and the attach, stop and send controls. The queue is a compact strip above the composer (counts, next item, quick actions); its expand button opens a Popover with the full sortable list. All styling uses Semi tokens and the package's own `axc-chat-*` classes.

### Host-owned protocol links

`ChatMarkdown` and `ChatThread` accept `protocolLinks`, a stable map from lowercase
custom protocol names (without `:`) to React components receiving `{ href, children }`.
For example, `protocolLinks={{ 'entity-ref': EntityLink }}` lets a host render a
validated entity action. The component must validate the entity, parameters and
current permissions, return the original children for rejected references, and
invoke its own navigation/action instead of emitting an unchecked URL anchor.
Renderer exceptions propagate to the host error boundary.

Safe web/mail/site/anchor links continue through `Link`. Unregistered protocols
remain plain text. JavaScript, VBScript, data, file, blob, filesystem and about URLs,
malformed HTTP/mail links, controls, whitespace and backslashes cannot be enabled
by registration. Protocol components apply to Markdown (including reference links
and streamed blocks), not artifact download URLs. No business schema or permissions
are defined by UIKit.
