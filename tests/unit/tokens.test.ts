import { describe, expect, it } from 'vitest';
import { TOKEN_REGEX, generateToken, normaliseToken, seedToken } from '../../lib/ids/tokens.ts';

describe('opaque tokens', () => {
  it('generates unique 32-char lowercase hex tokens', () => {
    const seen = new Set<string>();
    for (let i = 0; i < 100; i++) {
      const t = generateToken();
      expect(t).toMatch(TOKEN_REGEX);
      seen.add(t);
    }
    expect(seen.size).toBe(100);
  });
  it('derives seed tokens deterministically and per field', () => {
    expect(seedToken('s', 1, 'qr')).toBe(seedToken('s', 1, 'qr'));
    expect(seedToken('s', 1, 'qr')).not.toBe(seedToken('s', 1, 'room'));
    expect(seedToken('s', 1, 'room')).toMatch(TOKEN_REGEX);
  });
  it('normalises whitespace and case, rejects garbage', () => {
    expect(normaliseToken('  ABCDEF0123456789ABCDEF0123456789\n')).toBe('abcdef0123456789abcdef0123456789');
    expect(normaliseToken('xyz')).toBeNull();
  });
});
