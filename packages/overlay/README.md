# Overlay

`@axclogo/uikit/overlay` owns shared Escape arbitration, logical overlay depth, focus restoration and the UIKit image preview. It renders Semi UI portals and needs no UIKit stylesheet. Drawer and Dialog depend on this package directly; Feedback does not re-export overlay APIs.

```tsx
import { ImagePreview, OverlayDepthProvider, useOverlayEscape } from '@axclogo/uikit/overlay';
```

## `OverlayDepthProvider`

Wraps overlay content and increments the logical overlay depth exposed through React context. The provider renders no DOM, and its context crosses portals rendered by Semi. Nested overlays therefore sort above their ancestors even when child passive effects register first.

## `useOverlayEscape(options)`

Accepts one options object:

```ts
interface UseOverlayEscapeOptions {
	active: boolean;
	closeOnEsc?: boolean; // default true
	onClose: () => void;
}

interface OverlayEscape {
	restoreFocus: () => void;
}
```

Deeper overlays receive Escape before their ancestors. Overlays at the same depth use reverse activation order. One non-repeated Escape key press closes only the top overlay; repeated key-down events are consumed without closing it. `closeOnEsc={false}` consumes Escape without closing anything, so the key cannot reach a lower overlay. Other keys are left untouched, and exceptions from `onClose` propagate.

Call `restoreFocus()` after an exit animation when the underlying overlay does not restore focus itself. Focus returns to the element focused when the overlay opened only when focus has fallen to `document.body`, that element is still connected, and no deeper or newer same-depth overlay has taken over. It never replaces focus that the host or user moved elsewhere, and it is safe to call again after cleanup.

## `ImagePreview`

Semi `ImagePreview` with UIKit's topmost-overlay Escape behavior. `open` replaces Semi's `visible`; keep the preview mounted and toggle `open`.

```tsx
<ImagePreview open={open} src={images} currentIndex={index} onClose={() => setOpen(false)} />
```

| Prop           | Type                      | Description                                                                        |
| -------------- | ------------------------- | ---------------------------------------------------------------------------------- |
| `open`         | `boolean`                 | Shows the preview. Default false.                                                  |
| `src`          | `string \| string[]`      | One image or an ordered gallery.                                                   |
| `previewTitle` | `ReactNode`               | Optional preview header title.                                                     |
| `currentIndex` | `number`                  | Index of the shown image.                                                          |
| `onChange`     | `(index: number) => void` | Called when the shown image changes.                                               |
| `maskClosable` | `boolean`                 | Close on mask click. Default true.                                                 |
| `closeOnEsc`   | `boolean`                 | Close on Escape. Default true; false consumes Escape without closing lower layers. |
| `onClose`      | `() => void`              | Close button, mask or Escape callback.                                             |

## Acceptance

`packages/overlay/tests/overlay.test.tsx` verifies logical depth over registration order, same-depth activation order, topmost-only Escape handling, Escape consumption when closing is disabled, repeated-key handling, ImagePreview's `open` lifecycle and the focus-restoration guards.

```sh
npm run test:overlay
```
