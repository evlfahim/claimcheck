import { existsSync, readFileSync } from 'node:fs';
import { join, dirname, resolve, isAbsolute } from 'node:path';
import { spawnSync } from 'node:child_process';
import type { Claim, ClaimCheckResult } from './types.js';
import { getSymbols } from './symbols.js';
import { verifyVersion } from './versions.js';

export interface VerifyOptions {
  rootDir: string;
}

function loadPackageJson(rootDir: string): { scripts?: Record<string, string>; version?: string } | null {
  try {
    const raw = readFileSync(join(rootDir, 'package.json'), 'utf8');
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

function binaryExists(bin: string): boolean {
  const r = spawnSync('which', [bin], { stdio: 'ignore' });
  return r.status === 0;
}

function verifyPath(claim: Claim, rootDir: string): ClaimCheckResult {
  const docDir = claim.file ? dirname(resolve(rootDir, claim.file)) : rootDir;
  const target = isAbsolute(claim.text) ? claim.text : resolve(docDir, claim.text);
  if (existsSync(target)) {
    return { claim, status: 'verified', detail: 'exists' };
  }
  // try repo-root-relative as fallback
  const rootTarget = resolve(rootDir, claim.text);
  if (existsSync(rootTarget)) {
    return { claim, status: 'verified', detail: 'exists (repo-root relative)' };
  }
  return { claim, status: 'stale', detail: `not found: ${claim.text}` };
}

function verifyCommand(claim: Claim, rootDir: string): ClaimCheckResult {
  const text = claim.text.trim();
  const pkg = loadPackageJson(rootDir);
  const npmRun = text.match(/^npm\s+run\s+([\w:.-]+)/);
  if (npmRun) {
    const script = npmRun[1];
    if (pkg?.scripts?.[script]) return { claim, status: 'verified', detail: `script "${script}" exists` };
    return { claim, status: 'stale', detail: `missing script "${script}" in package.json` };
  }
  if (/^npm\s+test\b/.test(text)) {
    if (pkg?.scripts?.test) return { claim, status: 'verified', detail: 'test script exists' };
    return { claim, status: 'stale', detail: 'missing test script in package.json' };
  }
  if (/^npm\s+(install|ci|i|start|run)\b/.test(text)) {
    return { claim, status: 'unverifiable', detail: 'npm builtin' };
  }
  const bin = text.split(/\s+/)[0];
  if (binaryExists(bin)) return { claim, status: 'verified', detail: `binary "${bin}" found` };
  return { claim, status: 'unverifiable', detail: `binary "${bin}" not found in PATH` };
}

function verifyLink(claim: Claim, rootDir: string): ClaimCheckResult {
  const target = claim.text;
  if (/^https?:\/\//i.test(target) || target.startsWith('mailto:')) {
    return { claim, status: 'unverifiable', detail: 'external link (offline)' };
  }
  const clean = target.split('#')[0].split('?')[0];
  if (!clean) return { claim, status: 'verified', detail: 'anchor-only link' };
  const docDir = claim.file ? dirname(resolve(rootDir, claim.file)) : rootDir;
  const resolved = isAbsolute(clean) ? clean : resolve(docDir, clean);
  if (existsSync(resolved)) return { claim, status: 'verified', detail: 'exists' };
  const rootTarget = resolve(rootDir, clean);
  if (existsSync(rootTarget)) return { claim, status: 'verified', detail: 'exists (repo-root relative)' };
  return { claim, status: 'stale', detail: `not found: ${target}` };
}

function verifySymbol(claim: Claim, rootDir: string): ClaimCheckResult {
  const symbols = getSymbols(rootDir);
  const files = symbols.get(claim.text);
  if (files && files.length) {
    return { claim, status: 'verified', detail: `found in ${files[0]}` };
  }
  return { claim, status: 'stale', detail: `symbol "${claim.text}" not found in source` };
}

export function verifyClaim(claim: Claim, rootDir: string): ClaimCheckResult {
  switch (claim.kind) {
    case 'path': return verifyPath(claim, rootDir);
    case 'command': return verifyCommand(claim, rootDir);
    case 'link': return verifyLink(claim, rootDir);
    case 'symbol': return verifySymbol(claim, rootDir);
    case 'version': {
      const r = verifyVersion(claim.text, rootDir);
      return { claim, status: r.status, detail: r.detail };
    }
    case 'badge':
      return { claim, status: 'unverifiable', detail: 'external badge (offline)' };
    default:
      return { claim, status: 'unverifiable', detail: 'not yet implemented' };
  }
}

export function verifyClaims(claims: Claim[], rootDir: string): ClaimCheckResult[] {
  return claims.map(c => verifyClaim(c, rootDir));
}
