#!/usr/bin/env node
import { readFileSync, readdirSync, statSync, existsSync, watch as fsWatch } from 'node:fs';
import { join, resolve, relative, dirname } from 'node:path';
import { spawnSync } from 'node:child_process';
import {
  parseMarkdown, verifyClaims, loadBaseline, applyBaseline,
  type ClaimCheckResult,
} from '@claimcheck/core';

interface CliArgs {
  command: string;
  path: string;
  json: boolean;
  baseline: boolean;
  diff: boolean;
}

class CliError extends Error {}

function parseArgs(argv: string[]): CliArgs {
  const args: CliArgs = { command: 'check', path: '.', json: false, baseline: true, diff: false };
  const positional: string[] = [];
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--json') args.json = true;
    else if (a === '--baseline') args.baseline = true;
    else if (a === '--no-baseline') args.baseline = false;
    else if (a === '--diff') args.diff = true;
    else if (a === '--help' || a === '-h') { console.log(usage()); process.exit(0); }
    else if (a.startsWith('--') || a.startsWith('-')) throw new CliError(`unknown flag: ${a}`);
    else positional.push(a);
  }
  if (positional[0] === 'watch') {
    if (positional.length > 2) throw new CliError(`too many arguments: ${positional.slice(2).join(' ')}`);
    args.command = 'watch'; args.path = positional[1] ?? '.';
  } else if (positional[0] === 'check') {
    if (positional.length > 2) throw new CliError(`too many arguments: ${positional.slice(2).join(' ')}`);
    args.command = 'check'; args.path = positional[1] ?? '.';
  } else if (positional.length) {
    if (positional.length > 1) throw new CliError(`too many arguments: ${positional.slice(1).join(' ')}`);
    const p = positional[0];
    if (!existsSync(resolve(p))) throw new CliError(`unknown command or path: ${p}`);
    args.command = 'check'; args.path = p;
  }
  return args;
}

function usage(): string {
  return `claimcheck — local-first docs claim checker

Usage:
  claimcheck check <path> [--json] [--baseline|--no-baseline] [--diff]
  claimcheck watch <path> [--baseline|--no-baseline] [--diff]

Options:
  --json      Print machine-readable JSON report
  --baseline  Apply .claimcheck.toml baseline (default)
  --no-baseline  Ignore .claimcheck.toml
  --diff      Only check docs changed in git diff (vs HEAD)
`;
}

function findMarkdown(path: string): string[] {
  const abs = resolve(path);
  if (!existsSync(abs)) throw new Error(`path not found: ${path}`);
  const st = statSync(abs);
  if (st.isFile()) return abs.endsWith('.md') ? [abs] : [];
  const out: string[] = [];
  const walk = (dir: string) => {
    for (const e of readdirSync(dir)) {
      if (e === 'node_modules' || e === '.git' || e === 'dist' || e === 'build' || e === 'out') continue;
      const p = join(dir, e);
      const s = statSync(p);
      if (s.isDirectory()) walk(p);
      else if (e.endsWith('.md')) out.push(p);
    }
  };
  walk(abs);
  return out.sort();
}

function changedDocs(rootDir: string): string[] | null {
  const top = spawnSync('git', ['-C', rootDir, 'rev-parse', '--show-toplevel'], { encoding: 'utf8' });
  if (top.status !== 0) return null;
  const toplevel = top.stdout.trim();
  const names = new Set<string>();
  const r = spawnSync('git', ['-C', toplevel, 'diff', '--name-only', 'HEAD'], { encoding: 'utf8' });
  if (r.status === 0 && r.stdout) {
    for (const line of r.stdout.split('\n')) {
      const t = line.trim();
      if (t.endsWith('.md')) names.add(t);
    }
  }
  const u = spawnSync('git', ['-C', toplevel, 'ls-files', '--others', '--exclude-standard'], { encoding: 'utf8' });
  if (u.status === 0 && u.stdout) {
    for (const line of u.stdout.split('\n')) {
      const t = line.trim();
      if (t.endsWith('.md')) names.add(t);
    }
  }
  const rootAbs = resolve(rootDir);
  return [...names].sort().map(n => resolve(toplevel, n)).filter(p => p === rootAbs || p.startsWith(rootAbs + '/'));
}

function runCheck(rootDir: string, args: CliArgs): { summary: any; results: ClaimCheckResult[] } {
  let files = findMarkdown(rootDir);
  if (args.diff) {
    const changed = changedDocs(rootDir);
    if (changed !== null) {
      const set = new Set(changed.map(p => resolve(p)));
      files = files.filter(f => set.has(resolve(f)));
    }
  }

  const baseline = args.baseline ? loadBaseline(rootDir) : [];
  const allResults: ClaimCheckResult[] = [];
  for (const f of files) {
    const md = readFileSync(f, 'utf8');
    const rel = relative(rootDir, f);
    const claims = parseMarkdown(md, rel);
    const results = verifyClaims(claims, rootDir);
    allResults.push(...applyBaseline(results, baseline));
  }

  const summary = {
    files: files.length,
    claims: allResults.length,
    verified: allResults.filter(r => r.status === 'verified').length,
    stale: allResults.filter(r => r.status === 'stale').length,
    unverifiable: allResults.filter(r => r.status === 'unverifiable').length,
  };

  if (args.json) {
    console.log(JSON.stringify({ summary, results: allResults.map(r => ({
      file: r.claim.file, line: r.claim.line, column: r.claim.column,
      kind: r.claim.kind, text: r.claim.text, status: r.status, detail: r.detail,
    })) }, null, 2));
  } else {
    for (const r of allResults) {
      const icon = r.status === 'verified' ? '✓' : r.status === 'stale' ? '✗' : '?';
      console.log(`${icon} [${r.claim.kind}] ${r.claim.file}:${r.claim.line}:${r.claim.column}  ${r.claim.text}  — ${r.status}${r.detail ? ` (${r.detail})` : ''}`);
    }
    console.log('');
    console.log(`${summary.files} file(s), ${summary.claims} claim(s): ${summary.verified} verified, ${summary.stale} stale, ${summary.unverifiable} unverifiable`);
  }
  return { summary, results: allResults };
}

function watch(rootDir: string, args: CliArgs) {
  console.log(`Watching ${rootDir} for .md changes (Ctrl-C to stop)...`);
  let timer: NodeJS.Timeout | null = null;
  let pending = false;
  const run = () => {
    try {
      console.log(`\n--- ${new Date().toLocaleTimeString()} ---`);
      runCheck(rootDir, args);
    } catch (e: any) {
      console.error(`error: ${e.message}`);
    }
  };
  run();
  const watcher = fsWatch(rootDir, { recursive: true }, (_event, filename) => {
    if (!filename || !filename.endsWith('.md')) return;
    if (filename.includes('node_modules') || filename.includes('.git')) return;
    if (timer) clearTimeout(timer);
    timer = setTimeout(run, 150);
  });
  process.on('SIGINT', () => { watcher.close(); process.exit(0); });
}

function main() {
  try {
    const args = parseArgs(process.argv.slice(2));
    const rootDir = resolve(args.path);
    if (!existsSync(rootDir)) throw new CliError(`path not found: ${args.path}`);
    if (args.command === 'watch') { watch(rootDir, args); return; }
    const { summary } = runCheck(rootDir, args);
    process.exit(summary.stale > 0 ? 1 : 0);
  } catch (e: any) {
    if (e instanceof CliError) {
      console.error(`error: ${e.message}`);
      console.error('Run `claimcheck --help` for usage.');
      process.exit(2);
    }
    console.error(`error: ${e?.message ?? e}`);
    process.exit(2);
  }
}

main();
