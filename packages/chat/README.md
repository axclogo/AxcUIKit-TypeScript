# Chat

Chat data model, strict parser and immutable event reducer (React-free core), plus a complete thread UI (`ChatThread`) and its building blocks (`ChatComposer`, `ChatQueue`, `ChatMarkdown`), all on Semi UI.

```ts
import { ChatThread, ChatComposer, ChatQueue } from '@axclogo/uikit/chat';
import { ChatMarkdown } from '@axclogo/uikit/chat/markdown';
import {
	parseChatMessages,
	applyChatEvent,
	safeHref,
	formatUsage,
	ChatValidationError,
} from '@axclogo/uikit/chat/core';
```

## Host setup

The host loads Semi's stylesheet once and, for dark mode, sets `body[theme-mode="dark"]`. Import the package styles of every package the thread renders; Markdown code fences use the Code Editor `CodeBlock`, so its stylesheet is required too:

```ts
import '@douyinfe/semi-ui/dist/css/semi.min.css';
import '@axclogo/uikit/chat/styles.css';
import '@axclogo/uikit/list/styles.css';
import '@axclogo/uikit/feedback/styles.css';
import '@axclogo/uikit/drawer/styles.css';
import '@axclogo/uikit/code-editor/styles.css';
```

Peers: `react`, `react-dom`, `@douyinfe/semi-ui`, `@douyinfe/semi-icons`. `mermaid` (^12) is an optional peer, loaded by a dynamic `import()` only when a closed `mermaid` fence is rendered. Math formulas are not supported. UI text is Chinese. The thread loads `@axclogo/uikit/chat/markdown` lazily, so the chat entry does not contain the Markdown renderer.

`ChatThread`, `ChatQueue`, `ChatMarkdown` and `ChatComposer` forward native div attributes, `className`, `style` and a root DOM `ref`. `ChatComposer.handleRef` separately exposes its imperative draft handle.

## Core (`@axclogo/uikit/chat/core`)

The core is React-free. Validation issues and errors reuse `IssuePath`, `Issue` and `UIKitError` from `@axclogo/uikit/shared`; the chat entry points re-export those shared types and the error base for hosts.

### Types

`ChatMessage`, `ChatPart` (`text`, `reasoning`, `tool`, `artifact`, `notice`, `error`, `custom`), `ChatActor`, `ChatAttachment`, `ChatArtifactRef`, `ChatUsage`, `ChatMessageActions`, `ChatPrompt`, `ChoiceOption`, `ChatQueueItem`, `ChatQueueStatus`, `ChatSendMode`, `ChatEvent`, `ChatIssue`, `ChatIssueCode`. React keys come only from ids.

- Message and part success is `done`; failure is `failed`.
- `ChatSendMode` is `'send' | 'queue'`.
- `ChatQueueStatus` is `'pending' | 'accepted' | 'running' | 'done' | 'failed' | 'aborted'`.
- `ChoiceOption` is `{ id, label }` and is shared by approval scopes and choice prompts.
- `ChatPrompt` has no `detail` field; the thread renders extra detail through `renderers.renderPromptDetail`.

### `parseChatMessages(input: unknown): ChatMessage[]`

Returns the original message array on success. It never coerces or clones valid values.

```ts
try {
	const messages = parseChatMessages(input);
} catch (error) {
	if (error instanceof ChatValidationError) {
		// error.issues is the complete, ordered issue list.
	}
}
```

Policy is strict:

- Unknown keys, wrong types, unknown part `type`, unknown literals and missing required fields are issues.
- `createdAt` must be an ISO 8601 timestamp with a time zone and a real calendar date.
- `usage` token counts are non-negative integers; `size` and `durationMs` are non-negative finite numbers.
- Message ids are unique; part ids are unique within their message.
- `tool.args`, `tool.output` and `custom.data` accept any value.

Each issue is `{ code, path }`. Codes are `type`, `required`, `unknownKey`, `enum`, `date`, `range` and `duplicateId`. `path` is an array such as `['messages', 0, 'parts', 1, 'text']`. Issues come in document order. Invalid input throws `ChatValidationError`, a `UIKitError` subclass; there is no result union or alternate non-throwing path.

### `applyChatEvent(messages, event): ChatMessage[]`

Returns a new array. Inputs are never changed and untouched messages and parts keep their identity.

| Event            | Effect                                                                                                                                                           |
| ---------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `message.upsert` | Replace the message with the same id in place, or append.                                                                                                        |
| `message.remove` | Remove the message.                                                                                                                                              |
| `part.upsert`    | Replace the part with the same id in place, or append.                                                                                                           |
| `part.delta`     | Append `text` to a `text` or `reasoning` part, or `argsPreview` to a `tool` part.                                                                                |
| `message.finish` | Set the status. Parts still `pending` or `running` take the same final status. A given `error` appends a non-retryable `error` part with id `error:<messageId>`. |

Throws `ChatEventError`, also a `UIKitError` subclass. Its `code` is `unknownMessage`, `unknownPart` or `invalidDelta`.

### `safeHref(href: string): string | undefined`

Returns `href` unchanged for `http(s)://host…`, `mailto:…`, a single-slash path (`/a/b`) and `#anchor`. Everything else returns `undefined`: other schemes, `//host`, relative paths such as `a/b`, backslashes, whitespace and control characters.

### Formatters

- `formatTokens(1234)` → `1.2k`; below 1000 as is, then `k`, `M`, `B` with one decimal and no trailing `.0`.
- `formatUsage({ inputTokens, outputTokens, cachedTokens? })` → `输入 1.2k · 输出 340 · 缓存 800`.
- `formatDuration(ms)` → `850ms`, `1.5s`, `12s`, `1min 5s`, `2min` (minutes are not rolled into hours).

## ChatComposer

```tsx
const rootRef = createRef<HTMLDivElement>();
const draftRef = createRef<ChatComposerHandle>();

<ChatComposer
	ref={rootRef}
	handleRef={draftRef}
	threadId={threadId}
	running={running}
	sendModes={['send', 'queue']}
	defaultSendMode="queue"
	onSend={async ({ requestId, text, mode, attachments }) => api.send(...)}
	onStop={stop}
	upload={(file, signal) => api.upload(file, signal)}
/>;
```

| Prop                       | Description                                                                                                                                                                                                                                                       |
| -------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `threadId`                 | Drafts are kept per thread while the composer stays mounted.                                                                                                                                                                                                      |
| `running`                  | With `onStop`, shows a stop button.                                                                                                                                                                                                                               |
| `sendModes`                | Non-empty list of `'send' \| 'queue'`. One mode renders a plain button, several a split button whose menu lists the other mode. Empty throws `TypeError`.                                                                                                         |
| `defaultSendMode`          | Mode of the primary button and submit key. Required and one of `sendModes` when there are several modes.                                                                                                                                                          |
| `onSend(payload)`          | `payload = { requestId, text, mode, attachments }`. Resolve to clear the submitted draft and refocus; a later edit or replacement survives an older result. A rejection keeps the draft and exposes its message through a tooltip and a persistent status region. |
| `onStop`                   | Called by the stop button while `running`. While attachments upload, the same button cancels and aborts the upload instead.                                                                                                                                       |
| `upload(file, signal)`     | Called once per file when sending, sequentially. A successfully uploaded file is not uploaded again on retry. A failure keeps the draft and marks that file with the reason.                                                                                      |
| `accept`                   | File types for the picker, drops and paste (`image/*,.pdf`).                                                                                                                                                                                                      |
| `disabledReason`           | Disables the composer and explains the reason in a tooltip and accessible description.                                                                                                                                                                            |
| `inputLabel`               | Accessible name of the input. Default 消息.                                                                                                                                                                                                                       |
| `tools`                    | Host controls at the start of the input bar. Clicks there never open the file picker.                                                                                                                                                                             |
| `handleRef`                | `ChatComposerHandle`: `getDraft()`, `setDraft(draft, expected?)`, `setText(text)`, `insertText(text)` and `focus()`.                                                                                                                                              |
| `placeholder`, `submitKey` | `submitKey` is `'enter'` (default, Shift+Enter inserts a newline) or `'mod-enter'`.                                                                                                                                                                               |

Enter never sends while an input method composes text. While sending, the input becomes read-only instead of disabled so it keeps focus, and the composer/root controls expose `aria-busy`. Image previews use object URLs that are revoked exactly once. An in-flight send is bound to its thread: after a thread switch or unmount it never changes another thread's draft or state.

### Complete drafts and asynchronous queue recall

`ChatComposerDraft` is `{ text: string; attachments: readonly (ChatAttachment | File)[] }`. Uploaded attachments are displayed, removable and sent directly; pending local `File` objects require `upload`. Order is preserved. `getDraft()` returns a detached `ChatComposerDraftSnapshot` with `threadId` and `revision` as well as that content.

`setDraft(draft)` atomically replaces the active thread's content and returns `true`. It aborts in-progress uploads, releases local image URLs and clears obsolete send errors. It does not delete remote attachments or cancel a backend request already accepted by `onSend`. An older send result cannot clear a new draft or change a newer send's loading/error state.

For asynchronous recall, capture `const expected = draftRef.current!.getDraft()` before confirmation and cancellation. After the host atomically cancels the pending queue item, call `draftRef.current?.setDraft({ text: item.text, attachments: item.attachments ?? [] }, expected)`. This returns `false` without changing content if the active `threadId` or content revision differs. The host must retain the returned queue item for recovery when replacement fails.

Drafts are isolated by `threadId` only while this composer stays mounted. The host owns persistence across unmounts. Capture the handle before unmount if needed: its `getDraft()` remains readable for saving the last snapshot, while `setDraft()` returns `false` after unmount.

## ChatQueue

```tsx
<ChatQueue items={queue} actions={{ reorder, edit, recall, remove, retry, steer }} />
```

`items` are `ChatQueueItem`s, shown in two labelled groups (queued, insert). `statusLabel` overrides the displayed wording. `capabilities` is a partial map of `reorder`, `edit`, `remove`, `retry`, `steer` and `recall` to booleans. An omitted capability keeps the built-in status/mode default; terminal statuses expose no actions until the host declares them. Explicit `false` suppresses an action, while explicit `true` can enable an action such as `retry` for an aborted item. Callbacks are still required, steering still requires queue mode and stays disabled for attachments, and `running` items never expose item actions or drag handles.

Every control shows only when its callback exists:

- `reorder(ids)` adds drag handles (SortableList, also ArrowUp/ArrowDown on the handle) plus move up, move down and set-as-next.
- `edit(id, text)` is inline editing; Enter saves unless composing, Escape cancels, and a rejection keeps the field open.
- `remove(id)` asks for confirmation first.
- `retry(id)` appears on failed items; the error shows in a tooltip.
- `steer(id)` turns a queued item into an insert and is disabled with an explanation for items with attachments.
- `recall(item)` adds a separate 取回 button for pending items and prevents duplicate invocation while pending. The host owns overwrite confirmation, atomic cancellation and draft replacement.

A rejected callback shows an error toast. UIKit never edits or removes the item itself.

```ts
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
import { ChatMarkdown, type ChatMarkdownLanguages, type CodeBlockProps } from '@axclogo/uikit/chat/markdown';
import { json } from '@codemirror/lang-json';

<ChatMarkdown text={text} streaming={running} languages={{ json: json() }} />;
```

| Prop            | Type                                                                      | Description                                                                                                              |
| --------------- | ------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| `text`          | `string`                                                                  | Markdown source.                                                                                                         |
| `streaming`     | `boolean`                                                                 | While true the last block is repaired with `remend` and Mermaid fences show their source.                                |
| `Link`          | `ComponentType<{ href: string; children: ReactNode }>`                    | Safe web/mail/site/anchor link component. Default: Semi link in a new tab with `rel="noopener noreferrer"`.              |
| `protocolLinks` | `Record<string, ComponentType<{ href: string; children: ReactNode }>>`    | Custom protocol components keyed by lowercase scheme without `:`. The host validates entity, parameters and permissions. |
| `languages`     | `Record<string, Extension>` or `(name: string) => Extension \| undefined` | CodeMirror language extensions by fence name, supplied by the host and kept stable.                                      |

Behavior:

- Rendering uses Semi `MarkdownRender` with `format="md"`. Tables are unpaginated small Semi `Table`s. `MarkdownRender` compiles with `new Function`; a Content Security Policy must allow `unsafe-eval`.
- Text is split into top-level blocks at blank lines outside code fences. Finished blocks are memoized.
- GFM tables, task lists, strikethrough and autolinks are supported. Raw HTML is shown as text. Images show alt text only.
- Code fences use `CodeBlock`. Mermaid renders only closed fences and not while streaming; it is debounced, lazy-loaded, strict, theme-aware and stale-safe. Errors offer retry and source/chart toggles.
- `CodeBlockProps`, `ChatMarkdownLanguage` and `ChatMarkdownLanguages` are exported for host typing.

## ChatThread

```tsx
<ChatThread
	threadId={threadId}
	messages={messages}
	actors={actors}
	prompts={prompts}
	composer={{
		handleRef: composer,
		running,
		sendModes: ['send', 'queue'],
		defaultSendMode: 'send',
		onSend: send,
		onStop: stop,
		upload,
	}}
	queue={{ items: queue, actions: queueActions }}
	renderers={{
		Link,
		protocolLinks,
		languages,
		toolLabel,
		loadArtifact,
		renderPromptDetail: (prompt) => <DiffViewer before={a} after={b} />,
	}}
	actions={{ onRespond: respond, onRetry: retry, onRegenerate: regenerate, onEdit: edit }}
	slots={{ header, composerTop, composerTools }}
/>
```

The thread fills its parent or its `height`. It is a column of header slot, virtual message list, composer top slot, queue and composer. Use `applyChatEvent` to keep `messages` up to date while the assistant streams.

| Prop                                             | Description                                                                                                                                    |
| ------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| `threadId`                                       | Scroll position and composer draft are kept per thread id.                                                                                     |
| `messages`, `actors`                             | Messages in order and their participants. Unknown non-system actors throw `TypeError`.                                                         |
| `prompts`                                        | Pending approval, choice and question prompts, rendered after the messages.                                                                    |
| `composer`                                       | Composer configuration. Omit for no composer. The thread supplies `threadId` and `slots.composerTools`.                                        |
| `queue`                                          | `{ items, actions? }`. Omit for no queue; omit `actions` for read-only.                                                                        |
| `renderers`                                      | Display customization: `renderPart`, `renderPromptDetail`, `Link`, `protocolLinks`, `toolLabel`, `showActorName`, `languages`, `loadArtifact`. |
| `actions`                                        | Host callbacks: `onRespond`, `onCopy`, `onRetry`, `onRegenerate`, `onEdit`, `onPreviewEdit`, `onFork`, `onFeedback`.                           |
| `slots`                                          | `{ header, empty, composerTop, composerTools }`. `empty` replaces the default Semi `Empty`.                                                    |
| `height`, `className`, `style`, native div props | Root frame customization.                                                                                                                      |

Rendering:

- Text parts use `ChatMarkdown`; the last text part of a `streaming` message is rendered as streaming.
- Every content block has `data-part-id`; a tool group has `data-part-group` and opened calls their own `data-part-id`.
- Reasoning, tool calls and tool groups start collapsed. A panel the user opens stays open across virtualization.
- Tool cards show arguments, summary, output, errors and artifacts. Values that `JSON.stringify` rejects show the real error message.
- Artifact cards show safe view/download links. With `loadArtifact`, 预览 opens a medium Drawer; switching artifacts aborts the previous load.
- Approval cards use `ChoiceOption[]` for scoped `approveOptions`; choice prompts use the same type for `options`.
- The list follows the bottom, shows 回到底部 when scrolled away, restores scroll per `threadId`, and has `role="log"` with `aria-live="polite"`.
- Dialogs use the shared overlay `open` state. Chat does not define a separate image-preview overlay; message images use Semi `Image` previews.

## Styling and motion

Package CSS only lays out `axc-chat-*` classes. It never overrides `.semi-*`, uses `!important`, or imports Semi CSS. Supported style adjustments are listed in [Style variables](#style-variables); other stylesheet values are internal. Markdown code blocks scroll beyond 400px and JSON values in tool cards beyond 320px.

Colors come from Semi tokens. Motion does not depend on system settings.

<!-- css-variables:start -->

## Style variables

These are the only supported style adjustments. Set them on the component, an ancestor or `:root`; each default is the `var()` fallback where the package reads it, and Semi tokens in a default follow the host theme. Other classes and values are internal and may change. Generated from `scripts/style-contract.mjs` by `npm run css-variables`.

| Variable                            | Default                           | Adjusts                                                                             |
| ----------------------------------- | --------------------------------- | ----------------------------------------------------------------------------------- |
| `--axc-chat-radius`                 | `var(--semi-border-radius-large)` | Corner radius of the thread frame, composer and cards.                              |
| `--axc-chat-border-color`           | `var(--semi-color-border)`        | Border color of the thread, parts, files and composer.                              |
| `--axc-chat-background`             | `var(--semi-color-bg-0)`          | Thread background.                                                                  |
| `--axc-chat-header-background`      | `var(--semi-color-bg-0)`          | Thread header background.                                                           |
| `--axc-chat-user-bubble-background` | `var(--semi-color-fill-0)`        | Background of the user's message bubble.                                            |
| `--axc-chat-composer-background`    | `var(--semi-color-bg-1)`          | Composer input background.                                                          |
| `--axc-chat-content-width`          | `1120px`                          | Maximum width of the message column.                                                |
| `--axc-chat-accent`                 | `var(--semi-color-primary)`       | Accent of the streaming caret, pending prompt outline and icon, and composer focus. |

<!-- css-variables:end -->
