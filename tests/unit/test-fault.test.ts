import { describe, expect, it } from 'vitest';
import { isTestFault } from '../../lib/test-fault.ts';

describe('isTestFault', () => {
  it('fires only on the test server with the matching cookie', () => {
    expect(isTestFault('1', 'playground', 'playground')).toBe(true);
  });
  it('is inert without the fake flag', () => {
    expect(isTestFault(undefined, 'playground', 'playground')).toBe(false);
    expect(isTestFault('0', 'playground', 'playground')).toBe(false);
  });
  it('needs the cookie to name this page', () => {
    expect(isTestFault('1', 'big-buns', 'playground')).toBe(false);
    expect(isTestFault('1', undefined, 'playground')).toBe(false);
  });
});
