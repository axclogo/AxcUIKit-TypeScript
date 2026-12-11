import type { IssuePath } from '@axclogo/uikit/shared';

/** Host-owned file picker. Emit only the serializable reference; keep files in the host. */
export interface FileInputProps {
	/** Accessible name for the picker control. */
	label: string;
	/** Ids of descriptions associated with the picker control. */
	describedBy?: string;
	/** Current JSON value path. Undefined while this value or an ancestor is an unnamed object draft. */
	path?: IssuePath;
	/** Stored reference, or undefined when the field is missing. An empty string is a valid reference. */
	value: string | undefined;
	/** Emits a serializable file reference. */
	onChange: (reference: string) => void;
	/** Requests a non-editable display when the editor is read-only. */
	readOnly?: boolean;
	/** Disables file selection and change emission. */
	disabled?: boolean;
}
