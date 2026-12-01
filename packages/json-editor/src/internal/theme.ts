import { useEffect, useState } from 'react';
type Mode = 'light' | 'dark';
const read = (): Mode => (document.body.getAttribute('theme-mode') === 'dark' ? 'dark' : 'light');
/** Follow Semi's `theme-mode` attribute on `document.body` for the embedded source editor. */
export function useThemeMode(): Mode {
	const [mode, setMode] = useState(read);
	useEffect(() => {
		const observer = new MutationObserver(() => setMode(read()));
		observer.observe(document.body, { attributes: true, attributeFilter: ['theme-mode'] });
		return () => observer.disconnect();
	}, []);
	return mode;
}
