# Feedback

`@axclogo/uikit/feedback` provides the standard dialog, form dialog and toast helpers on Semi UI. UI text is Chinese and matches Semi's zh_CN wording.

```tsx
import { CopyButton, Dialog, FormDialog, notify } from '@axclogo/uikit/feedback';
import '@axclogo/uikit/feedback/styles.css';
```

The host loads Semi CSS. The package stylesheet only lays out the dialog body and form rows.

## `Dialog`

Semi `Modal` with 取消 and 确定 buttons, a scrolling body and consistent padding.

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

`FormDialog.Row` places 2 or 3 related fields in equal columns and throws `TypeError` for any other count. Fields outside a row use the full width. The dialog width follows the widest direct-child row: no row or no multi-column row `small`, 2 columns `medium`, 3 columns `large`. Rows inside fragments are not detected.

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

| Method                  | Duration | Notes                                                                |
| ----------------------- | -------- | -------------------------------------------------------------------- |
| `success(message)`      | 2 s      |                                                                      |
| `info(message)`         | 3 s      |                                                                      |
| `warning(message)`      | 4 s      |                                                                      |
| `error(errorOrMessage)` | 5 s      | Close button. Uses `Error.message`; an empty message shows 操作失败. |

Wording convention for operation results: past tense, no trailing punctuation, for example `notify.success('已保存')`, `notify.success('已删除 3 条记录')`, `notify.error(error)`.

## Interactive example

Run `npm run dev` and open [Feedback](http://127.0.0.1:5178/#feedback) to try every dialog width, a confirm that succeeds and one that fails, form dialogs with one to three columns per row, and the four toast types.
