/** The part of the mermaid API this package uses. */
export interface MermaidApi {
	initialize(config: {
		startOnLoad: boolean;
		securityLevel: 'strict';
		theme: 'dark' | 'default';
		suppressErrorRendering: boolean;
	}): void;
	render(id: string, text: string): Promise<{ svg: string }>;
}
/** Loads mermaid on first use. Tests replace `load`; the default is a dynamic import so mermaid stays a lazy chunk. */
export const mermaidLoader: { load: () => Promise<MermaidApi> } = {
	load: async () => (await import('mermaid')).default,
};
