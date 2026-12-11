# Shared issues

`@axclogo/uikit/shared` contains the language-neutral issue shape used by package parsers and validators. It has no React, DOM or Semi dependency.

```ts
import { UIKitError, type Issue } from '@axclogo/uikit/shared';

const issues: Issue[] = [{ code: 'required', path: ['name'] }];
throw new UIKitError('$.name: required', issues);
```

Package-specific error classes extend `UIKitError` and narrow `issues` to their own code unions. User-facing messages stay in the owning package.

Entries whose parsers throw a `UIKitError` subclass also re-export `UIKitError`, `Issue` and `IssuePath`, so a host can type issues from the entry it already imports. They are the same class and types as this module's: the shared code is one external chunk, and `instanceof UIKitError` holds across entries.
