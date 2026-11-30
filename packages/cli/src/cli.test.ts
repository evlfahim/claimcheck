import { describe, it, expect } from 'vitest';
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const cli = join(here, '..', 'dist', 'cli.js');
const fixture = join(here, '..', '..', '..', 'fixtures', 'sample-repo');

function run(args: string[]) {
  return spawnSync('node', [cli, ...args], { encoding: 'utf8' });
}

describe('claimcheck CLI', () => {
  it('checks fixture and exits 0', () => {
    const r = run(['check', fixture]);
    expect(r.status).toBe(0);
    expect(r.stdout).toContain('verified');
  });
  it('--json prints parseable JSON with summary', () => {
    const r = run(['check', fixture, '--json']);
    expect(r.status).toBe(0);
    const j = JSON.parse(r.stdout);
    expect(j.summary.claims).toBeGreaterThan(0);
    expect(j.results[0]).toHaveProperty('file');
  });
  it('exits 1 when stale claims exist', () => {
    const { mkdtempSync, writeFileSync, mkdirSync } = require('node:fs');
    const os = require('node:os');
    const tmp = mkdtempSync(join(os.tmpdir(), 'claimcheck-'));
    writeFileSync(join(tmp, 'README.md'), 'See `missing/file.ts` and version 9.9.9.\n');
    const r = run(['check', tmp]);
    expect(r.status).toBe(1);
  });
  it('applies .claimcheck.toml baseline', () => {
    const { mkdtempSync, writeFileSync } = require('node:fs');
    const os = require('node:os');
    const tmp = mkdtempSync(join(os.tmpdir(), 'claimcheck-'));
    writeFileSync(join(tmp, 'README.md'), 'See `missing/file.ts`.\n');
    writeFileSync(join(tmp, '.claimcheck.toml'), '[ignore]\n"path:missing/file.ts" = "known missing"\n');
    const r = run(['check', tmp]);
    expect(r.status).toBe(0);
    expect(r.stdout).toContain('ignored: known missing');
  });
});

describe('claimcheck watch', () => {
  it('prints initial report and exits on SIGINT', async () => {
    const { mkdtempSync, writeFileSync } = require('node:fs');
    const os = require('node:os');
    const tmp = mkdtempSync(join(os.tmpdir(), 'claimcheck-watch-'));
    writeFileSync(join(tmp, 'README.md'), 'See `src/a.ts`.\n');
    const { spawn } = require('node:child_process');
    const child = spawn('node', [cli, 'watch', tmp], { encoding: 'utf8' });
    let out = '';
    child.stdout.on('data', (d: string) => { out += d; });
    await new Promise(r => setTimeout(r, 1500));
    child.kill('SIGINT');
    await new Promise(r => child.on('exit', r));
    expect(out).toContain('Watching');
    expect(out).toContain('claim(s)');
  }, 10000);
});

describe('claimcheck CLI error handling', () => {
  it('exits 2 with clean message for nonexistent path', () => {
    const r = run(['check', '/nonexistent-path-xyz']);
    expect(r.status).toBe(2);
    expect(r.stderr).toContain('path not found');
    expect(r.stderr).not.toContain('at ');
  });
  it('exits 2 for unknown command', () => {
    const r = run(['bogus-command-xyz']);
    expect(r.status).toBe(2);
    expect(r.stderr).toContain('unknown command or path');
  });
  it('exits 2 for unknown flag', () => {
    const r = run(['check', '.', '--bogus-flag']);
    expect(r.status).toBe(2);
    expect(r.stderr).toContain('unknown flag');
  });
  it('exits 2 for too many arguments', () => {
    const r = run(['check', '.', 'extra']);
    expect(r.status).toBe(2);
    expect(r.stderr).toContain('too many arguments');
  });
});

describe('claimcheck unknown flags', () => {
  it('exits 2 for unknown flag in watch mode', () => {
    const r = run(['watch', '.', '--bogus-flag']);
    expect(r.status).toBe(2);
    expect(r.stderr).toContain('unknown flag');
  });
  it('exits 2 for unknown flag before the command', () => {
    const r = run(['--bogus-flag', 'check', '.']);
    expect(r.status).toBe(2);
    expect(r.stderr).toContain('unknown flag');
  });
});
