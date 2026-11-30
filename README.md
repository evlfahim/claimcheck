# ClaimCheck

Local-first docs claim checker. ClaimCheck parses README/docs for factual claims — shell commands, file/dir paths, code symbols, version numbers, badge URLs and links — and verifies them against the actual codebase, flagging stale claims before they ship. Fully offline, zero API keys, no Docker.

Better than docs linters: markdownlint/vale check style, not correctness. ClaimCheck checks whether the claims inside your docs are true of the implementation.

## Quickstart

```bash
npm install
npm run build

# Check a repo (exit 0 = all verified, 1 = stale claims)
node packages/cli/dist/cli.js check fixtures/sample-repo

# Machine-readable report for CI
node packages/cli/dist/cli.js check fixtures/sample-repo --json
```

Or install the CLI from the workspace: `npm link` in `packages/cli`, then `claimcheck check <path>`.

## CLI

```
claimcheck check <path> [--json] [--baseline|--no-baseline] [--diff]
claimcheck watch <path> [--baseline|--no-baseline] [--diff]
```

- `claimcheck check` prints a per-claim table (✓ verified / ✗ stale / ? unverifiable) with `file:line:col` citations, and exits 0 when nothing is stale, 1 otherwise.
- `--json` prints a machine-readable report (summary + per-claim results) for CI.
- `--baseline` (default) applies `.claimcheck.toml` in the target repo to suppress known-unverifiable claims with reasons. `--no-baseline` ignores it.
- `--diff` only checks markdown files changed in `git diff` vs HEAD (plus untracked markdown files); falls back to all docs outside a git repo.
- `claimcheck watch` re-runs the check on every markdown save (debounced) and prints a fresh report. Ctrl-C exits cleanly.

### Baseline file (`.claimcheck.toml`)

```toml
[ignore]
"command:npm run deploy" = "not runnable in CI"
"path:docs/legacy.md" = "kept for historical reference"
```

Keys are `kind:text` (or bare text), support `*`/`?` globs, and carry a reason comment. Ignored claims are reported as unverifiable with the reason, and do not fail CI.

## Web UI

```bash
npm run dev --workspace packages/web
```

The dev server runs on **port 5173** by default (Vite default, configured in `packages/web/vite.config.ts`). If 5173 is already in use, Vite does **not** fail — it silently moves to the next free port (5174, 5175, ...) and prints the actual URL in the terminal; always open the URL Vite prints. To force a specific port, run `npm run dev --workspace packages/web -- --port 5200` (or `--port <n>`). Note that `packages/web/public/report.json` is served by the dev server, so a stale report from a different process on another port will not be picked up — use the file picker or regenerate `packages/web/public/report.json` with `claimcheck check <path> --json > packages/web/public/report.json`.

The Vite/React dashboard loads a report JSON (default `packages/web/public/report.json`, or pick any `claimcheck --json` output via the file picker) and renders summary stat cards, status filter pills, a per-file dropdown, and a per-doc table with severity badges and `file:line:col` links. Build with `npm run build --workspace packages/web`.

## CI

The repo ships a GitHub Actions workflow (`.github/workflows/ci.yml`) with two jobs: `build-test` (install, build, test, typecheck) and the claimcheck job (runs `node packages/cli/dist/cli.js check . --json` on the repo's own docs and `node packages/cli/dist/cli.js check fixtures/sample-repo --json` on the fixture).

```yaml
- run: node packages/cli/dist/cli.js check . --json
```

Exit code 0 = all claims verified (or baseline-ignored), 1 = stale claims. The JSON report is suitable for posting as a PR comment or gating a merge.

## VS Code extension

`packages/vscode-ext` wraps the same `@claimcheck/core` engine: inline squiggles on stale claims in README/docs, hover with evidence, and a sidebar report panel. It has no UI imports in core, so the extension and web UI share one engine.

## Layout

- `packages/core` — claim extraction + verification engine (`@claimcheck/core`, no UI deps)
- `packages/cli` — the CLI (`@claimcheck/cli`)
- `packages/web` — local web UI (Vite/React)
- `packages/vscode-ext` — VS Code extension
- `fixtures/sample-repo` — sample fixture repo used by tests

## Develop

```
npm install
npm run build
npm test
```

## Plugin integration notes

- The core package (`@claimcheck/core`) is UI-free: import `parseMarkdown`, `verifyClaims`, `loadBaseline`, `applyBaseline` and feed it file paths. The CLI, web UI and VS Code extension are all thin shells over it.
- To add a new verifier, extend the claim kinds in `packages/core/src/types.ts`, add extraction in `packages/core/src/parser.ts`, and a check in `packages/core/src/verifier.ts`.
- To add a new UI surface, consume the JSON report shape (`{ summary, results }`) rather than re-implementing verification.
