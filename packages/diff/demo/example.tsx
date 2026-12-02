import { useState } from 'react';
import { Radio, RadioGroup, Space } from '@douyinfe/semi-ui';
import { json } from '@codemirror/lang-json';
import '../src/styles.css';
import { DiffViewer, diffLines, diffStats, parseUnifiedDiff, type DiffView } from '../src/index.js';

const language = json();

const before = JSON.stringify(
	{
		name: 'axc-reader',
		version: '1.2.0',
		private: true,
		scripts: { build: 'tsc', test: 'node --test' },
		license: 'MIT',
	},
	null,
	2,
);
const after = JSON.stringify(
	{
		name: 'axc-reader',
		version: '1.3.0',
		private: true,
		scripts: { build: 'tsc -b', test: 'node --test', lint: 'eslint .' },
		license: 'MIT',
		files: ['dist'],
	},
	null,
	2,
);

const patch = `diff --git a/src/list.ts b/src/list.ts
index 3f2a1c0..9b7d4e1 100644
--- a/src/list.ts
+++ b/src/list.ts
@@ -10,6 +10,7 @@ export function visible(items: Item[]) {
   const result = [];
   for (const item of items) {
-    if (item.hidden) continue;
+    if (item.hidden || item.deleted) continue;
+    // Only keep items the user can open.
     result.push(item);
   }
   return result;
@@ -42,4 +43,2 @@ export function total(items: Item[]) {
   let sum = 0;
-  for (const item of items) sum += item.size;
-  return sum;
-}
+  return items.reduce((all, item) => all + item.size, sum);
`;

/** Gallery page of the diff viewer: texts, hunks, notices and the layout switch. */
export function DiffExample() {
	const [view, setView] = useState<DiffView>('unified');
	const [sample, setSample] = useState<'text' | 'hunks' | 'truncated' | 'binary'>('text');
	const textHunks = diffLines(before, after);
	const patchHunks = parseUnifiedDiff(patch);
	return (
		<div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
			<Space>
				<RadioGroup type="button" value={sample} onChange={(event) => setSample(event.target.value)}>
					<Radio value="text">文本对比</Radio>
					<Radio value="hunks">Unified Diff</Radio>
					<Radio value="truncated">已截断</Radio>
					<Radio value="binary">二进制</Radio>
				</RadioGroup>
			</Space>
			{sample === 'text' && (
				<DiffViewer
					before={before}
					after={after}
					language={language}
					view={view}
					onViewChange={setView}
					stats={diffStats(textHunks)}
				/>
			)}
			{sample === 'hunks' && (
				<DiffViewer hunks={patchHunks} view={view} onViewChange={setView} stats={diffStats(patchHunks)} />
			)}
			{sample === 'truncated' && (
				<DiffViewer
					hunks={patchHunks.slice(0, 1)}
					truncated
					view={view}
					onViewChange={setView}
					stats={{ added: 2400, removed: 118 }}
				/>
			)}
			{sample === 'binary' && <DiffViewer binary stats={{ added: 0, removed: 0 }} />}
		</div>
	);
}
