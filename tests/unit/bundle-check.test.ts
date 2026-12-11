import { describe, expect, it } from 'vitest';
import { findLeaks } from '../../lib/bundle-check.ts';

const secrets = { SESSION_SECRET: 'zzzzzzzzzz', GEMINI_API_KEY: undefined };

describe('findLeaks', () => {
  it('flags a secret name in a client file', () => {
    expect(findLeaks([{ path: 'a.js', content: 'x SESSION_SECRET y' }], secrets)).toEqual(['SESSION_SECRET']);
  });
  it('flags a secret value in a client file', () => {
    expect(findLeaks([{ path: 'a.js', content: 'const k="zzzzzzzzzz"' }], secrets)).toEqual(['SESSION_SECRET']);
  });
  it('passes clean content', () => {
    expect(findLeaks([{ path: 'a.js', content: 'console.log(1)' }], secrets)).toEqual([]);
  });
  it('ignores secrets that are not set', () => {
    expect(findLeaks([{ path: 'a.js', content: 'undefined' }], { GEMINI_API_KEY: undefined })).toEqual([]);
  });
  it('never returns the value', () => {
    const out = findLeaks([{ path: 'a.js', content: 'zzzzzzzzzz' }], secrets);
    expect(out.join(',')).not.toContain('zzzzzzzzzz');
  });
});
