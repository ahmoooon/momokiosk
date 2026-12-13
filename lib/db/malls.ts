import type { DirectorySource } from '../malls/directories.ts';
import { containsWords, normaliseName } from '../malls/match.ts';
import type { DirectoryEntry } from '../malls/parsers.ts';
import { getServiceClient } from './client.ts';

/** Mall directory snapshots (M6 spec §5.7). Server-only, service role. */
export type DirectoryInfo = {
  placeId: string;
  name: string;
  sourceUrl: string;
  importedAt: string | null;
  storeCount: number;
  lastError: string | null;
  lastErrorAt: string | null;
};

/** One directory entry that matched a search, with where and when it was listed. */
export type DirectoryHit = DirectoryEntry & { placeId: string; mallName: string; importedAt: string; sourceUrl: string };

/** Directory hits kept per mall. */
export const DIRECTORY_HITS_PER_MALL = 20;

export async function listDirectories(): Promise<DirectoryInfo[]> {
  const { data, error } = await getServiceClient()
    .from('mall_directories')
    .select('place_id, name, source_url, imported_at, store_count, last_error, last_error_at')
    .order('name');
  if (error) throw new Error(`mall_directories read failed: ${error.code}`);
  return data.map((r) => ({
    placeId: r.place_id,
    name: r.name,
    sourceUrl: r.source_url,
    importedAt: r.imported_at,
    storeCount: r.store_count,
    lastError: r.last_error,
    lastErrorAt: r.last_error_at,
  }));
}

export async function saveDirectory(src: DirectorySource, entries: DirectoryEntry[]): Promise<number> {
  const stores = entries.map((e) => ({
    name: e.name,
    name_key: normaliseName(e.name),
    lot: e.lot,
    category: e.category,
    detail_url: e.detailUrl,
  }));
  const { data, error } = await getServiceClient().rpc('replace_mall_directory', {
    p_place_id: src.placeId,
    p_name: src.name,
    p_source_url: src.url,
    p_stores: stores,
  });
  if (error) throw new Error(`replace_mall_directory failed: ${error.code}`);
  return data;
}

export async function saveImportError(src: DirectorySource, reason: string): Promise<void> {
  const { error } = await getServiceClient().rpc('record_mall_import_error', {
    p_place_id: src.placeId,
    p_name: src.name,
    p_source_url: src.url,
    p_error: reason,
  });
  if (error) throw new Error(`record_mall_import_error failed: ${error.code}`);
}

/** `%`, `_` and `\` are wildcards in ILIKE; the guest's text is matched literally. */
const likeEscape = (s: string) => s.replace(/[\\%_]/g, (c) => `\\${c}`);

/**
 * Directory entries whose name contains the query as whole words, in every
 * imported mall or one (`placeId`); up to 20 per mall. A cheap ILIKE narrows
 * the rows, then the whole-word rule decides.
 */
export async function searchDirectory(q: string, placeId?: string): Promise<DirectoryHit[]> {
  const key = normaliseName(q);
  if (!key) return [];
  let query = getServiceClient()
    .from('mall_directory_stores')
    .select('name, lot, category, detail_url, mall_directories!inner(place_id, name, imported_at, source_url)')
    .ilike('name_key', `%${likeEscape(key)}%`)
    .order('name')
    .limit(200);
  if (placeId) query = query.eq('mall_directories.place_id', placeId);
  const { data, error } = await query;
  if (error) throw new Error(`mall_directory_stores search failed: ${error.code}`);
  const perMall = new Map<string, number>();
  const hits: DirectoryHit[] = [];
  for (const r of data) {
    const d = r.mall_directories;
    if (!d.imported_at || !containsWords(r.name, q)) continue;
    const n = perMall.get(d.place_id) ?? 0;
    if (n >= DIRECTORY_HITS_PER_MALL) continue;
    perMall.set(d.place_id, n + 1);
    hits.push({
      name: r.name,
      lot: r.lot,
      category: r.category,
      detailUrl: r.detail_url,
      placeId: d.place_id,
      mallName: d.name,
      importedAt: d.imported_at,
      sourceUrl: d.source_url,
    });
  }
  return hits;
}
