/**
 * Store-name matching for brand search (M6 spec §5.4). Names are compared as
 * whole words after normalising, never as regular expressions, so a guest's
 * text ("H&M", "c++", ".*") can't break the search.
 */

/** Lower case, accents removed, `&` spelt "and", every other non-letter/digit run → one space. */
export function normaliseName(s: string): string {
  return s
    .normalize('NFKD')
    .replace(/\p{M}+/gu, '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

const words = (s: string) => {
  const n = normaliseName(s);
  return n ? n.split(' ') : [];
};

/** True when the needle's words appear consecutively, as whole words, in the haystack. */
export function containsWords(haystack: string, needle: string): boolean {
  const n = words(needle);
  if (n.length === 0) return false;
  const h = words(haystack);
  for (let i = 0; i + n.length <= h.length; i++) {
    if (n.every((w, j) => h[i + j] === w)) return true;
  }
  return false;
}

/**
 * The directory entry a Google store is: the longest not-yet-used entry whose
 * name appears in the Google name ("Prada Beauty Pavilion" → "Prada Beauty",
 * not "Prada"). Each entry joins one store at most.
 */
export function joinDirectory<E extends { name: string }>(googleName: string, entries: E[], used: Set<E>): E | null {
  let best: E | null = null;
  let bestLen = 0;
  for (const e of entries) {
    if (used.has(e) || !containsWords(googleName, e.name)) continue;
    const len = words(e.name).length;
    if (len > bestLen) {
      best = e;
      bestLen = len;
    }
  }
  if (best) used.add(best);
  return best;
}
