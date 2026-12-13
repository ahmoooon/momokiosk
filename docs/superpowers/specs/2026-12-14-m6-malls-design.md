# MoMo Access — Milestone 6 (Malls) design

Status: for the user's review (2026-12-14). Source: `docs/implementation-prompt.md` § M6. Calls marked **(my call)** were not discussed and can be changed.

## 1. Intent

The second question a guest asks a city hotel's front desk (after food) is "where can I shop, and which mall has <brand>?" M6 answers it honestly on the kiosk: the malls within 20 km of MoMo's, and where a brand can be found, with every claim labelled by its source. The flow that must work: **Pavilion KL → Prada → store details → Take Me There.**

## 2. Goals, non-goals, anti-goals

Goals
- Malls within 20 km of MoMo's, nearest first, deduplicated, with a **Show more malls** button (Google pages). Straight-line distance on every card; road distance and drive time only on the mall page, labelled "by road". Every list says it isn't complete.
- Brand search across all malls, and inside one mall, from two labelled sources:
  - **Confirmed on Google Maps**: Google's `containingPlaces` includes the mall's place ID. Otherwise the store is **near <mall>**, never "inside".
  - **Listed in mall directory, as of <date>**: a snapshot of the mall's official directory, imported by a script and by a staff **Re-import** button, with its source URL and import date.
- Mall page: photos, this week's hours, address, distances, the official directory link, Take Me There, and a store search for that mall. Directory-only tenants are marked **Not confirmed on Google Maps**.
- Store page: the Google store's photo, address, hours and labels (plus the directory lot when matched), then Take Me There.

Non-goals
- Ask MoMo (M4) keeps its own answer to "Which malls have Prada?"; it is not rewired to the new search **(my call)**.
- No browsing of whole directories (A–Z lists); the directory is searched, not listed **(my call)**.
- Translations (M7): new strings in `messages/en.json` only.

Anti-goals
- Never call a store "inside" a mall unless Google says so.
- Never claim a list is complete or a directory current; always show the import date.
- Never store Google content (names, hours, photos) beyond place IDs. The directory snapshot stores only what the malls' own websites publish.
- Never call Google or the mall websites from automated tests.

## 3. Constraints

- USD 0. Google calls happen only on a tap or a submit, through the existing `lib/maps/google.ts`, the 60-per-minute device limit, and `MAPS_FAKE=1` in tests. `containingPlaces` is a Text Search **Pro** field, the same tier the City screen already uses.
- Text Search returns at most 20 per page and 60 per query, and restricts only to a rectangle: the server filters to 20 km by straight-line distance.
- Allowed dependencies only. HTML is parsed with plain string/regex code (no parser library on the allowed list).
- New tables only (no change to existing tables); applied migrations untouched.
- Kiosk look and sizes as v4; iPad portrait and 1080×1920.

## 4. Approaches

1. **A `malls` mode of the shared Discover screen, a mall page and a store page; directory snapshots in two new tables; one importer used by the script and the staff button.** Matches the brief ("all open this one screen in different modes"), reuses cards, map, photos and Take Me There. **Chosen.**
2. Separate Malls screens outside Discover. Duplicates the map, cards and states, and contradicts the brief. Rejected.
3. Live-read the mall directories on every search instead of a snapshot. Slow (Pavilion's page is 2.3 MB), fragile, hits the malls' sites per guest, and the brief asks for a dated snapshot. Rejected.

Directory sources (user's choice, 2026-12-14): **Pavilion Kuala Lumpur** and **The Exchange TRX**, the two whose official directories are readable without a browser. Suria KLCC and Sunway Putra load theirs with JavaScript; they and every other mall show Google-confirmed stores only, labelled "No directory imported".

## 5. Design

### 5.1 Facts checked (2026-12-14, one call each)
- Pavilion Kuala Lumpur: place ID `ChIJm1A1iSw2zDERtJ-nsFBslu0`. The Exchange TRX: `ChIJP3e35y82zDERtMlTjdDsXTg`.
- Text Search "Prada" near Pavilion returns Prada and Prada Beauty with `containingPlaces` = Pavilion, two at TRX, and one with `containingPlaces` = Suria KLCC (`ChIJH5xmLdE3zDERKa4a_IywVck`). `containingPlaces` gives IDs only, not names.
- Pavilion's directory `https://www.pavilion-kl.com/shop/`: 403 entries in the HTML, each an `<h5><a href="…/store/<slug>/">Name</a></h5>` followed by its lot ("Lot 2.22.00 & 3.24.00, Level 2 & 3, Couture Pavilion"). robots.txt allows all.
- TRX's directory `https://www.theexchange.my/dine/directory/`: 347 entries embedded as JSON in the page (title, link, lot from the `fa-location-dot` info line, category).

### 5.2 Entry and URLs
- Discover KL's **Malls** chip switches the screen to malls mode (`/kiosk/discover?mode=malls`) instead of the 5 km nearby list. No new start-screen tile: the approved grid has no free slot **(my call)**.
- `/kiosk/discover?mode=malls&q=<brand>`: brand results across malls.
- `/kiosk/malls/<mallPlaceId>?q=<brand>`: mall page (with its store search).
- `/kiosk/malls/<mallPlaceId>/stores/<storePlaceId>`: store page. **Take me there** opens the existing `/kiosk/discover/<storePlaceId>`.

### 5.3 Malls mode (same screen, chips still visible, Malls active)
```
Malls near MoMo's
[ Find a brand in malls, e.g. Prada ] [Search]
(Local food)(Malls●)(Cafés)(Sights)(Transit)(Airports)
Within 20 km · nearest first · straight-line distance
Not every mall is listed.
[ map: MoMo's star + numbered pins ]
① [photo] Pavilion Kuala Lumpur        3.1 km straight line
   Bukit Bintang · Open until 10 pm · ★4.6 · Store directory imported
② …
[ Show more malls ]   (until Google has no more pages; then
                       "That's all Google returned (up to 60).")
```
- Search: Text Search `textQuery "shopping mall"`, `includedType shopping_mall`, `strictTypeFiltering`, `locationRestriction` = the rectangle around the 20 km circle, `rankPreference DISTANCE`, `pageSize 20`, `pageToken` for more. The server drops results over 20 km; the client merges pages and drops repeated place IDs.
- Open now works as in Discover (filter on `openNow`).
- Tapping a card opens the mall page (not Take Me There).

Brand results (`q` set):
```
"Prada" in malls within 20 km
① Pavilion Kuala Lumpur · 3.1 km
   Prada                 ✓ Confirmed on Google Maps
                         ✓ In mall directory (14 Dec 2026) · Lot 2.22.00 & 3.24.00
   Prada Beauty          ✓ Confirmed on Google Maps  ✓ In mall directory …
② The Exchange TRX · 3.4 km     …
③ Suria KLCC · 1.9 km
   Prada Malaysia KL Petronas Tower   ✓ Confirmed on Google Maps · No directory imported
Not inside a mall on Google Maps
   <name> · <address> · 2.0 km
Not every store is listed.
```
- Pins are the malls with matches. Store rows open the store page; directory-only rows (no Google match) are marked **Not confirmed on Google Maps** and offer **Take me to the mall**.

### 5.4 Brand search rules (server, `lib/malls/brand.ts`)
- Google: one Text Search per request (`textQuery = q`, 20 results, `locationRestriction` 20 km rectangle for all malls; `locationBias` circle 1 km around the mall for one mall), field mask plus `places.containingPlaces`. **Show more** fetches the next page (all-malls only).
- Keep a Google result only if its name contains the query as whole words (normalised: lower case, accents removed, `&`→`and`, punctuation → space). Google's fuzzy matches are dropped.
- Inside: `containingPlaces` includes the mall's ID. Mall names for containing places we don't know (not in the current mall list or the directory table) come from one Place Details call each (`id,displayName,location`), at most 5 per search.
- One mall: a kept result not inside the mall but within 300 m of it is **near <mall>**; farther ones are dropped. All malls: kept results inside no mall are listed under "Not inside a mall on Google Maps" with their address; no "near" claim **(my call)**.
- Directory: entries whose normalised name contains the query as whole words, up to 20 per mall.
- Merge per mall: a directory entry joins a Google store when the entry's normalised name appears as whole words in the Google name (longest entry wins; each entry joins once). "Prada Beauty Pavilion Kuala Lumpur" joins "Prada Beauty", not "Prada".
- If Google fails (quota, network), directory results still show, with "Google Maps is unavailable right now, so these are directory listings only."

### 5.5 Mall page
- Up to 5 photos (existing photo route, with attributions), name, address, this week's hours with today marked ("Hours unavailable" if none), open now, rating.
- Distances: "3.1 km straight line from MoMo's" and "4.2 km by road · 12 min drive" (one Routes drive call, labelled; "Road distance unavailable" if it fails).
- **Take me there** (existing route screen to the mall).
- Store directory block: imported malls show "Listed in mall directory, as of 14 Dec 2026 · 403 stores" with the source link written out and as a QR. Other malls show "No directory imported" and Google's website for the mall when it has one, labelled "Website (from Google Maps)".
- **Find a store in <mall>** search (5.4, one-mall rules).

### 5.6 Store page
- Name, photo, address, today's hours and the week, rating, the source labels, the directory lot when joined, and which mall ("Inside Pavilion Kuala Lumpur (Google Maps)" or "Near …").
- Buttons: **Take me there** (existing route screen) and **Back to the mall**.

### 5.7 Directory snapshot
- Tables (one new migration):
  - `mall_directories`: `id`, `place_id` (unique), `name`, `source_url`, `imported_at`, `store_count`, `last_error`, `last_error_at`, timestamps.
  - `mall_directory_stores`: `id`, `directory_id` (FK, cascade), `name`, `name_key` (normalised), `lot`, `category`, `detail_url`, timestamps.
  - RLS on, no policies (server-only, as every table).
  - `replace_mall_directory(place_id, name, source_url, stores jsonb)`: one transaction that upserts the directory row and replaces its stores (a `delete … where directory_id = …`, then inserts).
- Sources live in code (`lib/malls/directories.ts`): place ID, name, URL, parser (`pavilion` or `trx`), and a minimum count (200 for both). An import that parses fewer than the minimum fails as "the page changed" and keeps the previous snapshot, recording `last_error`.
- `scripts/import-malls.ts` (plain `node`, like the other scripts) imports both; the first snapshot is taken during M6.
- Reset demo leaves the directories alone (they are reference data, not demo state) **(my call)**.

### 5.8 Staff: Malls tab
- `/staff/malls`: one row per source: mall name, source URL, "As of <date> · N stores", last error if any, and **Re-import** (asks first: "This replaces the saved list with the mall's current website"). Result: "Imported 403 stores" or "Import failed: <reason>. The list from <date> is kept."
- At most one import per directory every 2 minutes; 15 s fetch timeout.

### 5.9 Server API
- `GET /api/malls/list?pageToken=&openNow=&lang=` → `{ malls: MallCard[], nextPageToken: string | null }`. `MallCard = PlaceCard & { directory: { importedAt, storeCount } | null }`.
- `GET /api/malls/brand?q=&mall=&pageToken=&lang=` → `{ groups: [{ mall: {id, name, distanceM, location} , stores: StoreHit[] }], outside: StoreHit[], google: 'ok' | 'unavailable', nextPageToken }`. `StoreHit = { placeId: string | null, name, address, distanceM, google: 'inside' | 'near' | null, directory: { name, lot, importedAt, sourceUrl } | null }`.
- `GET /api/malls/place?id=` → mall page data (details with photos up to 5, website, weekly hours, drive distance, directory info).
- `POST /api/staff/malls/import { placeId }` (staff session).
- All kiosk routes go through `mapsHandler` (device limit, `maps_unavailable`). `q` is 1–60 characters.

### 5.10 Tests (Google and mall sites never called)
- Fake Google fixtures: a mall list with two pages (a duplicate across pages, one beyond 20 km), brand search "prada" (inside Pavilion, inside TRX, inside an unknown mall needing a details call, one outside any mall, one unrelated name), `e2e-quota`. Fixture mall IDs are `e2e-…`; Playwright seeds a test directory for them and removes it afterwards (as M5 does with menu items).
- Importer: parsers tested on trimmed fixture HTML from both sites; in `MAPS_FAKE` mode a test-only source reads a fixture file instead of fetching.
- Unit: normalising and whole-word matching, merge (longest wins, once), inside/near/outside labelling, 20 km filter and dedupe, request builders, parsers, minimum-count failure.
- E2E (iPad): Malls chip → list with "Not every mall is listed", Show more appends without repeats; Pavilion → Prada (both labels, lot) → store page → Take Me There; brand across malls groups by mall with an "outside" section; directory-only row marked unconfirmed; Google quota → directory-only notice; no match → empty state. Staff (desktop): Malls tab shows source and date; Re-import asks first, then shows the count; a broken fixture keeps the old snapshot and shows the error.

### 5.11 Edge cases
- Brand found nowhere: "No store called "<q>" found in malls within 20 km. Not every store is listed."
- Mall with no photo/hours: tile placeholder and "Hours unavailable" (existing).
- Directory site down or changed: import fails, old snapshot kept, staff see why.
- Google quota: list shows the maps-unavailable state with a Google Maps QR; brand search falls back to directory listings with the notice.
- Same store returned twice: deduplicated by place ID.

## 6. Left to the builder
Exact layout within v4 tokens, icon for the directory badge, fixture contents, plain wording of empty and error states.

## 7. Risks
- The malls may change their page markup; the importer then fails loudly and keeps the last snapshot.
- Google's `containingPlaces` can miss stores Google hasn't linked to a mall; those show as "near" or "outside", which is the honest reading.
- Each brand search costs one Text Search (Pro) plus up to 5 small details calls; mall pages one details call, one route and up to 5 photos.
