# ClaimCheck

> A local-first CLI/web tool that parses README/docs claims (commands, file paths, API names, versions, badges) and verifies them against the actual codebase, flagging stale claims before they ship.

Task: ClaimCheck: local-first docs claim checker that verifies README/docs against code and flags stale claims; better than docs linters by checking claims against the actual implementation and later a VS Code plugin #devtools #vscode #web _(idea from Jarvis)_

## Why it is better than what exists
- readme2demo: verifies tutorials by replaying them, but ClaimCheck checks every factual claim (paths, commands, symbols, versions) statically and offline, not just runnable tutorials
- readme-inspector: only checks README presence/quality, not whether the claims inside are true
- docs linters (markdownlint, vale): check style, not correctness against the implementation
- readme2demo's Docker/AI-agent dependency: ClaimCheck runs fully offline with zero API keys and no containers

## Features
- Claim extraction: parse README/docs for verifiable claims — shell commands, file/dir paths, code symbols (functions/classes/exports), version numbers, badge URLs, and links
- Static verification engine: check paths exist, commands reference real scripts/binaries, symbols exist in source (via tree-sitter or regex/AST), versions match package.json/pyproject, links resolve to files in repo
- Severity-ranked report: verified / stale / unverifiable, with file:line citations and a machine-readable JSON output for CI
- Local-first web UI: single-page dashboard showing per-doc claim status, filterable, with diff-style view of stale vs current
- CLI + exit codes for CI (0 = all verified, 1 = stale claims) plus GitHub Action-ready output
- VS Code extension: inline squiggles on stale claims in README/docs, hover with evidence, and a sidebar report panel
- Baseline/ignore file (.claimcheck.toml) to suppress known-unverifiable claims with reasons
- Watch mode + git-diff mode: re-check only changed docs on save or in pre-commit

## Stack
TypeScript/Node (CLI + local web UI via Vite/React or plain HTML, zero paid services, no Docker required); tree-sitter or regex-based symbol extraction; single-binary-ish npm package

## Becoming a plugin
VS Code extension wrapping the same core engine: the core (claim extraction + verification) lives in a separate package (@claimcheck/core) with no UI imports, so the extension imports it directly; the web UI is a thin shell over the same core.

## Steps
- [x] 1. Scaffold npm workspace (packages/core, packages/cli, packages/web, packages/vscode-ext) with TypeScript, vitest, and a sample fixture repo
- [x] 2. Implement claim parser: extract commands, paths, symbols, versions, and links from markdown with source line numbers
- [x] 3. Implement path/command/link verifiers and unit tests against the fixture repo
- [x] 4. Implement symbol verifier (extract exported functions/classes from TS/JS/Python sources) with tests
- [x] 5. Implement version verifier (README version strings vs package.json/pyproject) with tests
- [x] 6. Build CLI: `claimcheck check <path>` printing a table and JSON report, exit code 0/1, plus --baseline and --diff flags
- [x] 7. Add .claimcheck.toml baseline/ignore support with reason comments
- [x] 8. Build local web UI (Vite + React): load report JSON, render per-doc claim table with severity badges and file:line links
- [x] 9. Add watch/diff mode: re-check changed docs on save and in `git diff`
- [x] 10. Write README with quickstart (CLI, web UI, CI) and plugin-integration notes
- [x] 11. Package core as @claimcheck/core with clean exports and no UI dependencies
- [x] 12. Build VS Code extension: activate, run core on active doc, show inline diagnostics and a sidebar report panel
- [x] 13. Add CI workflow (GitHub Actions) running claimcheck on the repo's own README and the fixture
- [x] 14. Final pass: end-to-end run of CLI + web + extension on fixture, verify exit codes, tag v0.1.0
- [ ] 15. Add friendly error handling for nonexistent paths and unknown commands/flags in the CLI (clean message + non-zero exit, no raw stack trace)
- [ ] 16. Add a typecheck script to packages/web so CI covers it
- [ ] 17. Document the web dev server port/behavior in the README quickstart
- [ ] 18. Error out on unknown CLI flags instead of silently ignoring them
