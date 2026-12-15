import {
	forwardRef,
	isValidElement,
	memo,
	useMemo,
	type ComponentProps,
	type ComponentType,
	type HTMLAttributes,
	type ReactElement,
	type ReactNode,
} from 'react';
import remend from 'remend';
import { Checkbox, MarkdownRender, Typography } from '@douyinfe/semi-ui';
import { CodeBlock, type CodeBlockProps } from '@axclogo/uikit/code-editor';
import { safeHref } from '../core/href.js';
import { linkDefinitions, splitBlocks } from './blocks.js';
import { MermaidDiagram } from './mermaid.js';
/** CodeMirror language extension accepted by the code blocks. */
export type ChatMarkdownLanguage = NonNullable<CodeBlockProps['language']>;
/** Language extensions by fence name (for example `json`), or a resolver called with the fence name. Keep results stable across renders. */
export type ChatMarkdownLanguages =
	Readonly<Record<string, ChatMarkdownLanguage>> | ((name: string) => ChatMarkdownLanguage | undefined);
/**
 * Props of every link component: `Link` (the href has passed `safeHref`) and each `protocolLinks` component (the raw
 * href of its registered protocol, which the component validates).
 */
export interface ChatLinkProps {
	/** Link target. `Link` receives a `safeHref`-allowed URL; a protocol component receives the raw href and must validate it. */
	href: string;
	/** Rendered link content from the Markdown source. */
	children: ReactNode;
}
/** Components keyed by lowercase custom protocol (without colon). */
export type ChatProtocolLinks = Readonly<Record<string, ComponentType<ChatLinkProps>>>;
/** Props of `ChatMarkdown`. Native div attributes and `ref` apply to the root element. */
export interface ChatMarkdownProps extends Omit<HTMLAttributes<HTMLDivElement>, 'children'> {
	/** Markdown source. Raw HTML is shown as text; math is not supported. */
	text: string;
	/** True while `text` is still growing: the last block is repaired with `remend` and Mermaid shows its source. */
	streaming?: boolean;
	/** Link component. The default is a Semi `Typography.Text` link that opens in a new tab with `rel="noopener noreferrer"`. */
	Link?: ComponentType<ChatLinkProps>;
	/** Components keyed by lowercase custom protocol (without colon). Reject unknown entities or permissions by returning children. Never emit an unchecked href. Unsafe browser protocols and malformed URLs are never dispatched. Keep the map stable. */
	protocolLinks?: ChatProtocolLinks;
	/** Language extensions for code fences. Without a match the code is plain monospace. */
	languages?: ChatMarkdownLanguages;
}
type Components = NonNullable<ComponentProps<typeof MarkdownRender>['components']>;
const Semi = MarkdownRender.defaultComponents;
const DefaultLink = ({ href, children }: ChatLinkProps) => (
	<Typography.Text link={{ href, target: '_blank', rel: 'noopener noreferrer' }}>{children}</Typography.Text>
);
interface MdNode {
	type: string;
	children?: MdNode[];
}
/** Remark plugin: raw HTML stays visible as text instead of being dropped or rendered. */
function htmlAsText() {
	const walk = (node: MdNode) => {
		if (node.type === 'html') node.type = 'text';
		node.children?.forEach(walk);
	};
	return walk;
}
// A unified preset: Semi's types accept plugin functions, but its runtime prop check accepts only objects.
const remarkPlugins = [{ plugins: [htmlAsText] }];
const resolveLanguage = (languages: ChatMarkdownLanguages | undefined, name: string) =>
	typeof languages === 'function' ? languages(name) : languages?.[name];
/** Semi MarkdownRender components, with safe links, CodeBlock fences, Mermaid diagrams and unpaginated tables. */
function createComponents(
	Link: ComponentType<ChatLinkProps>,
	languages: ChatMarkdownLanguages | undefined,
	pending: boolean,
	protocolLinks: ChatMarkdownProps['protocolLinks'],
): Components {
	return {
		a: ({ href, children }: { href?: string; children?: ReactNode }) => {
			const safe = href === undefined ? undefined : safeHref(href);
			if (safe !== undefined) return <Link href={safe}>{children}</Link>;
			const protocol = href?.match(/^([a-z][a-z0-9+.-]*):/i)?.[1].toLowerCase();
			const Custom =
				href !== undefined &&
				protocol !== undefined &&
				!/[\u0000-\u0020\u007f-\u009f\\]|%(?:0[0-9a-f]|1[0-9a-f]|20|7f|5c)|%c2%[89][0-9a-f]/i.test(href) &&
				!/^(?:javascript|vbscript|data|file|blob|filesystem|about|https?|mailto)$/.test(protocol) &&
				Object.hasOwn(protocolLinks ?? {}, protocol)
					? protocolLinks?.[protocol]
					: undefined;
			return Custom && href !== undefined ? <Custom href={href}>{children}</Custom> : <>{children}</>;
		},
		img: ({ alt }: { alt?: string }) => <>{alt}</>,
		input: ({ checked }: { checked?: boolean }) => (
			<Checkbox checked={checked} disabled className="axc-chat-md-checkbox" />
		),
		table: ({ children }: { children?: ReactNode }) => (
			<div className="axc-chat-md-table">
				<Semi.table size="small" pagination={false} bordered>
					{children}
				</Semi.table>
			</div>
		),
		// Inline code; fences reach `pre`, which reads the code element's props.
		code: ({ children }: { children?: ReactNode }) => <Typography.Text code>{children}</Typography.Text>,
		pre: ({ children }: { children?: ReactNode }) => {
			const code = isValidElement(children)
				? (children as ReactElement<{ className?: string; children?: ReactNode }>)
				: undefined;
			const raw = typeof code?.props.children === 'string' ? code.props.children : '';
			const name = code?.props.className
				?.split(' ')
				.find((value) => value.startsWith('language-'))
				?.slice('language-'.length);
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
	};
}
interface BlockProps {
	text: string;
	pending: boolean;
	Link: ComponentType<ChatLinkProps>;
	languages: ChatMarkdownLanguages | undefined;
	protocolLinks: ChatMarkdownProps['protocolLinks'];
	repair: boolean;
	/** Link reference definitions of the whole text, appended after the (repaired) block. */
	definitions: string;
}
const Block = memo(function Block({ text, pending, Link, languages, protocolLinks, repair, definitions }: BlockProps) {
	const components = useMemo(
		() => createComponents(Link, languages, pending, protocolLinks),
		[Link, languages, pending, protocolLinks],
	);
	return (
		<MarkdownRender
			className="axc-chat-md"
			format="md"
			raw={(repair ? remend(text) : text) + (definitions === '' ? '' : '\n\n' + definitions)}
			components={components}
			remarkPlugins={remarkPlugins}
		/>
	);
});
/**
 * Streaming-safe Markdown view for chat messages, rendered by Semi `MarkdownRender` in plain Markdown
 * mode (no MDX expressions; it compiles with `new Function`, so a CSP needs `unsafe-eval`). Text is split into top-level blocks, finished blocks are
 * memoized so they do not re-render while the last block grows, and while `streaming` the last block is
 * repaired with `remend`. GFM tables (Semi Table), task lists, strikethrough and autolinks are supported; raw HTML is
 * shown as text, images show their alt text, math is not supported. Links render only for `safeHref`-allowed
 * URLs unless a custom protocol component is explicitly registered. Code fences use `CodeBlock`; closed `mermaid` fences render as diagrams.
 */
export const ChatMarkdown = forwardRef<HTMLDivElement, ChatMarkdownProps>(function ChatMarkdown(
	{ text, streaming = false, Link = DefaultLink, languages, protocolLinks, className, style, ...htmlProps },
	ref,
) {
	const blocks = useMemo(() => splitBlocks(text), [text]);
	// Definitions render nothing, so every block can carry all of them and resolve references across blocks.
	const definitions = useMemo(() => linkDefinitions(text).join('\n'), [text]);
	return (
		<div {...htmlProps} ref={ref} className={['axc-chat-markdown', className].filter(Boolean).join(' ')} style={style}>
			{blocks.map((block, index) => {
				const last = index === blocks.length - 1;
				return (
					<Block
						// Blocks are derived from the text and have no ids; a position keeps each finished block memoized
						// while streaming only ever changes the last one.
						key={index}
						text={block.text}
						// Inside an unclosed fence the definitions would turn into code.
						definitions={block.open ? '' : definitions}
						pending={block.open || (last && streaming)}
						repair={last && streaming}
						Link={Link}
						languages={languages}
						protocolLinks={protocolLinks}
					/>
				);
			})}
		</div>
	);
});
