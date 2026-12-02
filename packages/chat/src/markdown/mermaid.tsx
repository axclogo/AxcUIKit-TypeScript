import { useEffect, useRef, useState } from 'react';
import { Button, Space, Typography } from '@douyinfe/semi-ui';
import { CodeBlock } from '@axclogo/uikit/code-editor';
import { markdownText } from '../core/locales/markdown.js';
import { mermaidLoader } from './mermaid-loader.js';
type Theme = 'dark' | 'default';
const readTheme = (): Theme => (document.body.getAttribute('theme-mode') === 'dark' ? 'dark' : 'default');
const DEBOUNCE_MS = 120;
let diagramId = 0;
/** Follow `body[theme-mode]`. */
function useTheme(): Theme {
	const [theme, setTheme] = useState(readTheme);
	useEffect(() => {
		const observer = new MutationObserver(() => setTheme(readTheme()));
		observer.observe(document.body, { attributes: true, attributeFilter: ['theme-mode'] });
		setTheme(readTheme());
		return () => observer.disconnect();
	}, []);
	return theme;
}
/**
 * Mermaid diagram. While `pending` (streaming or unclosed fence) the source is shown. Once complete it renders
 * after a short debounce; an incrementing sequence makes sure a stale render never replaces a newer one.
 */
export function MermaidDiagram({ code, pending }: { code: string; pending: boolean }) {
	const theme = useTheme();
	const sequence = useRef(0);
	const [id] = useState(() => `axc-mermaid-${(diagramId += 1)}`);
	const [svg, setSvg] = useState<string>();
	const [error, setError] = useState<string>();
	const [attempt, setAttempt] = useState(0);
	const [showSource, setShowSource] = useState(false);
	useEffect(() => {
		const current = (sequence.current += 1);
		if (pending) return;
		const timer = setTimeout(() => {
			void (async () => {
				const renderId = `${id}-${current}`;
				try {
					const mermaid = await mermaidLoader.load();
					mermaid.initialize({ startOnLoad: false, securityLevel: 'strict', theme, suppressErrorRendering: true });
					const result = await mermaid.render(renderId, code);
					if (current !== sequence.current) return;
					setSvg(result.svg);
					setError(undefined);
				} catch (failure) {
					document.getElementById(`d${renderId}`)?.remove();
					if (current !== sequence.current) return;
					setError(failure instanceof Error ? failure.message : String(failure));
				}
			})();
		}, DEBOUNCE_MS);
		return () => clearTimeout(timer);
	}, [code, pending, theme, attempt, id]);
	const source = <CodeBlock code={code} languageLabel={markdownText.mermaid} maxHeight={400} />;
	if (pending || (svg === undefined && error === undefined)) return source;
	if (svg !== undefined && error === undefined) {
		return (
			<div
				role="img"
				aria-label={markdownText.chart}
				style={{ overflowX: 'auto' }}
				dangerouslySetInnerHTML={{ __html: svg }}
			/>
		);
	}
	return (
		<div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
			<Space>
				{!showSource && (
					<Typography.Text type="danger" size="small">
						{error}
					</Typography.Text>
				)}
				<Button size="small" onClick={() => setAttempt((value) => value + 1)}>
					{markdownText.retry}
				</Button>
				<Button size="small" theme="borderless" onClick={() => setShowSource((value) => !value)}>
					{showSource ? markdownText.viewChart : markdownText.viewSource}
				</Button>
			</Space>
			{showSource && source}
		</div>
	);
}
