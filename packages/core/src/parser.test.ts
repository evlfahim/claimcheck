import { describe, it, expect } from 'vitest';
import { parseMarkdown } from './parser.js';

describe('parseMarkdown', () => {
  it('extracts inline code paths, commands, versions, symbols', () => {
    const md = 'See `src/index.ts` and `docs/guide.md`. Run `npm run build`. Version 1.2.3. Use `greet`.';
    const claims = parseMarkdown(md, 'README.md');
    const kinds = claims.map(c => c.kind);
    expect(kinds).toContain('path');
    expect(kinds).toContain('command');
    expect(kinds).toContain('version');
    expect(kinds).toContain('symbol');
    const path = claims.find(c => c.kind === 'path' && c.text === 'src/index.ts');
    expect(path?.line).toBe(1);
  });

  it('extracts links and badges', () => {
    const md = 'See [the guide](docs/guide.md) and ![badge](https://img.shields.io/badge/v-1.2.3-blue.svg).';
    const claims = parseMarkdown(md);
    expect(claims.some(c => c.kind === 'link' && c.text === 'docs/guide.md')).toBe(true);
    expect(claims.some(c => c.kind === 'badge' && c.text.includes('shields.io'))).toBe(true);
  });

  it('extracts commands from fenced shell blocks with line numbers', () => {
    const md = '```sh\nnpm install\nnpm run build\n```\n';
    const claims = parseMarkdown(md);
    const cmds = claims.filter(c => c.kind === 'command');
    expect(cmds.map(c => c.text)).toEqual(['npm install', 'npm run build']);
    expect(cmds[0].line).toBe(2);
    expect(cmds[1].line).toBe(3);
  });

  it('extracts bare version strings in prose', () => {
    const claims = parseMarkdown('Version 1.2.3 is here.');
    expect(claims.some(c => c.kind === 'version' && c.text === '1.2.3')).toBe(true);
  });

  it('records file and line for each claim', () => {
    const md = 'line1\nline2 `src/index.ts`\n';
    const claims = parseMarkdown(md, 'docs/guide.md');
    expect(claims[0].file).toBe('docs/guide.md');
    expect(claims[0].line).toBe(2);
  });
});
