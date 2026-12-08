import { Banner, Button, Tag, Typography } from '@douyinfe/semi-ui';
import { IconAlertCircle, IconBranch, IconFile, IconTerminal } from '@douyinfe/semi-icons';
import { safeHref, formatDuration, type ChatArtifactRef, type ChatMessage, type ChatPart } from '../core/index.js';
import { threadText } from '../core/locales/thread.js';
import { formatSize } from '../internal/attachments.js';
import { Hint } from '../internal/hint.js';
import { usePanelState, useThread } from './context.js';
import { JsonBlock } from './json.js';
import { MarkdownText } from './markdown-text.js';
import { StatusPanel, StatusTag } from './status-panel.js';
import { CodeBlock } from '@axclogo/uikit/code-editor';
type Of<T extends ChatPart['type']> = Extract<ChatPart, { type: T }>;
/** Reasoning of the assistant, collapsed until the user opens it. */
export function ReasoningPart(props: { part: Of<'reasoning'>; messageId: string }) {
	const { part } = props;
	const running = part.status === 'running';
	const [open, setOpen] = usePanelState(props.messageId + '/' + part.id);
	return (
		<StatusPanel
			title={part.title ?? (running ? threadText.reasoningRunning : threadText.reasoning)}
			status={part.status}
			icon={<IconBranch />}
			open={open}
			onOpenChange={setOpen}
		>
			<Typography.Text type="tertiary" className="axc-chat-plain">
				{part.text}
			</Typography.Text>
		</StatusPanel>
	);
}
/**
 * Card with view and download links. Links only appear for URLs that pass `safeHref`. The summary line and
 * links sit under the title, indented past the file icon.
 */
export function ArtifactCard(props: { artifact: ChatArtifactRef; summary?: string }) {
	const { artifact, summary } = props;
	const { Link, previewArtifact } = useThread();
	const view = artifact.viewUrl === undefined ? undefined : safeHref(artifact.viewUrl);
	const download = artifact.downloadUrl === undefined ? undefined : safeHref(artifact.downloadUrl);
	const detail =
		summary !== undefined || artifact.size !== undefined
			? [summary, artifact.size === undefined ? undefined : formatSize(artifact.size)].filter(Boolean).join(' · ')
			: undefined;
	const open = previewArtifact !== undefined || view !== undefined;
	return (
		<div className="axc-chat-part axc-chat-part-card axc-chat-artifact">
			<span className="axc-chat-part-icon">
				<IconFile />
			</span>
			<span className="axc-chat-artifact-title">
				<Typography.Text strong ellipsis={{ showTooltip: false }} className="axc-chat-part-title">
					{artifact.title}
				</Typography.Text>
				<Tag size="small" type="light">
					{artifact.kind}
				</Tag>
			</span>
			{(detail !== undefined || open || download) && (
				<span className="axc-chat-artifact-foot">
					{detail !== undefined && (
						<Typography.Text
							type="tertiary"
							size="small"
							ellipsis={{ showTooltip: false }}
							className="axc-chat-artifact-detail"
						>
							{detail}
						</Typography.Text>
					)}
					<span className="axc-chat-links">
						{previewArtifact ? (
							<Button size="small" theme="borderless" onClick={() => previewArtifact(artifact)}>
								{threadText.preview}
							</Button>
						) : (
							view && <Link href={view}>{threadText.view}</Link>
						)}
						{download && <Link href={download}>{threadText.download}</Link>}
					</span>
				</span>
			)}
		</div>
	);
}
/** Compact banner strip for a notice. */
export function NoticeBar(props: { part: Of<'notice'> }) {
	const { tone, text } = props.part;
	return (
		<Banner
			className="axc-chat-notice"
			type={tone === 'error' ? 'danger' : tone}
			description={text}
			closeIcon={null}
			fullMode={false}
			bordered
		/>
	);
}
/** Inline error text with a retry button when the error is retryable and the host handles retries. */
export function InlineError(props: { message: string; retry?: () => unknown }) {
	return (
		<div className="axc-chat-error">
			<IconAlertCircle className="axc-chat-error-icon" />
			<Typography.Text type="danger">{props.message}</Typography.Text>
			{props.retry && (
				<Button size="small" theme="borderless" onClick={() => void props.retry?.()}>
					{threadText.retry}
				</Button>
			)}
		</div>
	);
}
/** One tool call. Collapsed by default; shows arguments, summary, raw output, error and artifacts when opened. */
export function ToolPart(props: { part: Of<'tool'>; messageId: string; variant?: 'card' | 'step' }) {
	const { part } = props;
	const { toolLabel, languages } = useThread();
	const [open, setOpen] = usePanelState(props.messageId + '/' + part.id);
	const live = part.status === 'pending' || part.status === 'running';
	const preview = part.argsPreview !== undefined && (live || part.args === undefined);
	const language = typeof languages === 'function' ? languages('json') : languages?.json;
	const title = part.title ?? toolLabel?.(part.toolName) ?? part.toolName;
	return (
		<StatusPanel
			title={title}
			titleHint={title !== part.toolName ? part.toolName : undefined}
			status={part.status}
			meta={part.durationMs === undefined ? undefined : formatDuration(part.durationMs)}
			icon={<IconTerminal />}
			variant={props.variant}
			partId={props.variant === 'step' ? part.id : undefined}
			open={open}
			onOpenChange={setOpen}
		>
			{title !== part.toolName && (
				<Typography.Text type="tertiary" size="small">
					{threadText.tool}
					<Typography.Text code size="small">
						{part.toolName}
					</Typography.Text>
				</Typography.Text>
			)}
			{(preview || part.args !== undefined) && (
				<Section title={threadText.args}>
					{preview ? (
						<CodeBlock code={part.argsPreview!} label={threadText.args} maxHeight={320} wordWrap />
					) : (
						<JsonBlock value={part.args} label={threadText.args} language={language} />
					)}
				</Section>
			)}
			{part.summary !== undefined && (
				<Section title={threadText.summary}>
					<MarkdownText text={part.summary} streaming={live} />
				</Section>
			)}
			{part.output !== undefined && (
				<Section title={threadText.output}>
					<JsonBlock value={part.output} label={threadText.output} language={language} />
				</Section>
			)}
			{part.error !== undefined && (
				<Section title={threadText.error}>
					<Typography.Text type="danger">{part.error}</Typography.Text>
				</Section>
			)}
			{part.artifacts?.map((artifact) => (
				<ArtifactCard key={artifact.id} artifact={artifact} />
			))}
		</StatusPanel>
	);
}
function Section(props: { title: string; children: React.ReactNode }) {
	return (
		<div className="axc-chat-section">
			<Typography.Text type="tertiary" size="small">
				{props.title}
			</Typography.Text>
			{props.children}
		</div>
	);
}
/** Overall status of a group of tool calls. */
function groupStatus(parts: readonly Of<'tool'>[]): 'running' | 'failed' | 'aborted' | 'done' {
	if (parts.some((part) => part.status === 'pending' || part.status === 'running')) return 'running';
	if (parts.some((part) => part.status === 'error')) return 'failed';
	if (parts.some((part) => part.status === 'aborted')) return 'aborted';
	return 'done';
}
const groupTag = { running: 'running', failed: 'error', aborted: 'aborted', done: 'done' } as const;
/**
 * Consecutive tool calls under one collapsed header: the group title, the overall status and one tag for
 * each call that is running or failed, so they stay visible while the group is collapsed.
 */
export function ToolGroup(props: { id: string; parts: readonly Of<'tool'>[]; messageId: string }) {
	const { toolLabel } = useThread();
	const [open, setOpen] = usePanelState(props.messageId + '/group:' + props.id);
	const status = groupStatus(props.parts);
	const surfaced = props.parts.filter((part) => part.status !== 'done' && part.status !== 'aborted');
	return (
		<StatusPanel
			title={threadText.toolGroup(props.parts.length)}
			status={groupTag[status]}
			statusLabel={threadText.groupStatus[status]}
			icon={<IconTerminal />}
			surfaced={surfaced.map((part) => {
				const label = part.title ?? toolLabel?.(part.toolName) ?? part.toolName;
				return (
					<Hint key={part.id} content={label !== part.toolName ? part.toolName : undefined}>
						<StatusTag status={part.status === 'error' ? 'error' : 'running'} label={label} />
					</Hint>
				);
			})}
			open={open}
			onOpenChange={setOpen}
		>
			{props.parts.map((part) => (
				<ToolPart key={part.id} part={part} messageId={props.messageId} variant="step" />
			))}
		</StatusPanel>
	);
}
/** Renders a custom part through the host's `renderPart`. */
export function CustomPart(props: { part: Of<'custom'>; message: ChatMessage }) {
	return <>{useThread().renderPart!(props.part, props.message)}</>;
}
