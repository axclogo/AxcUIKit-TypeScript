import { act } from '@testing-library/react';
import { installGeometry as install } from '../../testing/src/index.js';
export type { Geometry } from '../../testing/src/index.js';
export function installGeometry(options: Parameters<typeof install>[0]) {
	const geometry = install(options);
	return {
		...geometry,
		scrollTo: async (element: HTMLElement, top: number) => {
			await act(async () => geometry.scrollTo(element, top));
		},
	};
}
