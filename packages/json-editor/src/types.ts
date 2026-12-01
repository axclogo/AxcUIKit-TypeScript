import type { JsonPath } from './core/index.js';

/** Host-owned file picker. Emit only the serializable reference; keep files in the host.
 * In readOnly mode render the display name without a picker; the editor renders the reference.
 * Disabled controls must not select files or emit changes.
 */
export interface FileInputProps {
	label: string;
	describedBy?: string;
	/** Undefined while this value or an ancestor is an unnamed object draft. */
	path?: JsonPath;
	value: string | undefined;
	onChange: (reference: string) => void;
	readOnly?: boolean;
	disabled?: boolean;
}
