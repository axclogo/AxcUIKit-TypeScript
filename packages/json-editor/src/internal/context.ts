import { createContext, type ReactNode } from 'react';
import type { FileInputProps } from '../types.js';
/** Renders a host-owned control for a file reference field, editable, read-only or disabled. */
export type RenderFileInput = (props: FileInputProps) => ReactNode;
/** Host file control. */
export interface FileHost {
	render?: RenderFileInput;
}
/** Carries the host's file picker to value editors at any depth. */
export const FileInputContext = createContext<FileHost>({});
