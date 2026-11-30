import { describe, it, expect } from 'vitest';
import { renderToString } from 'react-dom/server';
import App from './App';

describe('web scaffold', () => {
  it('renders', () => {
    expect(renderToString(<App />)).toContain('ClaimCheck');
  });
});
