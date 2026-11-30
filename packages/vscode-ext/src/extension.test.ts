import { describe, it, expect } from 'vitest';
import { activate } from './extension';

describe('vscode-ext scaffold', () => {
  it('activates', () => {
    expect(() => activate()).not.toThrow();
  });
});
