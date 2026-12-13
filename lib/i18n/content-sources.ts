import { BIG_BUNS_SETTINGS_SEED, MENU_SEED, PHOTO_CREDIT } from '../db/menu-seed.ts';

/**
 * The published menu, promotion and sample-event text that ship with the demo
 * (Reset demo restores them). Their translations are bundled in
 * messages/content/<locale>.json, keyed by this English text, so they never need Gemini.
 */
export const SAMPLE_EVENT_TEXT = [
  'Sample: Rooftop sunset session',
  'Sample: Batik painting workshop',
  'Sample: Morning stretch',
  'Sample: Live acoustic night',
  'Sample event for the demo. The real schedule will replace it.',
  'The Playground (placeholder venue)',
  'Ages 12+',
] as const;

export function bundledSourceTexts(): string[] {
  const t = new Set<string>();
  for (const m of MENU_SEED) {
    t.add(m.name);
    if (m.description) t.add(m.description);
  }
  t.add(PHOTO_CREDIT);
  t.add(BIG_BUNS_SETTINGS_SEED.promo);
  for (const s of SAMPLE_EVENT_TEXT) t.add(s);
  return [...t];
}
