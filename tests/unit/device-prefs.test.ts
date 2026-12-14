import { describe, expect, it } from 'vitest';
import { QR_INPUT_KEY, readQrInput, writeQrInput } from '../../lib/kiosk/device-prefs.ts';

const memory = () => {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), m };
};

describe('QR input preference', () => {
  it('defaults to both camera and scanner', () => {
    expect(readQrInput(memory())).toBe('both');
    expect(readQrInput(null)).toBe('both');
  });
  it('reads back what was written', () => {
    const s = memory();
    writeQrInput(s, 'camera');
    expect(s.m.get(QR_INPUT_KEY)).toBe('camera');
    expect(readQrInput(s)).toBe('camera');
    writeQrInput(s, 'scanner');
    expect(readQrInput(s)).toBe('scanner');
  });
  it('treats anything unknown as both', () => {
    const s = memory();
    s.setItem(QR_INPUT_KEY, 'laser');
    expect(readQrInput(s)).toBe('both');
  });
  it('survives storage that throws (private mode)', () => {
    const broken = { getItem: () => { throw new Error('denied'); } };
    expect(readQrInput(broken)).toBe('both');
  });
});
