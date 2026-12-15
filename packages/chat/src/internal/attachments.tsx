import { Tag } from '@douyinfe/semi-ui';
import { IconFile } from '@douyinfe/semi-icons';
import { Hint } from './hint.js';
/** One attachment as shown in {@link AttachmentList}. */
export interface AttachmentView {
	key: string;
	name: string;
	/** Image previews show a thumbnail when `previewUrl` is set. */
	previewUrl?: string;
	size?: number;
	/** Marks the attachment as failed; the reason shows in a tooltip. */
	error?: string;
}
/** Formats a byte count as B, KB or MB. */
export function formatSize(bytes: number): string {
	if (bytes < 1024) return bytes + ' B';
	if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
	return (bytes / 1024 / 1024).toFixed(1) + ' MB';
}
/**
 * Compact row of attachment tags: a thumbnail for images, name and size for other files.
 * A failed attachment turns red with its reason in a tooltip. `onRemove` adds a close button to each tag.
 */
export function AttachmentList(props: {
	items: readonly AttachmentView[];
	onRemove?: (key: string) => void;
	className?: string;
}) {
	const { items, onRemove, className } = props;
	return (
		<div className={'axc-chat-attachments' + (className ? ' ' + className : '')}>
			{items.map((item) => (
				<Hint key={item.key} content={item.error ?? item.name} className="axc-chat-attachment">
					<Tag
						size="large"
						className="axc-chat-attachment-tag"
						aria-label={item.error === undefined ? item.name : `${item.name}: ${item.error}`}
						tabIndex={onRemove === undefined ? 0 : undefined}
						color={item.error ? 'red' : 'white'}
						type="light"
						avatarSrc={item.previewUrl}
						avatarShape="square"
						prefixIcon={item.previewUrl ? undefined : <IconFile aria-hidden />}
						closable={onRemove !== undefined}
						onClose={() => onRemove?.(item.key)}
					>
						{item.name + (item.size === undefined ? '' : ' (' + formatSize(item.size) + ')')}
					</Tag>
				</Hint>
			))}
		</div>
	);
}
