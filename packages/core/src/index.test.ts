import { describe, it, expect } from 'vitest';
import { placeholder } from './index.js';

describe('core scaffold', () => {
  it('exports a placeholder', () => {
    expect(placeholder()).toContain('core');
  });
});
