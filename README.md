# ClaimCheck

Local-first docs claim checker. See SENTRY-PLAN.md for the roadmap.

## Layout
- packages/core — claim extraction + verification engine
- packages/cli — `claimcheck` CLI
- packages/web — local web UI (Vite/React)
- packages/vscode-ext — VS Code extension
- fixtures/sample-repo — sample fixture repo

## Develop
```
npm install
npm run build
npm test
```
