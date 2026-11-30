import { describe, it, expect } from 'vitest';
import { parseBaseline, baselineReason, applyBaseline, baselineKey } from './baseline.js';
import type { Claim, ClaimCheckResult } from './types.js';

function claim(kind: Claim['kind'], text: string): Claim {
  return { id: 'x', kind, text, line: 1, column: 1, raw: text, file: 'README.md' };
}

describe('baseline', () => {
  it('parses [ignore] entries with quoted and bare keys/reasons', () => {
    const src = `# comment\n[ignore]\n"path:missing.ts" = "known missing"\nsymbol:Foo = 'legacy'\nplain = unquoted reason\n[other]\nfoo = bar\n`;
    const entries = parseBaseline(src);
    expect(entries).toEqual([
      { key: 'path:missing.ts', reason: 'known missing' },
      { key: 'symbol:Foo', reason: 'legacy' },
      { key: 'plain', reason: 'unquoted reason' },
    ]);
  });

  it('matches by kind:text key, bare text, and globs', () => {
    const entries = parseBaseline('[ignore]\n"path:missing/*" = "glob"\n"npm run *" = "cmd"\n');
    expect(baselineReason(claim('path', 'missing/a.ts'), entries)).toBe('glob');
    expect(baselineReason(claim('command', 'npm run build'), entries)).toBe('cmd');
    expect(baselineReason(claim('path', 'other/b.ts'), entries)).toBeNull();
  });

  it('applyBaseline marks ignored claims unverifiable with reason', () => {
    const entries = parseBaseline('[ignore]\n"path:missing.ts" = "known"\n');
    const results: ClaimCheckResult[] = [
      { claim: claim('path', 'missing.ts'), status: 'stale', detail: 'not found' },
      { claim: claim('path', 'ok.ts'), status: 'verified' },
    ];
    const out = applyBaseline(results, entries);
    expect(out[0].status).toBe('unverifiable');
    expect(out[0].detail).toContain('known');
    expect(out[1].status).toBe('verified');
  });

  it('baselineKey formats kind:text', () => {
    expect(baselineKey(claim('symbol', 'Foo'))).toBe('symbol:Foo');
  });
});
