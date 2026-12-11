import { describe, expect, it } from 'vitest';
import { buildSeed } from '../../lib/db/seed.ts';
import { TOKEN_REGEX } from '../../lib/ids/tokens.ts';
import { qrSheetCells } from '../../lib/qr-sheet.ts';

const seed = buildSeed({
  today: '2026-12-07',
  secret: 'x'.repeat(32),
  demoGuests: { a: { name: 'Real A', email: 'a@real.test' }, b: { name: 'Real B', email: 'b@real.test' } },
});

describe('qrSheetCells', () => {
  const cells = qrSheetCells(seed);
  it('has one cell per booking', () => expect(cells).toHaveLength(12));
  it('labels the demo guests without their real details', () => {
    expect(cells.map((c) => c.label)).toContain('Demo Guest A');
    const json = JSON.stringify(cells);
    expect(json).not.toContain('Real A');
    expect(json).not.toContain('a@real.test');
    expect(json).not.toContain('@');
  });
  it('encodes only the opaque token', () => {
    for (const c of cells) expect(c.payload).toMatch(TOKEN_REGEX);
  });
});
