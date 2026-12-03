# Host integration acceptance: 0.8.0

Target: React 18.3.1, Semi UI 2.79.0, Vite 7.3.8. The release is **0.8.0** because graph canvas imports change from the host's 0.7.0 contract. No compatibility aliases are added. README files, API Extractor reports and CHANGELOG describe the final contracts.

| Item | Implementation / public contract                                                                                       | Regression evidence                                                                             |
| ---- | ---------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| 1    | `package.json` retains `prepare: npm run build`; branch includes the previously local commits                          | GitHub commit consumer install, export/style resolution and Vite probe                          |
| 2    | `graph/relation` owns G6; `graph/workbench` owns React Flow/Dagre; `graph` is engine-free                              | `scripts/check-relation-vite.mjs`, existing graph bundle/runtime probes                         |
| 3    | `testing` exports `installGeometry` and `Geometry`; no React/testing-library runtime dependency                        | `packages/testing/tests/geometry.test.tsx`; `packages/testing/README.md`                        |
| 4    | `DialogProps = ConfirmDialogProps \| CloseOnlyDialogProps`; `closeOnly`, `closeText`                                   | `packages/feedback/tests/feedback.test.tsx`                                                     |
| 5    | `NotifyOptions.action: NotifyAction` (`text`, `onClick`); durations remain 2/3/4/5 seconds                             | `packages/feedback/tests/feedback.test.tsx`                                                     |
| 6    | `Drawer.subtitle`                                                                                                      | `packages/drawer/tests/drawer.test.tsx`                                                         |
| 7    | Composer clears Semi TextArea's inner border/background through public `style`                                         | `host-integration.test.tsx`; `scripts/check-composer-browser.mjs`; four theme/state screenshots |
| 8    | `ChatComposerHandle.setText/insertText/focus`, `ChatThread.composerRef`                                                | `composer.test.tsx`, `thread.test.tsx`, `host-integration.test.tsx` (thread switching)          |
| 9    | `ChatThread.placeholder/composerLabel`, `ChatComposer.placeholder/label`; default accessible name                      | `host-integration.test.tsx`                                                                     |
| 10   | `slots.composerTools` and standalone `ChatComposer.tools`                                                              | `composer.test.tsx` (no file-picker propagation), `thread.test.tsx`                             |
| 11   | Named prompt regions; `ChatPrompt` adds `type: 'choice'`, `ChatChoiceOption[]`; responses include `{ choice: string }` | `thread-prompts.test.tsx`, `host-integration.test.tsx`                                          |
| 12   | Escape cancels inline editing, excluding composition and legacy IME keyCode 229                                        | `host-integration.test.tsx`                                                                     |
| 13   | Each mounted part root has `data-part-id`, including expanded grouped tools                                            | `host-integration.test.tsx`                                                                     |
| 14   | Tool headings and surfaced group tags have original-name tooltips                                                      | `host-integration.test.tsx`                                                                     |
| 15   | `ChatActor.showName` default; `ChatMessage.showName` override; boolean parser validation                               | `host-integration.test.tsx`                                                                     |
| 16   | Reference definitions parsed with document scope by Semi CommonMark renderer; URL filtering unchanged                  | `markdown.test.tsx` (forward, collapsed, shortcut, duplicate, unsafe and streaming references)  |

Chat test paths are under `packages/chat/tests/`. API reports are under each component's `api/*.api.md`, including the new `packages/testing/api/index.api.md`.

Run `npm run verify` for formatting, TypeScript, boundaries, lint, knip, publish metadata tests, all component coverage gates, build, API drift, size budgets, entry types and production build checks. Run `npm run test:composer-browser` after `npx playwright install chromium`; alternatively select an installed Chrome with `PLAYWRIGHT_CHANNEL=chrome`.

Screenshots: [light hover](screenshots/composer-light-hover.png), [light focus](screenshots/composer-light-focus.png), [dark hover](screenshots/composer-dark-hover.png), [dark focus](screenshots/composer-dark-focus.png).

The source fixes were made in an isolated checkout to preserve uncommitted host/UIKit edits. The pushed `codex/uikit-host-integration` branch carries the changes and their baseline history. It does not publish an npm release or update the host dependency automatically.
