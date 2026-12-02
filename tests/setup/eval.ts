// The published AxcEval Node build, shared by tests that check UIKit against the real evaluator.
import { createRequire } from 'node:module';
import type * as Eval from '@axclogo/eval/node';
export const evaluator: typeof Eval = createRequire(import.meta.url)('@axclogo/eval/node');
