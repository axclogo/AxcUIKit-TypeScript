// Generates each package README's "Style variables" section from the public style contract and the defaults its
// sources use. Usage: node scripts/css-variables.mjs [--check]. --check fails when a README is out of date.
import { readFileSync, writeFileSync, readdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { format, resolveConfig } from 'prettier';
import { components } from './components.mjs';
import { styleContract } from './style-contract.mjs';
const check = process.argv.includes('--check');
const start = '<!-- css-variables:start -->';
const end = '<!-- css-variables:end -->';
/** The fallbacks of every `var(name, fallback)` read in a source text, taken by balanced parentheses. */
function defaultsOf(text, name) {
	const found = new Set();
	const head = new RegExp('var\\(\\s*' + name + '\\s*,', 'g');
	for (const match of text.matchAll(head)) {
		let depth = 1,
			cursor = match.index + match[0].length;
		for (; cursor < text.length && depth > 0; cursor++) {
			if (text[cursor] === '(') depth++;
			else if (text[cursor] === ')') depth--;
		}
		found.add(
			text
				.slice(match.index + match[0].length, cursor - 1)
				.replace(/\s+/g, ' ')
				.trim(),
		);
	}
	return [...found];
}
function walk(folder) {
	return readdirSync(folder, { withFileTypes: true }).flatMap((entry) =>
		entry.isDirectory() ? walk(join(folder, entry.name)) : [join(folder, entry.name)],
	);
}
let stale = 0;
for (const component of components) {
	const readme = `packages/${component}/README.md`;
	if (!existsSync(readme) || !existsSync(`packages/${component}/src/styles.css`)) continue;
	const sources = walk(`packages/${component}/src`)
		.filter((file) => /\.(css|tsx?)$/.test(file))
		.map((file) => readFileSync(file, 'utf8'))
		.join('\n');
	const variables = Object.entries(styleContract[component]?.public ?? {});
	const cell = (value) => value.replaceAll('|', '\\|');
	const body = variables.length
		? [
				'These are the only supported style adjustments. Set them on the component, an ancestor or `:root`; each default is the `var()` fallback where the package reads it, and Semi tokens in a default follow the host theme. Other classes and values are internal and may change. Generated from `scripts/style-contract.mjs` by `npm run css-variables`.',
				'',
				'| Variable | Default | Adjusts |',
				'| --- | --- | --- |',
				...variables.map(
					([name, { description }]) =>
						`| \`${name}\` | ${defaultsOf(sources, name)
							.map((d) => '`' + cell(d) + '`')
							.join(' / ')} | ${cell(description)} |`,
				),
			]
		: [
				'This package has no public style variables. Adjust it through its props (`className`, `style` and the documented Semi pass-through); its stylesheet classes are internal.',
			];
	const block = [start, '', '## Style variables', '', ...body, '', end].join('\n');
	const current = readFileSync(readme, 'utf8');
	const merged = current.includes(start)
		? current.slice(0, current.indexOf(start)) + block + current.slice(current.indexOf(end) + end.length)
		: current.trimEnd() + '\n\n' + block + '\n';
	// Compare and write in the repository's Prettier format, so `format:check` and this check agree.
	const next = await format(merged, { ...(await resolveConfig(readme)), filepath: readme });
	if (next === current) continue;
	if (check) {
		console.error(`${readme}: style variable reference is out of date; run npm run css-variables`);
		stale++;
	} else writeFileSync(readme, next);
}
if (stale) process.exitCode = 1;
else console.log(check ? 'Style variable references are current.' : 'Style variable references updated.');
