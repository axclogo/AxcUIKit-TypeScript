/**
 * Return `href` unchanged when it is safe to render as a link, otherwise `undefined`.
 *
 * Allowed: `http:` and `https:` URLs with a host, `mailto:` addresses, site-relative paths that start
 * with a single `/`, and `#` anchors. Everything else is denied, including other schemes
 * (`javascript:`, `data:`), protocol-relative `//host`, relative `a/b`, backslashes, and any value
 * with whitespace or control characters (browsers ignore those inside schemes).
 */
export function safeHref(href: string): string | undefined {
	if (href === '' || /[\u0000-\u0020\u007f-\u009f\\]/.test(href)) return undefined;
	if (href.startsWith('#')) return href;
	if (href.startsWith('/')) return href.startsWith('//') ? undefined : href;
	const scheme = /^([a-z][a-z0-9+.-]*):/i.exec(href)?.[1].toLowerCase();
	if (scheme === 'mailto') return href.length > 'mailto:'.length ? href : undefined;
	if (scheme !== 'http' && scheme !== 'https') return undefined;
	return /^https?:\/\/[^/?#]/i.test(href) && URL.canParse(href) ? href : undefined;
}
