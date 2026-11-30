import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import type { Claim, ClaimCheckResult } from './types.js';

export interface BaselineEntry {
  key: string;
  reason: string;
}

/** Minimal TOML-ish parser for [ignore] sections: key = "reason" */
export function parseBaseline(src: string): BaselineEntry[] {
  const entries: BaselineEntry[] = [];
  let inIgnore = true;
  for (const rawLine of src.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const section = line.match(/^\[(.+)\]$/);
    if (section) { inIgnore = section[1].trim() === 'ignore'; continue; }
    if (!inIgnore) continue;
    const m = line.match(/^(?:"([^"]+)"|'([^']+)'|([\w.:/-]+))\s*=\s*(?:"((?:[^"\\]|\\.)*)"|'([^']*)'|([^#]+))$/);
    if (m) {
      const key = m[1] ?? m[2] ?? m[3];
      const reason = (m[4] ?? m[5] ?? m[6] ?? '').trim();
      if (key) entries.push({ key, reason });
    }
  }
  return entries;
}

export function loadBaseline(rootDir: string): BaselineEntry[] {
  const p = join(rootDir, '.claimcheck.toml');
  if (!existsSync(p)) return [];
  try { return parseBaseline(readFileSync(p, 'utf8')); } catch { return []; }
}

export function baselineKey(claim: Claim): string {
  return `${claim.kind}:${claim.text}`;
}

/** Returns the reason if the claim is ignored, else null. */
export function baselineReason(claim: Claim, entries: BaselineEntry[]): string | null {
  for (const e of entries) {
    if (e.key === claim.text || e.key === baselineKey(claim)) return e.reason;
  }
  return null;
}

export function applyBaseline(results: ClaimCheckResult[], entries: BaselineEntry[]): ClaimCheckResult[] {
  return results.map(r => {
    const reason = baselineReason(r.claim, entries);
    if (reason !== null) return { ...r, status: 'unverifiable' as const, detail: `ignored: ${reason}` };
    return r;
  });
}
