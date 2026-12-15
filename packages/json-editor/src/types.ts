import type { IssuePath } from '@axclogo/uikit/shared';

/**
 * Host-owned control of a file field in every state: picker while editing, display when `readOnly`, inactive when
 * `disabled`. The editor renders nothing of its own for a file field. Emit only the serializable reference; keep
 * files in the host.
 */
export interface FileInputProps {
	/** Accessible name of the field. */
	label: string;
	/** Ids of descriptions associated with the field. */
	describedBy?: string;
	/** Current JSON value path. Undefined while this value or an ancestor is an unnamed object draft. */
	path?: IssuePath;
	/** Stored reference, or undefined when the field is missing; the host decides how a missing file looks. */
	value: string | undefined;
	/** Emits a serializable file reference. */
	onChange: (reference: string) => void;
	/** The editor is read-only: show the file without a way to change it, and never call `onChange`. */
	readOnly?: boolean;
	/** The editor is disabled: show the control inactive, and never call `onChange`. */
	disabled?: boolean;
}
