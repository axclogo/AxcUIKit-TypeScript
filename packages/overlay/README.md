# Overlay

`@axclogo/uikit/overlay` owns shared Escape arbitration, logical overlay depth and focus restoration for UIKit overlays. It renders no DOM and needs no stylesheet. Drawer and Feedback depend on this package directly; Feedback also re-exports its public helpers.

```tsx
import { OverlayDepthProvider, useOverlayEscape, type OverlayEscape } from '@axclogo/uikit/overlay';
```

## Public API

### `OverlayDepthProvider`

Wraps overlay content and increments the logical overlay depth exposed through React context. The provider renders no DOM, and its context crosses portals rendered by Semi. Nested overlays therefore sort above their ancestors even when child passive effects register first.

### `useOverlayEscape(active, closeOnEsc, onClose)`

Registers an active overlay in the shared Escape stack and returns `OverlayEscape`:

```ts
interface OverlayEscape {
	restoreFocus: () => void;
}
```

Deeper overlays receive Escape before their ancestors. Overlays at the same depth use reverse activation order. One non-repeated Escape key press closes only the top overlay; repeated key-down events are consumed without closing it. `closeOnEsc={false}` consumes Escape without closing anything, so the key cannot reach a lower overlay. Other keys are left untouched, and exceptions from `onClose` propagate.

Call `restoreFocus()` after an exit animation when the underlying overlay does not restore focus itself. Focus returns to the element focused when the overlay opened only when focus has fallen to `document.body`, that element is still connected, and no deeper or newer same-depth overlay has taken over. It never replaces focus that the host or user moved elsewhere, and it is safe to call again after cleanup.

### `OverlayEscape`

The return type of `useOverlayEscape`, containing `restoreFocus()`.

## Acceptance

`packages/overlay/tests/overlay.test.tsx` verifies logical depth over registration order, same-depth activation order, topmost-only Escape handling, Escape consumption when closing is disabled, repeated-key handling, and the focus-restoration guards. Run the package gate with:

```sh
npm run test:overlay
```
