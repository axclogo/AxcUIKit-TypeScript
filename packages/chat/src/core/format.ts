import { text } from './locales/index.js';
import type { ChatUsage } from './types.js';
/**
 * Format a token count: below 1000 as is, then one decimal with `k`, `M` or `B` and no trailing `.0`
 * (999 → 999, 1000 → 1k, 1234 → 1.2k, 1500000 → 1.5M). Counts are non-negative numbers.
 */
export function formatTokens(count: number): string {
	let value = count;
	let unit = 0;
	const units = ['', 'k', 'M', 'B'];
	while (unit < units.length - 1 && Math.round(value) >= 1000) {
		value /= 1000;
		unit += 1;
	}
	return unit === 0 ? String(Math.round(value)) : `${Math.round(value * 10) / 10}${units[unit]}`;
}
/** Format token usage as labelled input, output and cached counts joined by a middle dot, with the Chinese labels from the locale file (see the README for the exact line); the cached part appears only when `cachedTokens` is present. */
export function formatUsage(usage: ChatUsage): string {
	const parts = [
		`${text.usageInput} ${formatTokens(usage.inputTokens)}`,
		`${text.usageOutput} ${formatTokens(usage.outputTokens)}`,
	];
	if (usage.cachedTokens !== undefined) parts.push(`${text.usageCached} ${formatTokens(usage.cachedTokens)}`);
	return parts.join(text.usageSeparator);
}
/**
 * Format a duration in milliseconds: `850ms`, `1.5s`, `12s`, `1min 5s`, `2min`. Seconds keep one decimal
 * without a trailing `.0`; minutes are not rolled into hours (3600000 → `60min`).
 */
export function formatDuration(ms: number): string {
	if (ms < 1000) return `${Math.round(ms)}ms`;
	const tenths = Math.round(ms / 100);
	if (tenths < 600) return `${tenths / 10}s`;
	const seconds = Math.round(ms / 1000);
	const rest = seconds % 60;
	return `${Math.floor(seconds / 60)}min${rest === 0 ? '' : ` ${rest}s`}`;
}
