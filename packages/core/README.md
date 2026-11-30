# @claimcheck/core

UI-free claim extraction and verification engine for ClaimCheck.

## Exports

- `parseMarkdown(markdown, filePath?)` — extract claims (commands, paths, symbols, versions, links, badges) with file:line:col
- `verifyClaims(claims, rootDir)` / `verifyClaim(claim, rootDir)` — verify claims against the repo
- `extractSymbols(filePath)` / `getSymbols(rootDir)` / `clearSymbolCache()` — symbol extraction (TS/JS/Python)
- `readProjectVersions(rootDir)` / `verifyVersion(...)` — version checks vs package.json/pyproject
- `parseBaseline(text)` / `loadBaseline(rootDir)` / `applyBaseline(claims, baseline)` — .claimcheck.toml support
- Types: `Claim`, `ClaimKind`, `ClaimStatus`, `ClaimResult`, `Baseline`

## Usage

```ts
import { parseMarkdown, verifyClaims, loadBaseline, applyBaseline } from '@claimcheck/core';
```

No UI dependencies; Node >= 18.
