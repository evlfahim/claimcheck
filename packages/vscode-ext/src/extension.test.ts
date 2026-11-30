import { describe, it, expect, beforeEach } from 'vitest';
import { activate, deactivate, summarize, statusSeverity } from './extension';

describe('vscode-ext', () => {
  it('activates and deactivates', () => {
    const ctx: any = { subscriptions: [] };
    expect(() => activate(ctx)).not.toThrow();
    expect(ctx.subscriptions.length).toBeGreaterThan(0);
    expect(() => deactivate()).not.toThrow();
  });

  it('summarizes results', () => {
    const s = summarize([
      { claim: { id: '1', kind: 'path', text: 'x', line: 1, column: 1, raw: 'x' }, status: 'verified' },
      { claim: { id: '2', kind: 'path', text: 'y', line: 1, column: 1, raw: 'y' }, status: 'stale' },
      { claim: { id: '3', kind: 'path', text: 'z', line: 1, column: 1, raw: 'z' }, status: 'unverifiable' },
    ] as any, 1);
    expect(s).toEqual({ files: 1, claims: 3, verified: 1, stale: 1, unverifiable: 1 });
  });

  it('maps status to severity', () => {
    expect(statusSeverity('stale')).toBe('error');
    expect(statusSeverity('unverifiable')).toBe('information');
    expect(statusSeverity('verified')).toBe('none');
  });
});
