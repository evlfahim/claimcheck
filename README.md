# ClaimCheck

**Local-first docs claim checker** — parses README/docs for factual claims (commands, file paths, code symbols, versions, badge URLs, links) and verifies them against the actual codebase, flagging stale claims before they ship. Fully offline, zero API keys, no Docker.

![ClaimCheck dashboard — desktop](docs/screenshots/desktop.png)

![ClaimCheck dashboard — mobile](docs/screenshots/mobile.png)

## Why ClaimCheck?

| Tool | What it checks | What it misses |
| --- | --- | --- |
| markdownlint / vale | Style and tone | Whether the claims inside are true |
| readme-inspector | README presence/quality | Whether the claims inside are true |
| readme2demo | Runnable tutorials (replayed) | Static claims: paths, symbols, versions, badges |
| **ClaimCheck** | Every factual claim, statically and offline | — |

ClaimCheck runs fully offline with zero API keys and no containers, and reports per-claim results with `file:line:col` citations — plus a machine-readable JSON report for CI.

## Features

- **Claim extraction** — shell commands, file/dir paths, code symbols (functions/classes/exports), version numbers, badge URLs and links, with source line numbers
- **Static verification** — paths exist, commands reference real scripts/binaries, symbols exist in TS/JS/Python sources, versions match package.json/pyproject, links resolve to files in the repo
- **Severity-ranked report** — verified / stale / unverifiable, with `file:line:col` citations and a JSON output for CI
- **Local web UI** — single-page dashboard: per-doc claim status, filterable, diff-style stale vs current view
- **CLI + exit codes** — 0 = all verified, 1 = stale claims, 2 = usage error; GitHub Action-ready
- **VS Code extension** — inline squiggles on stale claims, hover evidence, sidebar report panel
- **Baseline file** — `.claimcheck.toml` suppresses known-unverifiable claims with reasons
- **Watch + git-diff mode** — re-check changed docs on save or in pre-commit

## Install

```bash
git clone <repo-url> && cd claimcheck
npm install
npm run build
```

Or install the CLI from the workspace: `npm link` in `packages/cli`, then `claimcheck check <path>`.

## Run

```bash
# Check a repo (exit 0 = all verified, 1 = stale claims)
node packages/cli/dist/cli.js check fixtures/sample-repo

# Machine-readable report for CI
node packages/cli/dist/cli.js check fixtures/sample-repo --json

# Watch mode / git-diff mode
node packages/cli/dist/cli.js watch fixtures/sample-repo
node packages/cli/dist/cli.js check . --diff
```

### CLI

```
claimcheck check <path> [--json] [--baseline|--no-baseline] [--diff]
claimcheck watch <path> [--baseline|--no-baseline] [--diff]
```

- `check` prints a per-claim table (✓ verified / ✗ stale / ? unverifiable) and exits 0 when nothing is stale, 1 otherwise.
- `--json` prints `{ summary, results }` for CI.
- `--baseline` (default) applies `.claimcheck.toml` in the target repo; `--no-baseline` ignores it.
- `--diff` only checks markdown files changed in `git diff` vs HEAD (plus untracked markdown files).
- The watch command re-runs the check on every markdown save (debounced).

### Web UI

```bash
npm run dev --workspace packages/web
```

The dev server runs on **port 5173** by default (configured in `packages/web/vite.config.ts`). If 5173 is busy, Vite silently moves to the next free port and prints the actual URL — always open the URL Vite prints. Force a port with `-- --port 5200`. The dashboard loads a report JSON (default `packages/web/public/report.json`, or pick any `claimcheck --json` output via the file picker) and renders summary stat cards, status filter pills, a per-file dropdown, and a per-doc table with severity badges and `file:line:col` links. Build with `npm run build --workspace packages/web`.

## Tests

```bash
npm test          # all workspaces (vitest)
npm run typecheck # all workspaces
```

## CI

The repo ships a GitHub Actions workflow (`.github/workflows/ci.yml`) with two jobs: `build-test` (install, build, test, typecheck) and the claimcheck job (runs the CLI on the repo's own docs and on the fixture). Exit code 0 = all claims verified (or baseline-ignored), 1 = stale claims.

## VS Code extension

`packages/vscode-ext` wraps the same `@claimcheck/core` engine: inline squiggles on stale claims in README/docs, hover with evidence, and a sidebar report panel.

## Plugin integration

The core (`@claimcheck/core`) is UI-free — import `parseMarkdown`, `verifyClaims`, `loadBaseline`, `applyBaseline` and feed it file paths. The CLI, web UI and VS Code extension are all thin shells over it, so any new UI surface can consume the same JSON report shape (`{ summary, results }`).

## Layout

- `packages/core` — claim extraction + verification engine (`@claimcheck/core`, no UI deps)
- `packages/cli` — the CLI (`@claimcheck/cli`)
- `packages/web` — local web UI (Vite/React)
- `packages/vscode-ext` — VS Code extension
- `fixtures/sample-repo` — sample fixture repo used by tests

## License

MIT
