const ids = new WeakMap<File, string>();
let counter = 0;
/** Identity of a file object that stays the same while it is part of a draft. */
export function fileId(file: File): string {
	let id = ids.get(file);
	if (id === undefined) {
		counter += 1;
		id = 'file-' + counter;
		ids.set(file, id);
	}
	return id;
}
/**
 * Whether `file` matches an HTML `accept` list of extensions (`.pdf`), exact types (`text/plain`) and
 * wildcard types (`image/*`). Without `accept` every file matches.
 */
export function accepts(file: File, accept: string | undefined): boolean {
	if (!accept) return true;
	const name = file.name.toLowerCase();
	return accept.split(',').some((raw) => {
		const rule = raw.trim().toLowerCase();
		if (rule.startsWith('.')) return name.endsWith(rule);
		if (rule.endsWith('/*')) return file.type.toLowerCase().startsWith(rule.slice(0, -1));
		return file.type.toLowerCase() === rule;
	});
}
