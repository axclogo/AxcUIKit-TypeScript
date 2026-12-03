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

Use `subtitle` for a secondary line under the title (tertiary small text, ellipsis with a tooltip), `headerActions` for actions beside the title and `footer` for bottom actions. Small and medium occupy half and two thirds of the viewport, with 360px and 480px minimums. Large leaves 12rem of the viewport with a 720px minimum. Full occupies the whole viewport. Pass `widths` (a CSS length or pixel number per size) to replace any step. An unknown `size` throws `TypeError`.
The close button, Escape and a mask click request closure through `onClose`. Set `closeOnEsc={false}` or `maskClosable={false}` to ignore Escape or mask clicks. The body scrolls on its own while the header and footer stay fixed. Keep the drawer mounted and set `open` to false to run the exit animation; `afterClose` runs once it finishes. `animation` picks the motion: `'slide'` (default) moves the panel in from the right edge, `'fade'` fades the panel and mask. Both ease out (`cubic-bezier(0.16, 1, 0.3, 1)`), about 200 ms in and 160 ms out, and do not depend on `prefers-reduced-motion`. Nested drawers are separate `SideSheet` layers, and Escape closes only the top one.
[Public interface](api/index.api.md)
