# DOM test geometry

`@axclogo/uikit/testing` exports `installGeometry` and its `Geometry` result. It has no runtime dependencies and should only be imported by tests. jsdom and happy-dom do not calculate layout; setting CSS height alone cannot make ChatThread's virtual list visible.

Install geometry before rendering. Unmount components before restoring it. Wrap scrolling in React `act`; install it once per DOM and do not run tests sharing that DOM concurrently.

```tsx
import { afterEach, beforeEach, test } from 'vitest';
import { act, cleanup, render, screen } from '@testing-library/react';
import { installGeometry, type Geometry } from '@axclogo/uikit/testing';
import { ChatThread } from '@axclogo/uikit/chat';

let geometry: Geometry;
beforeEach(() => {
	geometry = installGeometry({ viewport: 600, itemHeight: () => 100 });
});
afterEach(() => {
	cleanup();
	geometry.restore();
});

test('renders a message', async () => {
	render(
		<ChatThread
			threadId="test"
			actors={[{ id: 'a', name: '助手' }]}
			messages={[
				{
					id: 'm',
					actorId: 'a',
					role: 'assistant',
					status: 'done',
					createdAt: '2026-01-01T00:00:00Z',
					parts: [{ id: 'p', type: 'text', text: '你好' }],
				},
			]}
			running={false}
			sendModes={['send']}
		/>,
	);
	await screen.findByText('你好');
	await act(async () => geometry.scrollTo(screen.getByRole('log'), 100));
});
```

Use Vitest `environment: 'jsdom'`. Keep the host's usual Semi setup (CSS handling and any canvas/matchMedia/ResizeObserver mocks required by its environment). This helper supplies viewport/item heights, clamped scrolling, and scroll events for UIKit virtual lists; it does not emulate a browser layout or theme rendering. Visual checks belong in a real browser.

[API reference](api/index.api.md).
