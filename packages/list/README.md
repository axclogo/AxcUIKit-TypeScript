# List

`@axclogo/uikit/list` provides a virtualized list and a sortable list on Semi UI. UI text is Chinese and matches Semi's zh_CN wording. The virtual list is built on `@tanstack/virtual-core`.

```tsx
import { VirtualList, SortableList } from '@axclogo/uikit/list';
import '@axclogo/uikit/list/styles.css';
```

Host setup: load Semi's CSS, switch dark mode with `body[theme-mode="dark"]`, and give `VirtualList` a parent with a definite height or pass `height`. The package stylesheet only lays out its own classes with Semi tokens.

## `VirtualList`

Renders only the visible window plus `overscan` items. Item heights are measured, so they may vary and change.

| Prop                                                 | Type                          | Description                                                                                                                                                                                                               |
| ---------------------------------------------------- | ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `items`                                              | `readonly T[]`                | Items to render.                                                                                                                                                                                                          |
| `getKey`                                             | `(item, index) => Key`        | Stable key. Optional when items have an `id`, required otherwise. The shared `KeyProps<T>` contract is exported.                                                                                                          |
| `renderItem`                                         | `(item, index) => ReactNode`  | Renders one item.                                                                                                                                                                                                         |
| `estimateSize`                                       | `number`                      | Estimated height before measuring. Default 48.                                                                                                                                                                            |
| `overscan`                                           | `number`                      | Extra items on each side. Default 6.                                                                                                                                                                                      |
| `follow`                                             | `boolean`                     | Stick to the bottom while the list is within 80px of it and new content arrives. Once the user scrolls further up, following stops and a 回到底部 button appears.                                                         |
| `onAtBottomChange`                                   | `(atBottom: boolean) => void` | Called when the list enters or leaves the bottom zone.                                                                                                                                                                    |
| `restoreKey`                                         | `Key`                         | Remembers the scroll position per key and restores it when the key returns. A position that was at the bottom returns to the new bottom with `follow`. A new key opens at the bottom with `follow`, otherwise at the top. |
| `height`                                             | `number \| string`            | Container height. Default fills the parent.                                                                                                                                                                               |
| `role`, `aria-label`, `aria-labelledby`, `aria-live` |                               | Passed to the scroll container, for example `role="log" aria-live="polite"`.                                                                                                                                              |
| `className`, `style`                                 |                               | Applied to the outer element.                                                                                                                                                                                             |
| native attributes                                    | React div attributes          | Forwarded to the outer element; `role` and list ARIA attributes remain on the scroll container.                                                                                                                           |
| `ref`                                                | `Ref<HTMLDivElement>`         | Identifies the outer element.                                                                                                                                                                                             |

```tsx
<VirtualList
	items={messages}
	renderItem={(m) => <Message value={m} />}
	follow
	restoreKey={threadId}
	role="log"
	aria-live="polite"
/>
```

## `SortableList`

Semi `List` whose items move by dragging a handle (`IconHandle`) or by pressing ArrowUp or ArrowDown on it. The host owns the order and passes the new `items` after `onMove` or `onReorder`. Keyboard moves keep focus on the moved handle and moves past the ends are ignored.

| Prop                 | Type                         | Description                                          |
| -------------------- | ---------------------------- | ---------------------------------------------------- |
| `items`              | `readonly T[]`               | Items in order.                                      |
| `getKey`             | `(item, index) => Key`       | Stable key. Optional when items have an `id`.        |
| `renderItem`         | `(item, index) => ReactNode` | Content beside the handle.                           |
| `label`              | `string`                     | Accessible name of the list.                         |
| `handleLabel`        | `(item, index) => string`    | Accessible name of a handle. Default `移动 <key>`.   |
| `onMove`             | `(from, to) => void`         | Old and new index.                                   |
| `onReorder`          | `(keys) => void`             | Keys in the new order.                               |
| `canReorder`         | `(item, index) => boolean`   | Hide the handle and reject disabled sources/targets. |
| `className`, `style` |                              | Applied to the outer element.                        |
| native attributes    | React div attributes         | Forwarded to the outer element.                      |
| `ref`                | `Ref<HTMLDivElement>`        | Identifies the outer element.                        |

[Public interface](api/index.api.md) is generated with `npm run api`.

## Styling

The package stylesheet uses Semi tokens for colors and has no public style
variables. Adjust the lists through their props (`height`, `className`, `style`
and native attributes); other stylesheet values are internal. Motion does not
depend on system settings.

<!-- css-variables:start -->

## Style variables

This package has no public style variables. Adjust it through its props (`className`, `style` and the documented Semi pass-through); its stylesheet classes are internal.

<!-- css-variables:end -->
