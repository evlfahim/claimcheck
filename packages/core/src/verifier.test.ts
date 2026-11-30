import { describe, it, expect } from 'vitest';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { parseMarkdown } from './parser.js';
import { verifyClaims } from './verifier.js';

const here = dirname(fileURLToPath(import.meta.url));
const fixtureRoot = join(here, '../../../fixtures/sample-repo');

function verifyFixture(md: string, file = 'README.md') {
  const claims = parseMarkdown(md, file);
  return verifyClaims(claims, fixtureRoot);
}

describe('path verifier', () => {
  it('verifies existing paths', () => {
    const results = verifyFixture('See `src/index.ts` and `docs/guide.md`.');
    const paths = results.filter(r => r.claim.kind === 'path');
    expect(paths.length).toBeGreaterThan(0);
    expect(paths.every(r => r.status === 'verified')).toBe(true);
  });

  it('flags missing paths as stale', () => {
    const results = verifyFixture('See `src/missing.ts`.');
    const p = results.find(r => r.claim.kind === 'path');
    expect(p?.status).toBe('stale');
  });
});

describe('command verifier', () => {
  it('verifies npm run scripts present in package.json', () => {
    const results = verifyFixture('Run `npm run build`.');
    const c = results.find(r => r.claim.kind === 'command');
    expect(c?.status).toBe('verified');
  });

  it('flags missing npm scripts as stale', () => {
    const results = verifyFixture('Run `npm run nonexistent`.');
    const c = results.find(r => r.claim.kind === 'command');
    expect(c?.status).toBe('stale');
  });

  it('marks npm builtins unverifiable', () => {
    const results = verifyFixture('Run `npm install`.');
    const c = results.find(r => r.claim.kind === 'command');
    expect(c?.status).toBe('unverifiable');
  });
});

describe('link verifier', () => {
  it('verifies relative links to existing files', () => {
    const results = verifyFixture('See [the guide](docs/guide.md).');
    const l = results.find(r => r.claim.kind === 'link');
    expect(l?.status).toBe('verified');
  });

  it('flags missing relative links as stale', () => {
    const results = verifyFixture('See [missing](docs/nope.md).');
    const l = results.find(r => r.claim.kind === 'link');
    expect(l?.status).toBe('stale');
  });

  it('marks external links unverifiable', () => {
    const results = verifyFixture('See [site](https://example.com/docs).');
    const l = results.find(r => r.claim.kind === 'link');
    expect(l?.status).toBe('unverifiable');
  });
});
