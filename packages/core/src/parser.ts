import type { Claim } from './types.js';

const COMMAND_START = /^(npm|npx|yarn|pnpm|bun|node|deno|python3?|pip3?|cargo|go|make|tsc|git|docker|kubectl|pytest|vitest|jest|mocha|tsx|ts-node|brew|apt|curl|wget|ls|cat|echo|cd|export|source|bash|sh)\b/;
const VERSION_RE = /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?(?:\+[0-9A-Za-z.-]+)?$/;
const PATH_RE = /^(?:\.{0,2}\/|[\w.-]+(?:\/[\w.\-*]+)+)(?:\.[\w.-]+)?$/;
const SYMBOL_RE = /^[A-Za-z_$][\w$]*$/;
const KNOWN_EXTS = /\.(ts|tsx|js|jsx|mjs|cjs|py|md|json|toml|yaml|yml|txt|sh|rs|go|java|c|cpp|h|hpp|rb|php|cs|swift|kt|html|css|scss|vue|svelte|sql|xml|ini|cfg|conf)$/i;

let counter = 0;
function makeId(kind: string, line: number, col: number, text: string): string {
  return `${kind}:${line}:${col}:${text}:${counter++}`;
}

function classifyCode(code: string): Claim['kind'] | null {
  const c = code.trim();
  if (!c) return null;
  if (VERSION_RE.test(c)) return 'version';
  if (COMMAND_START.test(c)) return 'command';
  if (PATH_RE.test(c) && (c.includes('/') || KNOWN_EXTS.test(c))) return 'path';
  if (KNOWN_EXTS.test(c) && !c.includes(' ')) return 'path';
  if (SYMBOL_RE.test(c) && c.length > 2) return 'symbol';
  return null;
}

export function parseMarkdown(markdown: string, filePath = '<inline>'): Claim[] {
  const claims: Claim[] = [];
  const lines = markdown.split(/\r?\n/);
  let inFence = false;
  let fenceLang = '';
  lines.forEach((line, idx) => {
    const lineNo = idx + 1;
    const fenceMatch = line.match(/^\s*(```|~~~)(\w*)/);
    if (fenceMatch) {
      if (!inFence) { inFence = true; fenceLang = fenceMatch[2]; }
      else { inFence = false; fenceLang = ''; }
      return;
    }
    if (inFence) {
      // treat each non-empty line in a shell fence as a command
      if (/^(sh|bash|shell|zsh|console|terminal)$/i.test(fenceLang) || fenceLang === '') {
        const t = line.trim();
        if (t && !t.startsWith('#')) {
          const kind = classifyCode(t);
          if (kind === 'command' || COMMAND_START.test(t)) {
            claims.push({ id: makeId('command', lineNo, 1, t), kind: 'command', text: t, line: lineNo, column: 1, raw: t, file: filePath });
          }
        }
      }
      return;
    }
    // inline code spans
    const codeRe = /`([^`\n]+)`/g;
    let m: RegExpExecArray | null;
    while ((m = codeRe.exec(line)) !== null) {
      const text = m[1].trim();
      const kind = classifyCode(text);
      if (kind) {
        claims.push({ id: makeId(kind, lineNo, m.index + 1, text), kind, text, line: lineNo, column: m.index + 1, raw: m[0], file: filePath });
      }
    }
    // links and images
    const linkRe = /(!?)\[([^\]]*)\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g;
    while ((m = linkRe.exec(line)) !== null) {
      const isImage = m[1] === '!';
      const target = m[3];
      const col = m.index + 1;
      if (isImage && /shields\.io|badge|\.svg|\.png|\.jpg|\.gif/i.test(target)) {
        claims.push({ id: makeId('badge', lineNo, col, target), kind: 'badge', text: target, line: lineNo, column: col, raw: m[0], file: filePath });
      } else {
        claims.push({ id: makeId('link', lineNo, col, target), kind: 'link', text: target, line: lineNo, column: col, raw: m[0], file: filePath });
      }
    }
    // bare version strings in prose (outside code/links)
    const prose = line.replace(/`[^`]+`/g, '').replace(/\[[^\]]*\]\([^)]*\)/g, '');
    const vRe = /\b(\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?)\b/g;
    while ((m = vRe.exec(prose)) !== null) {
      const col = line.indexOf(m[0]) + 1;
      claims.push({ id: makeId('version', lineNo, col, m[0]), kind: 'version', text: m[0], line: lineNo, column: col, raw: m[0], file: filePath });
    }
  });
  return claims;
}
