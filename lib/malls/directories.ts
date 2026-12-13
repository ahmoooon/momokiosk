/**
 * Official mall directories imported as dated snapshots (user's choice,
 * 2026-12-14): the two whose store lists are readable without a browser.
 * Place IDs looked up 2026-12-14 (docs/progress.md).
 */
export type DirectorySource = { placeId: string; name: string; url: string; parser: 'pavilion' | 'trx'; minStores: number };

export const DIRECTORY_SOURCES: readonly DirectorySource[] = [
  { placeId: 'ChIJm1A1iSw2zDERtJ-nsFBslu0', name: 'Pavilion Kuala Lumpur', url: 'https://www.pavilion-kl.com/shop/', parser: 'pavilion', minStores: 200 },
  { placeId: 'ChIJP3e35y82zDERtMlTjdDsXTg', name: 'The Exchange TRX', url: 'https://www.theexchange.my/dine/directory/', parser: 'trx', minStores: 200 },
];

/** Test-only sources (MAPS_FAKE=1) read fixture files, so tests never fetch the malls' sites. */
const FAKE_SOURCES: readonly DirectorySource[] = [
  { placeId: 'e2e-mall-import', name: 'E2E Import Mall', url: 'fixture:pavilion.html', parser: 'pavilion', minStores: 3 },
  { placeId: 'e2e-mall-broken', name: 'E2E Broken Mall', url: 'fixture:broken.html', parser: 'pavilion', minStores: 3 },
];

export function directorySources(fake: boolean): DirectorySource[] {
  return fake ? [...DIRECTORY_SOURCES, ...FAKE_SOURCES] : [...DIRECTORY_SOURCES];
}
