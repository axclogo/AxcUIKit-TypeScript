import { createContext, type ReactNode } from 'react';
import type { FileInputProps } from '../types.js';
/** Renders a host-owned picker for a file reference field. */
export type RenderFileInput = (props: FileInputProps) => ReactNode;
/** Host file picker and the optional lookup that turns a stored reference into a display name. */
export interface FileHost {
	render?: RenderFileInput;
	getName?: (reference: string) => string;
}
/** Carries the host's file picker to value editors at any depth. */
export const FileInputContext = createContext<FileHost>({});
