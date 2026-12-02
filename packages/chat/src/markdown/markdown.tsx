import { memo, useMemo, type ComponentType, type CSSProperties, type ReactNode } from 'react';
import ReactMarkdown, { type Components } from 'react-markdown';
import remarkGfm from 'remark-gfm';
import remend from 'remend';
import { Checkbox, Divider, Typography } from '@douyinfe/semi-ui';
import { CodeBlock, type CodeBlockProps } from '@axclogo/uikit/code-editor';
import { safeHref } from '../core/href.js';
import { splitBlocks } from './blocks.js';
import { MermaidDiagram } from './mermaid.js';
/** CodeMirror language extension accepted by the code blocks. */
export type ChatMarkdownLanguage = NonNullable<CodeBlockProps['language']>;
/** Language extensions by fence name (for example `json`), or a resolver called with the fence name. Keep results stable across renders. */
export type ChatMarkdownLanguages =
	Readonly<Record<string, ChatMarkdownLanguage>> | ((name: string) => ChatMarkdownLanguage | undefined);
/** Props of a link component given to {@link ChatMarkdownProps.Link}. `href` has already passed `safeHref`. */
export interface ChatMarkdownLinkProps {
	href: string;
	children: ReactNode;
}
/** Props of {@link ChatMarkdown}. */
export interface ChatMarkdownProps {
	/** Markdown source. Raw HTML is shown as text; math is not supported. */
	text: string;
	/** True while `text` is still growing: the last block is repaired with `remend` and Mermaid shows its source. */
	streaming?: boolean;
	/** Link component. The default is a Semi `Typography.Text` link that opens in a new tab with `rel="noopener noreferrer"`. */
	Link?: ComponentType<ChatMarkdownLinkProps>;
	/** Language extensions for code fences. Without a match the code is plain monospace. */
	languages?: ChatMarkdownLanguages;
}
const DefaultLink = ({ href, children }: ChatMarkdownLinkProps) => (
	<Typography.Text link={{ href, target: '_blank', rel: 'noopener noreferrer' }}>{children}</Typography.Text>
);
const tableCell: CSSProperties = {
	padding: '8px 12px',
	border: '1px solid var(--semi-color-border)',
};
const listStyle: CSSProperties = { margin: '4px 0', paddingInlineStart: 24 };
const resolveLanguage = (languages: ChatMarkdownLanguages | undefined, name: string) =>
	typeof languages === 'function' ? languages(name) : languages?.[name];
function createComponents(
	Link: ComponentType<ChatMarkdownLinkProps>,
	languages: ChatMarkdownLanguages | undefined,
	pending: boolean,
): Components {
	const heading = (level: 1 | 2 | 3 | 4 | 5 | 6) =>
		function Heading({ children }: { children?: ReactNode }) {
			return <Typography.Title heading={level}>{children}</Typography.Title>;
		};
	return {
		h1: heading(1),
		h2: heading(2),
		h3: heading(3),
		h4: heading(4),
		h5: heading(5),
		h6: heading(6),
		p: ({ children }) => <Typography.Paragraph>{children}</Typography.Paragraph>,
		a: ({ href, children }) => {
			const safe = href === undefined ? undefined : safeHref(href);
			return safe === undefined ? <>{children}</> : <Link href={safe}>{children}</Link>;
		},
		img: ({ alt }) => <>{alt}</>,
		ul: ({ children, className }) => (
			<ul className={className} style={listStyle}>
				{children}
			</ul>
		),
		ol: ({ children, start }) => (
			<ol start={start} style={listStyle}>
				{children}
			</ol>
		),
		li: ({ children, className }) => (
			<li
				style={
					className === 'task-list-item'
						? { display: 'flex', alignItems: 'baseline', gap: 4, listStyle: 'none', marginInlineStart: -24 }
						: undefined
				}
			>
				{children}
			</li>
		),
		input: ({ checked }) => <Checkbox checked={checked} disabled style={{ marginInlineEnd: 4 }} />,
		blockquote: ({ children }) => (
			<blockquote
				style={{
					margin: '8px 0',
					paddingInlineStart: 12,
					borderInlineStart: '4px solid var(--semi-color-border)',
					color: 'var(--semi-color-text-2)',
				}}
			>
				{children}
			</blockquote>
		),
		hr: () => <Divider margin="12px" />,
		code: ({ children }) => <Typography.Text code>{children}</Typography.Text>,
		pre: ({ node }) => {
			const code = node?.children[0];
			const raw = code?.type === 'element' && code.children[0]?.type === 'text' ? code.children[0].value : '';
			const classes = code?.type === 'element' ? code.properties.className : undefined;
			const name = Array.isArray(classes)
				? classes
						.map(String)
						.find((value) => value.startsWith('language-'))
						?.slice('language-'.length)
				: undefined;
			const source = raw.endsWith('\n') ? raw.slice(0, -1) : raw;
			if (name === 'mermaid') return <MermaidDiagram code={source} pending={pending} />;
			return (
				<CodeBlock
					code={source}
					languageLabel={name}
					language={name === undefined ? undefined : resolveLanguage(languages, name)}
					maxHeight={400}
				/>
			);
		},
		table: ({ children }) => (
			<div style={{ overflowX: 'auto', margin: '8px 0' }}>
				<table style={{ borderCollapse: 'collapse' }}>{children}</table>
			</div>
		),
		th: ({ children, style }) => (
			<th style={{ ...tableCell, background: 'var(--semi-color-fill-0)', textAlign: 'start', ...style }}>{children}</th>
		),
		td: ({ children, style }) => <td style={{ ...tableCell, ...style }}>{children}</td>,
	};
}
interface BlockProps {
	text: string;
	pending: boolean;
	Link: ComponentType<ChatMarkdownLinkProps>;
	languages: ChatMarkdownLanguages | undefined;
	repair: boolean;
}
const remarkPlugins = [remarkGfm];
const Block = memo(function Block({ text, pending, Link, languages, repair }: BlockProps) {
	const components = useMemo(() => createComponents(Link, languages, pending), [Link, languages, pending]);
	return (
		<ReactMarkdown remarkPlugins={remarkPlugins} components={components}>
			{repair ? remend(text) : text}
		</ReactMarkdown>
	);
});
/**
 * Streaming-safe Markdown view for chat messages. Text is split into top-level blocks, finished blocks are
 * memoized so they do not re-render while the last block grows, and while `streaming` the last block is
 * repaired with `remend`. GFM tables, task lists, strikethrough and autolinks are supported; raw HTML is
 * shown as text, images show their alt text, math is not supported. Links render only for `safeHref`-allowed
 * URLs. Code fences use `CodeBlock`; closed `mermaid` fences render as diagrams.
 */
export function ChatMarkdown({ text, streaming = false, Link = DefaultLink, languages }: ChatMarkdownProps) {
	const blocks = useMemo(() => splitBlocks(text), [text]);
	return (
		<div style={{ minWidth: 0 }}>
			{blocks.map((block, index) => {
				const last = index === blocks.length - 1;
				return (
					<Block
						// Blocks are derived from the text and have no ids; a position keeps each finished block memoized
						// while streaming only ever changes the last one.
						key={index}
						text={block.text}
						pending={block.open || (last && streaming)}
						repair={last && streaming}
						Link={Link}
						languages={languages}
					/>
				);
			})}
		</div>
	);
}
