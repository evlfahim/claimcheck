# Changelog

All notable changes to this project are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [0.1.0] - 2026-11-30

First public release.

### Added

- Claim extraction from markdown: shell commands, file/dir paths, code symbols (functions/classes/exports), version numbers, badge URLs and links, with source line numbers
- Static verification engine: paths exist, commands reference real scripts/binaries, symbols exist in TS/JS/Python sources, versions match package.json/pyproject, links resolve to files in the repo
- Severity-ranked report (verified / stale / unverifiable) with `file:line:col` citations and machine-readable JSON output
- CLI (`claimcheck check` / `claimcheck watch`) with exit codes 0/1/2, `--json`, `--baseline`/`--no-baseline`, `--diff`, and friendly error handling for nonexistent paths, unknown commands and unknown flags
- Baseline file (`.claimcheck.toml`) to suppress known-unverifiable claims with reasons
- Local web UI (Vite/React): per-doc claim table with severity badges, filterable, file picker for report JSON
- VS Code extension: inline squiggles on stale claims, hover evidence, sidebar report panel
- Watch mode and git-diff mode for re-checking changed docs
- GitHub Actions CI running claimcheck on the repo's own README and the fixture
- `@claimcheck/core` package with clean exports and no UI dependencies
