# Drawer

A controlled right-side panel built on Semi UI `SideSheet`. Requires `@douyinfe/semi-ui` 2.79.0 and React 18. Import the stylesheet once; it lays out the title row and defines the animation keyframes.

```tsx
import { useState } from 'react';
import { Button } from '@douyinfe/semi-ui';
import { Drawer } from '@axclogo/uikit/drawer';
import '@axclogo/uikit/drawer/styles.css';
export function Details() {
	const [open, setOpen] = useState(false);
	return (
		<>
			<Button onClick={() => setOpen(true)}>查看详情</Button>
			<Drawer open={open} size="medium" title="文档" onClose={() => setOpen(false)}>
				<p>文档详情</p>
			</Drawer>
		</>
	);
}
```

Use `subtitle` for a secondary line under the title (tertiary small text, ellipsis with a tooltip), `headerActions` for actions beside the title and `footer` for bottom actions. `size` is optional and defaults to `medium`. Small and medium occupy half and two thirds of the viewport, with 360px and 480px minimums. Large leaves 12rem of the viewport with a 720px minimum. Full occupies the whole viewport. Pass `widths` (a CSS length or pixel number per size) to replace any step, or `width` to override both `size` and `widths`.

Semi SideSheet capabilities are preserved: `zIndex`, `getPopupContainer`, `height`, `mask`, `maskStyle`, `closable`, `keepDOM`, ARIA attributes and other unowned props are forwarded. `placement` supports `top`, `bottom`, `left` and `right` (default `right`). `className` goes on Semi's outer wrapper (scope Semi tokens there) and `style` on the panel, as in Semi; `dialogClassName` adds a panel class. `className`, `style`, `bodyStyle`, `headerStyle` and `maskStyle` merge with the wrapper's layout and motion instead of replacing it; host style values take precedence. Drawer has no public style variables; adjust it through its props (`className`, `style` and the Semi SideSheet pass-through) and set panel widths with `widths` or `width`. The typed `ref` is forwarded to the underlying Semi `SideSheet` instance (`React.RefObject<SideSheet>`).
The close button, Escape and a mask click request closure through `onClose`. Set `closeOnEsc={false}` or `maskClosable={false}` to ignore Escape or mask clicks. The body scrolls on its own while the header and footer stay fixed. Keep the drawer mounted and set `open` to false to run the exit animation; `afterClose` runs once it finishes. `animation` picks the motion: `'slide'` (default) moves the panel in from the selected edge, `'fade'` fades the panel and mask. Both ease out (`cubic-bezier(0.16, 1, 0.3, 1)`), about 200 ms in and 160 ms out. The host picks the motion with `animation` (`slide` or `fade`); system settings do not change it; Semi's animation-end lifecycle drives unmounting and `afterClose`. Drawer, Dialog and ImagePreview share one Escape stack: logical React nesting depth takes precedence, overlays at the same depth close in reverse activation order, one key press closes only the top layer, and `closeOnEsc={false}` consumes Escape without reaching a lower layer. The shared stack is implemented by `@axclogo/uikit/overlay`; Drawer depends on that package directly and does not depend on Feedback.
[Public interface](api/index.api.md)

## Content layout

`contentLayout="scroll"` (default) keeps document scrolling on the body. Use
`contentLayout="fill"` for a canvas or an editor that owns its scrolling. The
content is bounded by the remaining height between the header and optional footer;
the body does not scroll. Host wrappers (including loading wrappers) must propagate
that height. For example:

```tsx
<Drawer open={open} size="large" title="编辑器" contentLayout="fill" onClose={close}>
	<div style={{ height: '100%', minHeight: 0, display: 'flex', flexDirection: 'column' }}>
		<Toolbar />
		<div style={{ flex: 1, minHeight: 0, overflow: 'auto' }}>{content}</div>
	</div>
</Drawer>
```

Use the default mode for long documents; fill mode requires the host to provide
its own scrolling for overflowing content.

After the exit animation, Drawer restores the element focused when it opened if
that element is still connected, focus has fallen to the document body, and no
deeper or newer same-depth overlay has taken over. An older ancestor does not
block restoration. It does not replace focus the user or host moved elsewhere.
`afterClose` runs after this restoration.

<!-- css-variables:start -->

## Style variables

This package has no public style variables. Adjust it through its props (`className`, `style` and the documented Semi pass-through); its stylesheet classes are internal.

<!-- css-variables:end -->
