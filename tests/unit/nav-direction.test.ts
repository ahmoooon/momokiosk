import { describe, expect, it } from 'vitest';
import { setNavDirection, takeNavDirection } from '../../lib/kiosk/nav-direction.ts';

describe('nav direction', () => {
  it('is read once', () => {
    setNavDirection('forward');
    expect(takeNavDirection()).toBe('forward');
    expect(takeNavDirection()).toBeNull();
  });
  it('ignores a direction left over from a navigation that never happened', () => {
    setNavDirection('back');
    expect(takeNavDirection(Date.now() + 5000)).toBeNull();
  });
});
