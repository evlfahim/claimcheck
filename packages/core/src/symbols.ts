import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, extname } from 'node:path';

const SKIP_DIRS = new Set(['node_modules', '.git', 'dist', 'build', 'out', '.next', 'coverage']);
const TS_JS_RE = /\.(ts|tsx|js|jsx|mjs|cjs)$/i;
const PY_RE = /\.py$/i;

function walk(dir: string, out: string[]): void {
  let entries;
  try { entries = readdirSync(dir); } catch { return; }
  for (const e of entries) {
    if (SKIP_DIRS.has(e)) continue;
    const p = join(dir, e);
    let st;
    try { st = statSync(p); } catch { continue; }
    if (st.isDirectory()) walk(p, out);
    else if (TS_JS_RE.test(e) || PY_RE.test(e)) out.push(p);
  }
}

export function extractSymbols(rootDir: string): Map<string, string[]> {
  const files: string[] = [];
  walk(rootDir, files);
  const map = new Map<string, string[]>();
  const add = (name: string, file: string) => {
    if (!name) return;
    if (!map.has(name)) map.set(name, []);
    const arr = map.get(name)!;
    if (!arr.includes(file)) arr.push(file);
  };
  for (const f of files) {
    let src: string;
    try { src = readFileSync(f, 'utf8'); } catch { continue; }
    if (PY_RE.test(f)) {
      for (const m of src.matchAll(/^\s*(?:async\s+)?def\s+([A-Za-z_]\w*)/gm)) add(m[1], f);
      for (const m of src.matchAll(/^\s*class\s+([A-Za-z_]\w*)/gm)) add(m[1], f);
    } else {
      for (const m of src.matchAll(/export\s+(?:default\s+)?(?:async\s+)?(?:function|class|const|let|var|interface|type|enum|abstract\s+class)\s+([A-Za-z_$][\w$]*)/g)) add(m[1], f);
      for (const m of src.matchAll(/export\s*\{([^}]+)\}/g)) {
        for (const part of m[1].split(',')) {
          const name = part.trim().split(/\s+as\s+/).pop()?.trim();
          if (name) add(name, f);
        }
      }
      for (const m of src.matchAll(/export\s+default\s+([A-Za-z_$][\w$]*)/g)) add(m[1], f);
    }
  }
  return map;
}

const cache = new Map<string, Map<string, string[]>>();
export function getSymbols(rootDir: string): Map<string, string[]> {
  if (!cache.has(rootDir)) cache.set(rootDir, extractSymbols(rootDir));
  return cache.get(rootDir)!;
}
export function clearSymbolCache(): void { cache.clear(); }
