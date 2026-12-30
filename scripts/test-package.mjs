// Run one package's tests once with coverage, then enforce the coverage gates of each scope.
// Usage: node scripts/test-package.mjs <package>
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const component = process.argv[2];
if (!component) throw new TypeError('Usage: node scripts/test-package.mjs <package>');
const root = `packages/${component}/src/`;
// Every package covers its whole source; packages with a React-free core keep their stricter core gate.
const gates = [{ scope: root, lines: 90, branches: 90, functions: 90 }];
if (component === 'condition') gates.push({ scope: root, lines: 98, branches: 95, functions: 93 });
// Every other React-free core keeps the stricter core gate.
if (component !== 'condition' && existsSync(root + 'core/index.ts'))
	gates.push({ scope: root + 'core/', lines: 98, branches: 95, functions: 93 });
const folder = mkdtempSync(join(tmpdir(), 'axc-coverage-'));
const lcov = join(folder, 'lcov.info');
// Node 22 needs this flag for Eval's real WebAssembly entry points; Node 24 loads them by default.
const runtimeFlags = process.versions.node.startsWith('22.') ? ['--experimental-wasm-modules'] : [];
try {
	const run = spawnSync(
		process.execPath,
		[
			...runtimeFlags,
			'--import',
			'tsx',
			'--import',
			'./tests/setup/dom.ts',
			'--test',
			'--experimental-test-coverage',
			`--test-coverage-include=${root}**`,
			'--test-reporter=spec',
			'--test-reporter-destination=stdout',
			'--test-reporter=lcov',
			`--test-reporter-destination=${lcov}`,
			`packages/${component}/tests/**/*.test.{ts,tsx}`,
		],
		{ stdio: 'inherit' },
	);
	if (run.status !== 0) process.exit(run.status ?? 1);
	// lcov records: SF:<file>, LF/LH lines, BRF/BRH branches, FNF/FNH functions, end_of_record.
	const files = readFileSync(lcov, 'utf8')
		.split('end_of_record')
		.map((record) => {
			const field = (name) => Number(new RegExp(`^${name}:(\\d+)$`, 'm').exec(record)?.[1] ?? 0);
			const file = /^SF:(.+)$/m.exec(record)?.[1].replaceAll('\\', '/');
			return (
				file && {
					file,
					lines: [field('LH'), field('LF')],
					branches: [field('BRH'), field('BRF')],
					functions: [field('FNH'), field('FNF')],
				}
			);
		})
		.filter(Boolean);
	let failed = false;
	for (const gate of gates) {
		const scoped = files.filter((entry) => entry.file.includes('/' + gate.scope) || entry.file.startsWith(gate.scope));
		const summary = ['lines', 'branches', 'functions'].map((metric) => {
			const [hit, found] = scoped.reduce(([h, f], entry) => [h + entry[metric][0], f + entry[metric][1]], [0, 0]);
			const percent = found ? (hit / found) * 100 : 100;
			if (percent < gate[metric]) failed = true;
			return `${metric} ${percent.toFixed(2)}% (≥${gate[metric]})`;
		});
		console.log(`${gate.scope}** coverage: ${summary.join(', ')}`);
	}
	if (failed) {
		console.error(`${component} coverage is below its gate`);
		process.exitCode = 1;
	}
} finally {
	rmSync(folder, { recursive: true, force: true });
}
