// The public style contract: the only --axc-* variables a host may set. Everything else in a package stylesheet
// is internal and may change without notice. Small adjustments (radius, a few key sizes, frame and accent colors)
// are supported; re-skinning a component is not. `internal` lists variables the components set themselves.
// `from` names older variables that were folded into the public one.
export const styleContract = {
	chat: {
		public: {
			'--axc-chat-radius': {
				description: 'Corner radius of the thread frame, composer and cards.',
				from: ['--axc-chat-radius-large'],
			},
			'--axc-chat-border-color': { description: 'Border color of the thread, parts, files and composer.' },
			'--axc-chat-background': { description: 'Thread background.', from: ['--axc-chat-thread-background'] },
			'--axc-chat-header-background': { description: 'Thread header background.' },
			'--axc-chat-user-bubble-background': { description: "Background of the user's message bubble." },
			'--axc-chat-composer-background': { description: 'Composer input background.' },
			'--axc-chat-content-width': { description: 'Maximum width of the message column.' },
			'--axc-chat-accent': {
				description: 'Accent of the streaming caret, pending prompt outline and icon, and composer focus.',
				from: [
					'--axc-chat-stream-cursor-color',
					'--axc-chat-prompt-outline-stroke',
					'--axc-chat-prompt-icon-color',
					'--axc-chat-composer-focus-border-color',
					'--axc-chat-composer-focus-outline-color',
					'--axc-chat-part-head-focus-outline-color',
				],
			},
		},
	},
	'code-editor': {
		public: {
			'--axc-code-editor-radius': { description: 'Corner radius of the editable editor.' },
			'--axc-code-editor-border-color': {
				description: 'Border color of the editor and code block frames.',
				from: ['--axc-code-block-border-color'],
			},
			'--axc-code-editor-background': { description: 'Background of the editable editor.' },
			'--axc-code-block-radius': { description: 'Corner radius of the code block frame.' },
			'--axc-code-block-background': { description: 'Code block frame background.' },
		},
	},
	condition: {
		public: {
			'--axc-condition-radius': {
				description: 'Corner radius of condition groups.',
				from: ['--axc-condition-border-radius'],
			},
			'--axc-condition-border-color': { description: 'Border color of condition groups.' },
			'--axc-condition-background': { description: 'Background of the top-level condition group.' },
		},
	},
	'decision-plugins': {
		public: {
			'--axc-plugin-radius': { description: 'Corner radius of editor sections.', from: ['--axc-plugin-border-radius'] },
			'--axc-plugin-border-color': { description: 'Border color of editor sections and parameter tables.' },
			'--axc-plugin-background': { description: 'Editor section background.' },
			'--axc-plugin-header-background': {
				description: 'Parameter table header background.',
				from: ['--axc-plugin-head-background'],
			},
		},
	},
	report: {
		public: {
			'--axc-report-radius': { description: 'Corner radius of strategy cards.' },
			'--axc-report-border-color': {
				description: 'Border color of strategy cards, branch separators, the toolbar and condition groups.',
			},
			'--axc-report-background': { description: 'Strategy card background.' },
			'--axc-report-header-background': { description: 'Strategy card header background.' },
			'--axc-report-accent': { description: 'Highlight for evaluator-declared decisive rules.' },
		},
	},
	diff: {
		public: {
			'--axc-diff-radius': { description: 'Corner radius of the viewer frame.' },
			'--axc-diff-border-color': { description: 'Border color of the frame and header.' },
			'--axc-diff-background': { description: 'Frame background.' },
			'--axc-diff-header-background': { description: 'Header bar background.' },
		},
	},
	graph: {
		public: {
			'--axc-graph-height': { description: 'Height of the graph workspace.' },
			'--axc-graph-min-height': { description: 'Minimum height of the graph workspace.' },
			'--axc-graph-radius': { description: 'Corner radius of the workspace frame.' },
			'--axc-graph-border-color': { description: 'Border color of the frame, toolbar, sidebars and nodes.' },
			'--axc-graph-background': { description: 'Workspace background.' },
			'--axc-graph-header-background': { description: 'Toolbar background.', from: ['--axc-graph-toolbar-background'] },
			'--axc-graph-node-width': { description: 'Width of a workbench node of the default size.' },
			'--axc-graph-node-radius': { description: 'Corner radius of workbench nodes.' },
		},
		internal: ['--axc-graph-node-accent', '--axc-graph-badge-fill', '--axc-graph-badge-text'],
	},
	'json-editor': {
		public: {
			'--axc-json-radius': { description: 'Corner radius of the tree frame.', from: ['--axc-json-frame-radius'] },
			'--axc-json-border-color': { description: 'Border color of the frame and rows.' },
			'--axc-json-background': {
				description: 'Tree background.',
				from: ['--axc-json-scroll-background', '--axc-json-tree-background'],
			},
			'--axc-json-header-background': {
				description: 'Column header background.',
				from: ['--axc-json-head-background'],
			},
		},
		internal: ['--axc-json-depth'],
	},
	'log-viewer': {
		public: {
			'--axc-log-viewer-radius': { description: 'Corner radius of the viewer frame.' },
			'--axc-log-viewer-border-color': { description: 'Border color of the frame, toolbar and line numbers.' },
			'--axc-log-viewer-background': { description: 'Log background.' },
			'--axc-log-viewer-header-background': {
				description: 'Toolbar background.',
				from: ['--axc-log-viewer-toolbar-background'],
			},
		},
	},
	table: {
		public: {
			'--axc-table-radius': { description: 'Corner radius of the composed table frame.' },
			'--axc-table-border-color': { description: 'Grid line and frame border color.', from: ['--axc-table-grid'] },
			'--axc-table-background': { description: 'Table and frame background.', from: ['--axc-table-surface'] },
			'--axc-table-header-background': {
				description: 'Column header background.',
				from: ['--axc-table-surface-raised'],
			},
			'--axc-table-header-compact-height': { description: 'Header row height at compact density.' },
			'--axc-table-header-normal-height': { description: 'Header row height at normal density.' },
			'--axc-table-header-spacious-height': { description: 'Header row height at spacious density.' },
			'--axc-table-accent': { description: 'Drag drop indicator and selection accent.' },
		},
		internal: ['--axc-table-row-height'],
	},
};
/** Old variable name → public name, per package. */
export function renames(component) {
	const result = new Map();
	for (const [name, { from = [] }] of Object.entries(styleContract[component]?.public ?? {}))
		for (const old of from) result.set(old, name);
	return result;
}
