import { describe, it, expect } from 'vitest';
import { verifyVersion, readProjectVersions } from './versions.js';
import { verifyClaims } from './verifier.js';
import { parseMarkdown } from './parser.js';
import { join } from 'node:path';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';

const fixture = join(__dirname, '../../../fixtures/sample-repo');

describe('version verifier', () => {
  it('reads package.json version', () => {
    const v = readProjectVersions(fixture);
    expect(v.packageJson).toBe('1.2.3');
  });
  it('verifies matching version claim', () => {
    const r = verifyVersion('1.2.3', fixture);
    expect(r.status).toBe('verified');
  });
  it('verifies v-prefixed version', () => {
    expect(verifyVersion('v1.2.3', fixture).status).toBe('verified');
  });
  it('flags stale version', () => {
    const r = verifyVersion('9.9.9', fixture);
    expect(r.status).toBe('stale');
  });
  it('unverifiable when no version file', () => {
    const dir = mkdtempSync(join(tmpdir(), 'cc-ver-'));
    try {
      expect(verifyVersion('1.0.0', dir).status).toBe('unverifiable');
    } finally { rmSync(dir, { recursive: true, force: true }); }
  });
  it('reads pyproject.toml version', () => {
    const dir = mkdtempSync(join(tmpdir(), 'cc-ver-'));
    try {
      writeFileSync(join(dir, 'pyproject.toml'), '[project]\nname = "x"\nversion = "0.4.1"\n');
      expect(readProjectVersions(dir).pyproject).toBe('0.4.1');
      expect(verifyVersion('0.4.1', dir).status).toBe('verified');
    } finally { rmSync(dir, { recursive: true, force: true }); }
  });
  it('end-to-end via verifyClaims on fixture README', () => {
    const md = require('node:fs').readFileSync(join(fixture, 'README.md'), 'utf8');
    const claims = parseMarkdown(md, 'README.md');
    const results = verifyClaims(claims, fixture);
    const v = results.find(r => r.claim.kind === 'version');
    expect(v).toBeDefined();
    expect(v!.status).toBe('verified');
  });
});
