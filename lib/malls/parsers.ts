/**
 * Readers for the two official mall directories (M6 spec §5.1). Plain string
 * work: no HTML parser is on the allowed dependency list. Each returns [] when
 * the page no longer has the expected shape; the importer treats too few
 * entries as "the page changed".
 */
export type DirectoryEntry = { name: string; lot: string | null; category: string | null; detailUrl: string | null };

const NAMED: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', rsquo: '’', lsquo: '‘', ndash: '–', mdash: '—' };

/** Decodes HTML character references (numeric and the common named ones). */
export function decodeEntities(s: string): string {
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, ref: string) => {
    if (ref[0] === '#') {
      const code = ref[1] === 'x' || ref[1] === 'X' ? parseInt(ref.slice(2), 16) : parseInt(ref.slice(1), 10);
      return Number.isFinite(code) && code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : m;
    }
    return NAMED[ref.toLowerCase()] ?? m;
  });
}

const clean = (s: string) => decodeEntities(s).replace(/\s+/g, ' ').trim();

function dedupe(entries: DirectoryEntry[]): DirectoryEntry[] {
  const seen = new Set<string>();
  return entries.filter((e) => {
    const k = `${e.name}\u0000${e.lot ?? ''}`;
    if (!e.name || seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}

/** pavilion-kl.com/shop/: `<h5><a href=".../store/<slug>/">Name</a></h5>`, then a `<p>` with the lot. */
export function parsePavilion(html: string): DirectoryEntry[] {
  const out: DirectoryEntry[] = [];
  const head = /<h5[^>]*>\s*<a href="(https:\/\/www\.pavilion-kl\.com\/store\/[^"/]+\/)"[^>]*>([^<]*)<\/a>\s*<\/h5>/g;
  for (let m = head.exec(html); m; m = head.exec(html)) {
    // The lot is the next text block, before the next entry's card begins.
    const rest = html.slice(head.lastIndex, head.lastIndex + 1500);
    const lot = /<p[^>]*>([^<]*)<\/p>/.exec(rest.split('</li>')[0])?.[1];
    const lotText = lot ? clean(lot) : '';
    out.push({ name: clean(m[2]), lot: lotText.startsWith('Lot ') ? lotText : null, category: null, detailUrl: m[1] });
  }
  return dedupe(out);
}

type TrxEntity = {
  title?: unknown;
  link?: unknown;
  info?: { label?: unknown; icon?: unknown }[];
  attributes?: { categories?: unknown[] };
};

/** theexchange.my/dine/directory/: the `<directory v-bind="{…allEntities…}">` component's JSON. */
export function parseTrx(html: string): DirectoryEntry[] {
  const m = /<directory\s+v-bind="([^"]*)"/.exec(html);
  if (!m) return [];
  let data: { allEntities?: TrxEntity[] };
  try {
    data = JSON.parse(decodeEntities(m[1]));
  } catch {
    return [];
  }
  const out: DirectoryEntry[] = [];
  for (const e of data.allEntities ?? []) {
    if (typeof e.title !== 'string') continue;
    const lot = e.info?.find((i) => i.icon === 'fa-location-dot')?.label;
    const cat = e.attributes?.categories?.[0];
    out.push({
      name: clean(e.title),
      lot: typeof lot === 'string' && lot.trim() ? clean(lot) : null,
      category: typeof cat === 'string' ? clean(cat) : null,
      detailUrl: typeof e.link === 'string' && e.link.startsWith('/') ? `https://www.theexchange.my${e.link}` : null,
    });
  }
  return dedupe(out);
}
