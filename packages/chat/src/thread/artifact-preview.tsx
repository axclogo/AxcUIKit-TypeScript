import { useEffect, useState } from 'react';
import { Banner, Spin } from '@douyinfe/semi-ui';
import { Drawer } from '@axclogo/uikit/drawer';
import { CodeBlock } from '@axclogo/uikit/code-editor';
import { safeHref, type ChatArtifactRef } from '../core/index.js';
import { threadText } from '../core/locales/thread.js';
import { useThread } from './context.js';
import { MarkdownText } from './markdown-text.js';
/** Loads the text of an artifact for the preview drawer. Rejections show their message in the drawer. */
export type ChatArtifactLoader = (artifact: ChatArtifactRef, signal: AbortSignal) => Promise<string>;
type Content = { state: 'loading' } | { state: 'ready'; text: string } | { state: 'failed'; message: string };
/** Body of the drawer: loads the text once per artifact and aborts the request when the artifact changes. */
function PreviewBody(props: { artifact: ChatArtifactRef; load: ChatArtifactLoader }) {
	const { artifact, load } = props;
	const [content, setContent] = useState<Content>({ state: 'loading' });
	useEffect(() => {
		const controller = new AbortController();
		setContent({ state: 'loading' });
		load(artifact, controller.signal).then(
			(text) => !controller.signal.aborted && setContent({ state: 'ready', text }),
			(error: unknown) =>
				!controller.signal.aborted &&
				setContent({ state: 'failed', message: error instanceof Error ? error.message : String(error) }),
		);
		return () => controller.abort();
	}, [artifact, load]);
	if (content.state === 'loading')
		return (
			<div className="axc-chat-preview-loading">
				<Spin />
			</div>
		);
	if (content.state === 'failed')
		return <Banner type="danger" fullMode={false} closeIcon={null} description={content.message} />;
	return artifact.kind === 'markdown' ? (
		<MarkdownText text={content.text} />
	) : (
		<CodeBlock code={content.text} languageLabel={artifact.kind} wordWrap />
	);
}
/** Drawer that previews an artifact: Markdown for `kind: 'markdown'`, code for other kinds. */
export function ArtifactPreview(props: {
	artifact: ChatArtifactRef | undefined;
	load: ChatArtifactLoader;
	onClose: () => void;
}) {
	const { Link } = useThread();
	// Keep the last artifact while the drawer animates closed.
	const [shown, setShown] = useState(props.artifact);
	if (props.artifact && props.artifact !== shown) setShown(props.artifact);
	const download = shown?.downloadUrl === undefined ? undefined : safeHref(shown.downloadUrl);
	return (
		<Drawer
			open={props.artifact !== undefined}
			size="medium"
			title={shown?.title}
			headerActions={download && <Link href={download}>{threadText.download}</Link>}
			onClose={props.onClose}
			afterClose={() => setShown(undefined)}
		>
			{shown && <PreviewBody artifact={shown} load={props.load} />}
		</Drawer>
	);
}
