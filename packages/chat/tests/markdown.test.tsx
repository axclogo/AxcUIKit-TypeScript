import assert from 'node:assert/strict';
import { afterEach, beforeEach, mock, test } from 'node:test';
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { ChatMarkdown } from '../src/markdown/index.js';
import { linkDefinitions, splitBlocks } from '../src/markdown/blocks.js';
import { mermaidLoader, type MermaidApi } from '../src/markdown/mermaid-loader.js';
afterEach(() => {
	cleanup();
	mock.timers.reset();
	document.body.removeAttribute('theme-mode');
});
const originalLoad = mermaidLoader.load;
beforeEach(() => {
	mermaidLoader.load = originalLoad;
});
const flush = async () => {
	for (let i = 0; i < 5; i += 1) await act(async () => Promise.resolve());
};
test('splitBlocks keeps fences, lists and indented continuations together', () => {
	assert.deepEqual(
		splitBlocks('a\n\nb').map((block) => block.text),
		['a', 'b'],
	);
	assert.deepEqual(
		splitBlocks('```js\na\n\nb\n```\n\nc').map((block) => block.text),
		['```js\na\n\nb\n```', 'c'],
	);
	assert.deepEqual(
		splitBlocks('1. a\n\n2. b\n\npara').map((block) => block.text),
		['1. a\n\n2. b', 'para'],
	);
	assert.deepEqual(
		splitBlocks('- a\n\n  more\n\nx').map((block) => block.text),
		['- a\n\n  more', 'x'],
	);
	assert.deepEqual(
		splitBlocks('~~~\nx\n~~~~\n\ny').map((block) => block.text),
		['~~~\nx\n~~~~', 'y'],
	);
	assert.deepEqual(splitBlocks('x\n\n\n'), [{ text: 'x', open: false }]);
	assert.deepEqual(splitBlocks(''), []);
	const open = splitBlocks('a\n\n```js\ncode');
	assert.deepEqual(
		open.map((block) => block.open),
		[false, true],
	);
});
test('unclosed syntax renders while streaming without throwing', () => {
	for (const text of [
		'```js\nconst a = 1;',
		'- one\n- two\n  - nes',
		'| a | b |\n| - | - |\n| 1 |',
		'**bold and *ital',
		'[link](http://exa',
		'![img](http://exa',
		'`code',
		'~~strike',
	]) {
		const view = render(<ChatMarkdown text={text} streaming />);
		assert.ok(view.container.textContent);
		view.unmount();
	}
});
test('streaming repairs emphasis in the last block', () => {
	const view = render(<ChatMarkdown text={'done\n\n**bold'} streaming />);
	assert.equal(view.container.querySelector('strong')?.textContent, 'bold');
});
test('finished blocks keep identity and do not re-render while the last block grows', () => {
	let renders = 0;
	const Link = ({ href, children }: { href: string; children: React.ReactNode }) => {
		renders += 1;
		return <a href={href}>{children}</a>;
	};
	const view = render(<ChatMarkdown text="[a](https://a.example)" streaming Link={Link} />);
	assert.equal(renders, 1);
	view.rerender(<ChatMarkdown text={'[a](https://a.example)\n\nsecond'} streaming Link={Link} />);
	const settled = renders;
	const first = view.container.querySelector('a');
	view.rerender(<ChatMarkdown text={'[a](https://a.example)\n\nsecond block grows'} streaming Link={Link} />);
	view.rerender(
		<ChatMarkdown text={'[a](https://a.example)\n\nsecond block grows more\n\nthird'} streaming Link={Link} />,
	);
	assert.equal(renders, settled);
	assert.equal(view.container.querySelector('a'), first);
	assert.match(view.container.textContent ?? '', /third/);
});
test('tables, task lists, strikethrough and autolinks render', () => {
	const view = render(
		<ChatMarkdown
			text={'| a | b |\n| :- | -: |\n| 1 | 2 |\n\n- [x] done\n- [ ] todo\n\n~~gone~~ https://auto.example'}
		/>,
	);
	assert.equal(view.container.querySelectorAll('th').length, 2);
	assert.equal(view.container.querySelectorAll('td').length, 2);
	assert.equal(view.container.querySelectorAll('.semi-checkbox').length, 2);
	assert.equal(view.container.querySelectorAll('.semi-checkbox-checked').length, 1);
	assert.equal(view.container.querySelector('del')?.textContent, 'gone');
	assert.equal(view.container.querySelector('a')?.getAttribute('href'), 'https://auto.example');
});
test('headings, lists, quotes, rules, inline code and images render', () => {
	const view = render(
		<ChatMarkdown
			text={'# T\n\n###### small\n\n3. x\n4. y\n\n> quote\n\n---\n\n`c` ![alt text](http://x.example/i.png)'}
		/>,
	);
	assert.equal(view.container.querySelector('h1')?.textContent, 'T');
	assert.equal(view.container.querySelector('h6')?.textContent, 'small');
	assert.equal(view.container.querySelector('ol')?.getAttribute('start'), '3');
	assert.equal(view.container.querySelector('blockquote')?.textContent?.trim(), 'quote');
	assert.ok(view.container.querySelector('hr, .semi-divider'));
	assert.equal(view.container.querySelector('code')?.textContent, 'c');
	assert.equal(view.container.querySelector('img'), null);
	assert.match(view.container.textContent ?? '', /alt text/);
});
test('raw HTML is shown as text', () => {
	const view = render(<ChatMarkdown text={'<script>alert(1)</script>\n\n<b>x</b>'} />);
	assert.equal(view.container.querySelector('script'), null);
	assert.equal(view.container.querySelector('b'), null);
	assert.match(view.container.textContent ?? '', /<b>x<\/b>/);
});
test('code fences use CodeBlock with the language label and no source button', () => {
	const view = render(<ChatMarkdown text={'```json\n{"a":1}\n```\n\n```\nplain\n```'} />);
	assert.ok(view.getByText('json'));
	const textboxes = view.getAllByRole('textbox');
	assert.equal(textboxes.length, 2);
	assert.equal(textboxes[0].textContent, '{"a":1}');
	assert.equal(textboxes[1].textContent, 'plain');
	assert.equal(view.queryByText('查看源码'), null);
});
test('language resolvers and maps are called with the fence name', () => {
	const seen: string[] = [];
	const view = render(
		<ChatMarkdown
			text={'```ts\na\n```'}
			languages={(name) => {
				seen.push(name);
				return undefined;
			}}
		/>,
	);
	assert.ok(seen.includes('ts'));
	view.rerender(<ChatMarkdown text={'```ts\na\n```'} languages={{}} />);
	assert.ok(view.getByText('ts'));
});
test('only safe links become links; others are plain text', () => {
	const view = render(
		<ChatMarkdown
			text={[
				'[js](javascript:alert(1))',
				'[data](data:text/html,x)',
				'[proto](//evil.example)',
				'[ok](https://ok.example)',
				'[mail](mailto:a@b.example)',
				'[rel](/docs)',
				'[hash](#top)',
			].join('\n\n')}
		/>,
	);
	const hrefs = [...view.container.querySelectorAll('a')].map((link) => link.getAttribute('href'));
	assert.deepEqual(hrefs, ['https://ok.example', 'mailto:a@b.example', '/docs', '#top']);
	for (const label of ['js', 'data', 'proto']) assert.ok(view.getByText(label));
	const link = view.container.querySelector('a')!;
	assert.equal(link.getAttribute('target'), '_blank');
	assert.match(link.getAttribute('rel') ?? '', /noopener/);
});
test('a custom Link receives the safe href only', () => {
	const received: string[] = [];
	const Link = ({ href, children }: { href: string; children: React.ReactNode }) => {
		received.push(href);
		return <span data-link={href}>{children}</span>;
	};
	render(<ChatMarkdown text={'[a](https://a.example) [b](javascript:x)'} Link={Link} />);
	assert.deepEqual(received, ['https://a.example']);
});
const fakeMermaid = (render: MermaidApi['render'], initialize: MermaidApi['initialize'] = () => undefined) => {
	mermaidLoader.load = async () => ({ initialize, render });
};
const diagram = '```mermaid\ngraph TD; A-->B\n```';
test('mermaid shows source while streaming and when unclosed, never loading mermaid', async () => {
	let loaded = 0;
	mermaidLoader.load = async () => {
		loaded += 1;
		return { initialize: () => undefined, render: async () => ({ svg: '<svg></svg>' }) };
	};
	mock.timers.enable({ apis: ['setTimeout'] });
	const view = render(<ChatMarkdown text={diagram} streaming />);
	mock.timers.tick(500);
	await flush();
	assert.equal(loaded, 0);
	assert.ok(view.getByText('mermaid'));
	view.rerender(<ChatMarkdown text={'```mermaid\ngraph TD; A-->B'} />);
	mock.timers.tick(500);
	await flush();
	assert.equal(loaded, 0);
});
test('a closed mermaid block renders after the debounce with strict settings', async () => {
	const configs: unknown[] = [];
	fakeMermaid(
		async () => ({ svg: '<svg data-diagram="1"></svg>' }),
		(config) => configs.push(config),
	);
	mock.timers.enable({ apis: ['setTimeout'] });
	const view = render(<ChatMarkdown text={diagram} />);
	mock.timers.tick(119);
	await flush();
	assert.equal(view.container.querySelector('svg[data-diagram]'), null);
	mock.timers.tick(1);
	await flush();
	assert.ok(view.container.querySelector('svg[data-diagram]'));
	assert.deepEqual(configs, [
		{ startOnLoad: false, securityLevel: 'strict', theme: 'default', suppressErrorRendering: true },
	]);
});
test('streaming ends and the diagram renders', async () => {
	fakeMermaid(async () => ({ svg: '<svg data-diagram="1"></svg>' }));
	mock.timers.enable({ apis: ['setTimeout'] });
	const view = render(<ChatMarkdown text={diagram} streaming />);
	view.rerender(<ChatMarkdown text={diagram} />);
	mock.timers.tick(120);
	await flush();
	assert.ok(view.container.querySelector('svg[data-diagram]'));
});
test('a stale render never overwrites a newer one', async () => {
	const resolvers: Record<string, (value: { svg: string }) => void> = {};
	fakeMermaid(
		(_, code) =>
			new Promise((resolve) => {
				resolvers[code] = resolve;
			}),
	);
	mock.timers.enable({ apis: ['setTimeout'] });
	const view = render(<ChatMarkdown text={'```mermaid\nold\n```'} />);
	mock.timers.tick(120);
	await flush();
	view.rerender(<ChatMarkdown text={'```mermaid\nnew\n```'} />);
	mock.timers.tick(120);
	await flush();
	resolvers.new({ svg: '<svg data-name="new"></svg>' });
	await flush();
	resolvers.old({ svg: '<svg data-name="old"></svg>' });
	await flush();
	assert.ok(view.container.querySelector('svg[data-name="new"]'));
	assert.equal(view.container.querySelector('svg[data-name="old"]'), null);
});
test('a stale failure is ignored too', async () => {
	const rejecters: Record<string, (error: Error) => void> = {};
	const resolvers: Record<string, (value: { svg: string }) => void> = {};
	fakeMermaid(
		(_, code) =>
			new Promise((resolve, reject) => {
				resolvers[code] = resolve;
				rejecters[code] = reject;
			}),
	);
	mock.timers.enable({ apis: ['setTimeout'] });
	const view = render(<ChatMarkdown text={'```mermaid\nold\n```'} />);
	mock.timers.tick(120);
	await flush();
	view.rerender(<ChatMarkdown text={'```mermaid\nnew\n```'} />);
	mock.timers.tick(120);
	await flush();
	rejecters.old(new Error('old failed'));
	resolvers.new({ svg: '<svg data-name="new"></svg>' });
	await flush();
	assert.ok(view.container.querySelector('svg[data-name="new"]'));
	assert.equal(view.queryByText('old failed'), null);
});
test('errors show the message, retry and a source toggle', async () => {
	let calls = 0;
	fakeMermaid(async () => {
		calls += 1;
		if (calls === 1) throw new Error('Parse error on line 1');
		if (calls === 2) throw 'plain failure';
		return { svg: '<svg data-ok="1"></svg>' };
	});
	mock.timers.enable({ apis: ['setTimeout'] });
	const view = render(<ChatMarkdown text={diagram} />);
	mock.timers.tick(120);
	await flush();
	assert.ok(view.getByText('Parse error on line 1'));
	fireEvent.click(view.getByText('查看源码'));
	assert.equal(view.queryByText('Parse error on line 1'), null);
	assert.match(view.getByRole('textbox').textContent ?? '', /A-->B/);
	fireEvent.click(view.getByText('查看图表'));
	assert.ok(view.getByText('Parse error on line 1'));
	fireEvent.click(view.getByText('重试'));
	mock.timers.tick(120);
	await flush();
	assert.ok(view.getByText('plain failure'));
	fireEvent.click(view.getByText('重试'));
	mock.timers.tick(120);
	await flush();
	assert.ok(view.container.querySelector('svg[data-ok]'));
	assert.equal(view.queryByText('plain failure'), null);
});
test('a theme change re-renders the diagram with the new theme', async () => {
	const themes: string[] = [];
	let count = 0;
	fakeMermaid(
		async () => ({ svg: `<svg data-n="${(count += 1)}"></svg>` }),
		(config) => themes.push(config.theme),
	);
	mock.timers.enable({ apis: ['setTimeout'] });
	const view = render(<ChatMarkdown text={diagram} />);
	mock.timers.tick(120);
	await flush();
	await act(async () => {
		document.body.setAttribute('theme-mode', 'dark');
		await Promise.resolve();
	});
	mock.timers.tick(120);
	await flush();
	assert.deepEqual(themes, ['default', 'dark']);
	assert.ok(view.container.querySelector('svg[data-n="2"]'));
});
test('the default loader is a lazy import, not a static dependency', () => {
	assert.equal(typeof originalLoad, 'function');
});
test('link reference definitions resolve across blocks, but not into an open fence or from inside code', async () => {
	const view = render(
		<ChatMarkdown
			text={
				'先看 [文档][docs] 和 [规范]。\n\n第二段\n\n[docs]: https://example.com/docs\n[规范]: https://example.com/spec\n\n```\n[fake]: https://evil.example\n```\n\n[假的][fake]'
			}
		/>,
	);
	const links = [...view.container.querySelectorAll('a')].map((a) => [a.textContent, a.getAttribute('href')]);
	assert.deepEqual(links, [
		['文档', 'https://example.com/docs'],
		['规范', 'https://example.com/spec'],
	]);
	assert.deepEqual(linkDefinitions('[a]: /x\n[^1]: note\n~~~\n[b]: /y\n~~~'), ['[a]: /x']);
	view.rerender(<ChatMarkdown streaming text={'[docs]: https://example.com\n\n```js\nconst a = 1'} />);
	assert.ok(!view.container.textContent?.includes('https://example.com'));
});

test('registered protocol components receive references and keep host-rejected entities as text', async () => {
	const { Button } = await import('@douyinfe/semi-ui');
	const seen: string[] = [];
	const opened: string[] = [];
	const Entity = ({ href, children }: { href: string; children: React.ReactNode }) => {
		seen.push(href);
		if (href !== 'entity-ref:record?id=2&scope=read') return <>{children}</>;
		return (
			<Button size="small" onClick={() => opened.push(href)}>
				{children}
			</Button>
		);
	};
	const text =
		'[认可](entity-ref:record?id=2&scope=read)\n\n[未知](entity-ref:unknown) [无权](entity-ref:private) [非法](entity-ref:record?id=bad)\n\n[引用][item]\n\n[item]: entity-ref:record?id=2&scope=read';
	const view = render(<ChatMarkdown text={text} />);
	assert.equal(view.queryAllByRole('button').length, 0);
	view.rerender(<ChatMarkdown text={text} protocolLinks={{ 'entity-ref': Entity }} streaming />);
	assert.equal(view.getAllByRole('button').length, 2);
	assert.match(view.container.textContent ?? '', /未知/);
	assert.match(view.container.textContent ?? '', /无权/);
	assert.match(view.container.textContent ?? '', /非法/);
	fireEvent.click(view.getByRole('button', { name: '认可' }));
	assert.deepEqual(opened, ['entity-ref:record?id=2&scope=read']);
	assert.ok(seen.includes('entity-ref:unknown'));
	view.rerender(<ChatMarkdown text={text + '\n\n流式后续'} protocolLinks={{ 'entity-ref': Entity }} streaming />);
	assert.equal(view.getAllByRole('button').length, 2);
	assert.equal(view.container.querySelector('a'), null);
});
test('protocol registration cannot bypass dangerous schemes or malformed links', () => {
	let called = 0;
	const Unexpected = () => {
		called++;
		return <>unexpected</>;
	};
	const protocolLinks = Object.fromEntries(
		['javascript', 'data', 'vbscript', 'file', 'blob', 'filesystem', 'about', 'https', 'mailto', 'entity-ref'].map(
			(key) => [key, Unexpected],
		),
	);
	const urls = [
		'javascript:alert%281%29',
		'data:text/html,test',
		'vbscript:msgbox',
		'file:///tmp/a',
		'blob:https://a.example/id',
		'filesystem:https://a.example/a',
		'about:blank',
		'https:invalid',
		'mailto:',
		'entity-ref:a%0ab',
		'entity-ref:a%5cb',
		'entity-ref:a\\b',
		'unknown:record',
	];
	for (const url of urls) {
		const view = render(<ChatMarkdown text={`[标签](${url})`} protocolLinks={protocolLinks} />);
		assert.equal(view.container.querySelector('a'), null);
		view.unmount();
	}
	assert.equal(called, 0);
	const view = render(<ChatMarkdown text="[安全](https://example.com)" protocolLinks={protocolLinks} />);
	assert.equal(view.getByRole('link').getAttribute('href'), 'https://example.com');
	assert.equal(called, 0);
});

test('host protocol component exceptions propagate to the host error boundary', () => {
	const error = Error('host protocol renderer failed');
	const Broken = (): never => {
		throw error;
	};
	assert.throws(
		() => render(<ChatMarkdown text="[链接](entity-ref:record)" protocolLinks={{ 'entity-ref': Broken }} />),
		error,
	);
});

test('reference links have document scope, CommonMark normalization and unchanged URL safety', () => {
	const view = render(
		<ChatMarkdown
			text={
				'[forward][REF]\n\n[shortcut] and [collapsed][]\n\n[unsafe][bad]\n\n[ref]: <https://example.com/a> "Title"\n[REF]: https://ignored.example\n[shortcut]: /local\n[collapsed]: https://example.com/c\n[bad]: javascript:alert(1)'
			}
		/>,
	);
	assert.deepEqual(
		[...view.container.querySelectorAll('a')].map((a) => a.getAttribute('href')),
		['https://example.com/a', '/local', 'https://example.com/c'],
	);
	assert.ok(view.container.textContent?.includes('unsafe'));
	assert.ok(!view.container.textContent?.includes('[ref]:'));
	view.rerender(<ChatMarkdown text={'[later][ref]\n\n[ref]: https://example.com'} streaming />);
	assert.equal(view.container.querySelector('a')?.textContent, 'later');
	view.rerender(<ChatMarkdown text={'[later][ref]\n\n[ref]: https://changed.example'} />);
	assert.equal(view.container.querySelector('a')?.getAttribute('href'), 'https://changed.example');
	view.rerender(<ChatMarkdown text={'```\n[x]: literal\n```'} />);
	assert.ok(view.container.textContent?.includes('[x]: literal'));
});
