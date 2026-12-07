# Feedback

`@axclogo/uikit/feedback` provides the standard dialog, form dialog and toast helpers on Semi UI. UI text is Chinese and matches Semi's zh_CN wording.

```tsx
import { CopyButton, Dialog, FormDialog, ImagePreview, notify } from '@axclogo/uikit/feedback';
import '@axclogo/uikit/feedback/styles.css';
```

The host loads Semi CSS. The package stylesheet only lays out the dialog body and form rows.

Dialog and ImagePreview use the independent `@axclogo/uikit/overlay` package for shared Escape arbitration, logical nesting and focus restoration. Feedback re-exports the overlay helpers, but their implementation belongs to that package.

## `Dialog`

Semi `Modal` with 取消 and 确定 buttons, a scrolling body and consistent padding. For information that needs no decision pass `closeOnly`: the dialog then has one 关闭 button (`closeText` changes it) and takes no `onOk`, `okDisabled`, `okType`, `okText` or `cancelText`; TypeScript rejects mixing the two forms.

```tsx
<Dialog visible={open} closeOnly title="版本说明" onClose={() => setOpen(false)}>
	{notes}
</Dialog>
```

| Prop                   | Type                             | Description                                                                                                                                                                                        |
| ---------------------- | -------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `visible`              | `boolean`                        | Shows the dialog.                                                                                                                                                                                  |
| `title`                | `ReactNode`                      | Dialog title.                                                                                                                                                                                      |
| `width`                | `'small' \| 'medium' \| 'large'` | 480, 640 or 800 px. Default `small`.                                                                                                                                                               |
| `okDisabled`           | `boolean`                        | Disables 确定.                                                                                                                                                                                     |
| `okType`               | `'primary' \| 'danger'`          | Style of the confirm button. Use `danger` for destructive confirmations. Default `primary`.                                                                                                        |
| `okText`, `cancelText` | `string`                         | Button texts. Default 确定 and 取消.                                                                                                                                                               |
| `onOk`                 | `() => unknown`                  | Runs on 确定. A returned promise puts the button in a loading state. Success calls `onClose`. `false` keeps the dialog open without a message. A rejection keeps it open and calls `notify.error`. |
| `onClose`              | `() => void`                     | Cancel, Esc, mask, close icon, and after a successful `onOk`.                                                                                                                                      |

Dialog participates in UIKit's shared overlay Escape stack with Drawer and ImagePreview. Logical React nesting depth takes precedence, then activation order within the same depth. One Escape closes only the top overlay.

## `ImagePreview`

Public wrapper around Semi `ImagePreview` with the same topmost-overlay Escape behavior as Dialog and Drawer.

```tsx
<ImagePreview visible={open} src={images} currentIndex={index} onClose={() => setOpen(false)} />
```

| Prop           | Type                      | Description                                                                            |
| -------------- | ------------------------- | -------------------------------------------------------------------------------------- |
| `visible`      | `boolean`                 | Shows the preview. Keep it mounted and toggle this prop.                               |
| `src`          | `string \| string[]`      | One image or an ordered gallery.                                                       |
| `previewTitle` | `ReactNode`               | Optional preview header title.                                                         |
| `currentIndex` | `number`                  | Index of the shown image.                                                              |
| `onChange`     | `(index: number) => void` | Called when the shown image changes.                                                   |
| `maskClosable` | `boolean`                 | Close on mask click. Default `true`.                                                   |
| `closeOnEsc`   | `boolean`                 | Close on Escape. Default `true`; `false` consumes Escape without closing lower layers. |
| `onClose`      | `() => void`              | Close button, mask or Escape callback.                                                 |

## `CopyButton`

Borderless small Semi `Button` with `IconCopy` and a Tooltip. It writes `text` to `navigator.clipboard` and shows `notify.success('已复制')`; a failure shows `notify.error`. `onCopy(text)` replaces the clipboard write (success and failure are reported the same way). `label` changes the accessible name and tooltip (default 复制).

```tsx
<CopyButton text={token} />
```

## `FormDialog`

`Dialog` with a Semi `Form` (`labelPosition="left"`). Children are Semi `Form.*` fields.

| Prop         | Type                          | Description                                                                                   |
| ------------ | ----------------------------- | --------------------------------------------------------------------------------------------- |
| `initValues` | `Partial<Values>`             | Initial values.                                                                               |
| `onSubmit`   | `(values: Values) => unknown` | Called with validated values. Failed validation keeps the dialog open. Otherwise like `onOk`. |
| `width`      | `DialogWidth`                 | Overrides the width that follows the widest row.                                              |

`visible`, `title`, `okDisabled` and `onClose` work as in `Dialog`.

Tab and Shift+Tab visit the actual Semi controls, not the field wrappers. Validation errors appear in a tooltip on field hover or focus within the field; the controls retain Semi’s `aria-errormessage` association with a persistent, visually hidden error description. Error feedback does not add layout height.

`FormDialog.Row` places 2 or 3 related fields in equal columns and throws `TypeError` for any other count. Fields outside a row use the full width. The dialog width follows the widest direct-child row: no row or no multi-column row `small`, 2 columns `medium`, 3 columns `large`. Rows inside fragments are not detected. Dialogs are capped to the viewport with a 16 px margin on each side; multi-column rows stack when the dialog body is 520 px or narrower.

```tsx
<FormDialog visible title="新建文档" initValues={{ enabled: true }} onSubmit={save} onClose={close}>
	<FormDialog.Row>
		<Form.Select field="category" label="分类" optionList={categories} />
		<Form.Input field="owner" label="负责人" />
		<Form.InputNumber field="score" label="评分" />
	</FormDialog.Row>
	<Form.Input field="title" label="标题" rules={[{ required: true, message: '请输入标题' }]} />
	<Form.TextArea field="note" label="备注" />
</FormDialog>
```

## `notify`

| Method             | Duration | Notes                                                                                                                           |
| ------------------ | -------- | ------------------------------------------------------------------------------------------------------------------------------- |
| `success(message)` | 2 s      |                                                                                                                                 |
| `info(message)`    | 3 s      |                                                                                                                                 |
| `warning(message)` | 4 s      |                                                                                                                                 |
| `error(error)`     | 5 s      | Close button. Takes a message or any thrown value: `Error.message`, otherwise the string form; an empty message shows 操作失败. |

Every method takes an optional second argument `{ action: { text, onClick } }` for one button in the toast, such as 撤销 or 重试. A toast with an action shows a close button and retains the same 2/3/4/5 s duration for success/info/warning/error. The button loads while a returned promise is pending; success closes the toast, a failure does not close it early and shows `notify.error`; the original expiry still applies.

```tsx
notify.success('已删除 3 条记录', { action: { text: '撤销', onClick: () => api.restore(ids) } });
```

Wording convention for operation results: past tense, no trailing punctuation, for example `notify.success('已保存')`, `notify.success('已删除 3 条记录')`, `notify.error(error)`.

## Shared interaction hooks

Every UIKit component that runs a host callback or listens for Enter uses these hooks, so hosts get the same behavior in their own buttons and inputs.

### `useAsyncAction(onError?)`

Returns `{ busy, run }`. `run(task)` calls the task; while a returned promise is pending `busy` is true and further `run` calls are ignored. It resolves `true` on success and `false` on failure or when ignored, and never rejects. A failure goes to `onError` when given, otherwise to `notify.error`.

```tsx
const { busy, run } = useAsyncAction();
<Button loading={busy} onClick={() => void run(() => api.save(values))}>
	保存
</Button>;
```

Used by chat message actions and prompts, table row actions and refresh, and the queue.

### `OverlayDepthProvider`, `useOverlayEscape`, `OverlayEscape`

These APIs are implemented by `@axclogo/uikit/overlay` and re-exported from Feedback. Import them from the overlay entry when building custom overlays; that package documents logical nesting, topmost-only Escape handling, `closeOnEsc={false}` consumption and the focus-restoration guards.

### `useImeSafeEnter(onEnter, accepts?)`

Returns `onCompositionStart`, `onCompositionEnd` and `onKeyDown` to spread on a Semi `Input` or `TextArea`. Enter never fires while an input method composes (composition events, `isComposing`, or Safari's key code 229). `accepts` picks the Enter variants that count, by default Enter without Shift. A matching Enter has its default prevented. Used by the chat composer, prompts and queue editor, the table and graph search boxes and the color-rule value input.

## Interactive example

Run `npm run dev` and open [Feedback](http://127.0.0.1:5178/#feedback) to try every dialog width, a confirm that succeeds and one that fails, form dialogs with one to three columns per row, and the four toast types.

## React 18 StrictMode and Semi 2.79 portals

With React 18.3.1, Semi 2.79.0 and a development build, a Modal initially mounted with `visible=true` (including conditional mounting on open) can render into a detached portal and leave only empty containers in the document. The same minimal reproduction fails with plain Semi Modal and with UIKit FormDialog. Production builds do not reproduce this behavior. A later content update can reveal the missing modal, so checking only the final screenshot misses the first-open failure.

Use Semi's documented visibility pattern: keep the modal component mounted, start with `visible=false`, then toggle the public `visible` prop. Repeated opens, closes and record switches with this pattern were verified under StrictMode. Do not remount the entire modal using a changing record key. This is a verified usage pattern, not a general fix for Semi's initial-open portal lifecycle; UIKit does not disable StrictMode, force an extra render or patch Semi internals. See [Semi Modal API and examples](https://semi.design/en-US/show/modal). Keep form-value initialization/reset separate from mounting the modal.
