import { describe, it, expect } from 'vitest';
import { renderToString } from 'react-dom/server';
import App from './App';

describe('web UI', () => {
  it('renders loading state', () => {
    expect(renderToString(<App />)).toContain('ClaimCheck');
  });
});
