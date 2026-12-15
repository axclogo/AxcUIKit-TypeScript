/** React development warnings matching `pattern` that `run` causes; other console errors still print. */
export function reactWarnings(pattern: RegExp, run: () => void): string[] {
	const warnings: string[] = [];
	const original = console.error;
	console.error = (...args: unknown[]) => {
		const message = args.map(String).join(' ');
		if (pattern.test(message)) warnings.push(message.split('\n')[0]);
		else original(...args);
	};
	try {
		run();
	} finally {
		console.error = original;
	}
	return warnings;
}
