export {};

// Semi's UMD build still calls findDOMNode and updates Tooltip/CSSAnimation internals during render.
// Filter only those upstream development warnings; every other console error remains visible.
const reportError = console.error;
console.error = (...args: unknown[]) => {
	const message = typeof args[0] === 'string' ? args[0] : '';
	const stack = args.slice(1).map(String).join('\n');
	if (message.includes('findDOMNode is deprecated')) return;
	if (message.includes('The current testing environment is not configured to support act')) return;
	if (stack.includes('SemiUI/tooltip') && message.includes('scheduled from inside an update function')) return;
	if (stack.includes('SemiUI/_cssAnimation') && message.includes('not wrapped in act')) return;
	Reflect.apply(reportError, console, args);
};
