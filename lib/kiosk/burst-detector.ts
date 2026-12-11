import { normaliseToken } from '../ids/tokens.ts';

/**
 * Keyboard-wedge scanners type the whole QR payload in a fast burst ending in
 * Enter. Collect single-character keys arriving within `maxGapMs` of each
 * other; a slower key restarts the buffer, so human typing never matches.
 */
export function createBurstDetector(o: { minLength?: number; maxGapMs?: number } = {}): (key: string, t: number) => string | null {
  const minLength = o.minLength ?? 32;
  const maxGapMs = o.maxGapMs ?? 50;
  let buffer = '';
  let last = -Infinity;

  return (key, t) => {
    if (key === 'Enter') {
      const candidate = buffer.length >= minLength && t - last <= maxGapMs * 4 ? normaliseToken(buffer) : null;
      buffer = '';
      last = -Infinity;
      return candidate;
    }
    if (key.length !== 1) return null;
    buffer = t - last <= maxGapMs ? buffer + key : key;
    last = t;
    return null;
  };
}
