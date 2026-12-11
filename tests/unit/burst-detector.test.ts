import { describe, expect, it } from 'vitest';
import { createBurstDetector } from '../../lib/kiosk/burst-detector.ts';

const TOKEN = '0123456789abcdef0123456789abcdef';

function feed(text: string, gaps: (i: number) => number, start = 1000) {
  const detect = createBurstDetector();
  let t = start;
  for (let i = 0; i < text.length; i++) {
    t += gaps(i);
    detect(text[i], t);
  }
  return detect('Enter', t + 10);
}

describe('scanner burst detector', () => {
  it('returns the token from a fast 32-character burst ending in Enter', () => {
    expect(feed(TOKEN, () => 10)).toBe(TOKEN);
  });
  it('rejects a burst with a slow gap in the middle', () => {
    expect(feed(TOKEN, (i) => (i === 16 ? 200 : 10))).toBeNull();
  });
  it('rejects a 31-character burst', () => {
    expect(feed(TOKEN.slice(1), () => 10)).toBeNull();
  });
  it('ignores human typing speed', () => {
    expect(feed(TOKEN, () => 150)).toBeNull();
  });
  it('lower-cases an upper-case burst', () => {
    expect(feed(TOKEN.toUpperCase(), () => 10)).toBe(TOKEN);
  });
});
