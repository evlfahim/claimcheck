import { describe, it, expect } from 'vitest';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { extractSymbols } from './symbols.js';
import { parseMarkdown } from './parser.js';
import { verifyClaims } from './verifier.js';

const here = dirname(fileURLToPath(import.meta.url));
const fixtureRoot = join(here, '../../../fixtures/sample-repo');

describe('extractSymbols', () => {
  it('extracts TS exports and Python defs/classes', () => {
    const map = extractSymbols(fixtureRoot);
    expect(map.has('greet')).toBe(true);
    expect(map.has('helper_function')).toBe(true);
    expect(map.has('HelperClass')).toBe(true);
  });
});

describe('symbol verifier', () => {
  it('verifies existing symbols', () => {
    const claims = parseMarkdown('Use `greet` and `helper_function`.', 'README.md');
    const results = verifyClaims(claims, fixtureRoot);
    const syms = results.filter(r => r.claim.kind === 'symbol');
    expect(syms.length).toBeGreaterThan(0);
    expect(syms.every(r => r.status === 'verified')).toBe(true);
  });

  it('flags missing symbols as stale', () => {
    const claims = parseMarkdown('Use `nonexistent_symbol_xyz`.', 'README.md');
    const results = verifyClaims(claims, fixtureRoot);
    const s = results.find(r => r.claim.kind === 'symbol');
    expect(s?.status).toBe('stale');
  });
});
