import type { Key } from 'react';

/** Key extraction contract shared by the list components. */
export type KeyProps<T> = [T] extends [{ id: Key }]
	? {
			/** Stable key of an item. Defaults to `item.id`. */
			getKey?: (item: T, index: number) => Key;
		}
	: {
			/** Stable key of an item. */
			getKey: (item: T, index: number) => Key;
		};
