import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';

export interface ProjectVersions {
  packageJson?: string;
  pyproject?: string;
}

export function readProjectVersions(rootDir: string): ProjectVersions {
  const out: ProjectVersions = {};
  try {
    const pkg = JSON.parse(readFileSync(join(rootDir, 'package.json'), 'utf8'));
    if (typeof pkg.version === 'string') out.packageJson = pkg.version;
  } catch { /* ignore */ }
  const py = join(rootDir, 'pyproject.toml');
  if (existsSync(py)) {
    try {
      const src = readFileSync(py, 'utf8');
      const m = src.match(/^\s*version\s*=\s*["']([^"']+)["']/m);
      if (m) out.pyproject = m[1];
    } catch { /* ignore */ }
  }
  return out;
}

function normalize(v: string): string {
  return v.trim().replace(/^v/i, '');
}

export function verifyVersion(claimText: string, rootDir: string): { status: 'verified' | 'stale' | 'unverifiable'; detail: string } {
  const versions = readProjectVersions(rootDir);
  const claim = normalize(claimText);
  const candidates = [versions.packageJson, versions.pyproject].filter((v): v is string => !!v);
  if (!candidates.length) return { status: 'unverifiable', detail: 'no package.json/pyproject.toml version found' };
  if (candidates.some(v => normalize(v) === claim)) return { status: 'verified', detail: `matches ${versions.packageJson && normalize(versions.packageJson) === claim ? 'package.json' : 'pyproject.toml'}` };
  return { status: 'stale', detail: `claim "${claim}" does not match ${candidates.join(' / ')}` };
}
