import { useEffect, useRef, useState } from 'react';
/**
 * Object URLs for the image files in `files`, created once per file and revoked exactly once:
 * when the file leaves the list or the component unmounts. React StrictMode's extra effect pass revokes
 * and recreates them, so no URL is revoked twice.
 */
export function useObjectUrls(files: readonly File[]): ReadonlyMap<File, string> {
	const created = useRef(new Map<File, string>());
	const [urls, setUrls] = useState<ReadonlyMap<File, string>>(new Map());
	useEffect(() => {
		const map = created.current;
		for (const file of files)
			if (file.type.startsWith('image/') && !map.has(file)) map.set(file, URL.createObjectURL(file));
		for (const [file, url] of map)
			if (!files.includes(file)) {
				URL.revokeObjectURL(url);
				map.delete(file);
			}
		setUrls(new Map(map));
	}, [files]);
	useEffect(() => {
		const map = created.current;
		return () => {
			for (const url of map.values()) URL.revokeObjectURL(url);
			map.clear();
		};
	}, []);
	return urls;
}
