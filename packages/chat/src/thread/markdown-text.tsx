import { lazy, Suspense } from 'react';
import { useThread } from './context.js';
const Markdown = lazy(() =>
	import('@axclogo/uikit/chat/markdown').then((module) => ({ default: module.ChatMarkdown })),
);
/**
 * Markdown text, loaded on first use. Shows the plain text until the Markdown module has loaded.
 * While `streaming` a blinking caret follows the last paragraph.
 */
export function MarkdownText(props: { text: string; streaming?: boolean }) {
	const { Link, languages, protocolLinks } = useThread();
	return (
		<div className={'axc-chat-text' + (props.streaming ? ' is-streaming' : '')}>
			<Suspense fallback={<div className="axc-chat-plain">{props.text}</div>}>
				<Markdown
					text={props.text}
					streaming={props.streaming}
					Link={Link}
					languages={languages}
					protocolLinks={protocolLinks}
				/>
			</Suspense>
		</div>
	);
}
