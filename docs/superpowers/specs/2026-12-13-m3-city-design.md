# MoMo Access — Milestone 3 (City) design

Status: draft for the user's review (2026-12-13). Source: `docs/implementation-prompt.md` § M3. Calls marked **(my call)** were not discussed and can be changed.

## 1. Intent

A guest at the kiosk asks "where can I eat / shop / go, and how do I get there?" M3 answers on one map screen with real Google data, then hands the route to the guest's phone with a QR code. The airport and Grab questions, the most common transport asks at a city hotel, get their own screen. Nothing is booked for the guest.

## 2. Goals, non-goals, anti-goals

Goals
- One shared map screen: MoMo's always pinned, numbered result pins that match numbered cards, a search bar, and category chips: malls, local food/mamak, cafés, attractions, public transport, airports.
- Cards: real photo, name, category, address, today's hours ("Hours unavailable" when missing), rating, distance from MoMo's. Sort by distance, filter by open now and by category.
- Take Me There: full-screen route from MoMo's with walk, drive, transit (and cycling only if Google returns cycling routes in KL). Distance, duration, steps, and for transit the lines, stations, direction, interchanges, times and the final walk.
- Directions QR generated on our server (the existing `qrcode` package) from a Google Maps directions URL with origin, destination (place ID) and mode, plus the direct link and the address.
- Rides screen: airports (KLIA T1, KLIA T2, Subang) with the selected terminal clearly shown, live drive and transit routes, fares and schedules from Google or labelled "unavailable"; Grab guidance.
- Honest failure: no results, quota exceeded, network error, no photo, no hours.

Non-goals (later milestones)
- Ask MoMo AI answers (M4) and mall/brand search (M6). They will reuse this screen through a `mode`, but M3 builds only the `discover` mode.
- Translations (M7). New strings go in `messages/en.json` only; Google results already come back in the kiosk's language via `languageCode`.

Anti-goals
- Never book a ride or open Grab on the guest's behalf.
- Never call Google from automated tests, in loops, or from chips/buttons the guest did not tap.
- Never show a server key or call Places from the browser.

## 3. Constraints

- USD 0: Maps free monthly caps only. A quota error is treated as "unavailable", never as a crash.
- Allowed dependencies: `@vis.gl/react-google-maps` for the map. Everything else uses what is installed (`qrcode`, `zod`).
- Google Maps terms: place IDs may be stored; coordinates for up to 30 days; other Places content (names, ratings, hours, photos) is fetched live, not stored. **(my call)** No server-side cache of Places content.
- Kiosk: iPad portrait 820×1180 and 1080×1920, touch, 56 px targets, v4 look, idle reset.
- The hotel's place ID and coordinates come from env (`HOTEL_PLACE_ID`, `HOTEL_LAT`, `HOTEL_LNG`) and are confirmed by the user before use (stop condition 3).

## 4. Approaches

1. **Server routes wrap Places API (New) and Routes API; the browser only draws the map** (Maps JavaScript API with the referrer-restricted browser key). The server key stays server-side. One place to rate-limit, map fields, and fake Google in tests. **Recommended.**
2. Browser-side Places library (Maps JS `places`). No server routes, but every field mask and quota decision lives in the client, failures are harder to test, and Ask MoMo (M4) needs server-side tools anyway. Rejected.
3. Maps Embed API (iframe). Free and unlimited, but no numbered pins, no cards, no custom route view. Fails the brief. Rejected.

## 5. Design

### 5.1 Screens and entry points
- Start screen: the **Discover KL** tile becomes a link to `/kiosk/discover` (was a Coming soon sheet). The **Rides** tile becomes a link to `/kiosk/rides`. Ask MoMo stays a Coming soon sheet until M4.
- `/kiosk/discover?mode=discover&cat=<chip>&q=<text>`: the shared map screen. `mode` is in the URL now so M4 and M6 add modes without a new screen.
- `/kiosk/discover/[placeId]?mode=walk|drive|transit|bicycle`: Take Me There.
- `/kiosk/rides?airport=klia1|klia2|subang`: airports + Grab.

### 5.2 Map screen layout (portrait)
```
┌ TopBar (Back, Home, guest chip, language) ┐
│ [ Search places…            ] [Search]    │
│ (Malls)(Local food)(Cafés)(Sights)(Transit)(Airports)  ← chips, one active
│ [x] Open now                  Sorted by distance │
├───────────────────────────────────────────┤
│              Google map (~42%)              │
│   ★ MoMo's   ①  ②  ③ …                       │
├───────────────────────────────────────────┤
│ ① [photo] Name · category                  │
│    address · Open until 10 pm · ★4.4 · 650 m│
│ ② …                         (scrolls)       │
└───────────────────────────────────────────┘
```
- First visit opens on **Local food** **(my call:** the most-asked category; Malls is the alternative).
- Up to 10 results per search **(my call)**. Tapping a card highlights its pin and opens Take Me There; tapping a pin scrolls to its card.
- The map fits MoMo's plus all pins. MoMo's pin is the butter star; result pins are ink circles with white numbers.
- Search runs on submit only (no typing-as-you-go calls).

### 5.3 Take Me There
- Header: place name, address, photo. Mode tabs: Walk, Drive, Transit (+ Cycle only if supported, see 5.6). Changing the tab recalculates.
- Map with the route polyline from MoMo's. Summary: distance, duration, and for transit the departure/arrival times and the fare when Google gives one ("Fare unavailable" otherwise).
- Steps list. Transit steps show the line name and colour chip, vehicle, headsign (direction), departure and arrival stops, stop count, times. Walking legs between them stay in the list, including the final walk.
- Right-hand panel (on 1080 wide) or bottom block (820): **Directions QR** to `https://www.google.com/maps/dir/?api=1&origin=<hotel lat,lng>&origin_place_id=<HOTEL_PLACE_ID>&destination=<name>&destination_place_id=<id>&travelmode=walking|driving|transit|bicycling`, the same link written out, and the address. QR rendered on the server as SVG with the existing `QrCode` component.
- If Routes has no route for the mode: "No {mode} route found" plus the Google Maps link/QR for that mode.

### 5.4 Rides screen
- Three airport buttons (segmented, the selected one filled with a "Selected" label and its full name: "KLIA Terminal 1", "KLIA Terminal 2", "Subang Airport (Sultan Abdul Aziz Shah)"). Their place IDs are looked up once and stored in `lib/maps/airports.ts` (allowed: place IDs), confirmed by the user together with the hotel.
- For the selected airport: drive and transit route summaries from Routes API (duration, distance, transit fare or "Fare unavailable", next departure time), each with "Show route" (opens Take Me There for that place) and its directions QR. No hard-coded KLIA Ekspres fares or timetables **(my call):** they change and we have no official feed; the transit route already names the train.
- **Grab** block: there is no official deep link that prefills pickup or drop-off (research below), so:
  - official link `https://www.grab.com/my/transport/` as a QR,
  - destination written out (hotel address as pickup, airport name as drop-off), plus a QR that encodes the drop-off address as plain text so the guest can paste it,
  - 4 steps: open Grab, set pickup "MoMo's Kuala Lumpur", paste the drop-off, check the fare before you book,
  - separate App Store and Google Play QR codes (official store URLs).
  - No button that books, opens Grab, or estimates a fare.

### 5.5 Server API (zod-validated, `{ error: code }` on failure, kiosk routes rate-limited per device with the existing `lib/db/rate-limits.ts`)
- `GET /api/maps/search?cat=&q=&openNow=&lang=` → `{ places: PlaceCard[] }`. Category chips use Nearby Search (New) with `includedTypes` around the hotel (radius 5 km, rank by distance): malls `shopping_mall`; cafés `cafe`; sights `tourist_attraction`; transit `subway_station`, `train_station`, `light_rail_station`, `bus_station`; airports `airport` with a 60 km radius. Local food and free text use Text Search (New) with location bias around the hotel (`"mamak"` / the guest's text). Open now: Text Search's `openNow`, or filtering `currentOpeningHours.openNow` for Nearby.
- `GET /api/maps/route?placeId=&mode=&lang=` → `{ route }`. Routes API `computeRoutes`, origin = hotel place ID, departure now, field mask limited to what the screen shows.
- `GET /api/maps/photo?name=` → 302 to the photo's `photoUri` (Place Photos with `skipHttpRedirect`), so the key never reaches the browser. Photo author attribution is shown on each card.
- `PlaceCard = { id, name, category, address, location, openNow: boolean|null, todayHours: string|null, rating: number|null, ratingCount: number|null, distanceM, photo: { name, attribution }|null }`. Distance is computed on the server (haversine from the hotel).
- Errors: Google 429/`RESOURCE_EXHAUSTED` → `maps_unavailable` (503); network/5xx → `maps_unavailable`; bad input → 400. The screen shows "Maps are unavailable right now" with a QR to Google Maps search for the same query.

### 5.6 Verification steps once the key works (each one call, recorded in `docs/progress.md`)
1. Hotel place ID + coordinates → **stop for confirmation**.
2. Airport place IDs (3 calls).
3. KL transit coverage: one transit route hotel → KLIA T1. If Google returns no transit, stop and propose the fallback (Google Maps link only).
4. Cycling: one bicycle route hotel → KLCC. Show the Cycle tab only if it returns a route.

### 5.7 Tests (Google is never called)
- Fake Google: `lib/maps/google.ts` is the only module that calls Google. When `MAPS_FAKE=1` it returns fixtures from `tests/fixtures/maps/` instead (place lists, a route per mode, a quota error for the query `e2e-quota`, a place without photo or hours, an empty result for `e2e-none`). The Playwright `webServer` starts with `MAPS_FAKE=1`, and every maps spec first checks `GET /api/maps/health` reports `fake: true`, failing otherwise, so a reused real server can never be hit. The map component draws a static stand-in (no Google script) in fake mode. `check-bundle` also checks that `MAPS_FAKE` never reaches a production build.
- Unit: category → request mapping, response → `PlaceCard` mapping, haversine, directions URL builder, today's hours text, error mapping.
- E2E (iPad): chip search shows numbered cards and pins; open-now filter; card → Take Me There → mode change recalculates; transit steps show line, stops and final walk; QR + link + address shown; no results; quota → friendly state with Maps link; place without photo/hours; Rides: selected airport labelled, routes shown, Grab QRs present, nothing books; start-screen tiles link to the new screens.
- Live check (not automated): the user's iPad test list, plus a QR scan on iPhone and Android.

### 5.8 Edge cases (brief → where handled)
- No results → empty state "Nothing found nearby" + try another chip/Maps link (5.5).
- Quota exceeded / network error → `maps_unavailable` state (5.5).
- No photo → colour tile with the category icon; no hours → "Hours unavailable" (5.2).
- Ambiguous branch names → everything is keyed by place ID; cards show address and distance (5.5).
- Transit unsupported → stop condition 4 (5.6).

## 6. File structure (M3 additions)
- `lib/maps/google.ts` (only Google caller, fake switch), `lib/maps/categories.ts`, `lib/maps/place-card.ts`, `lib/maps/route.ts`, `lib/maps/directions-url.ts`, `lib/maps/airports.ts`, `lib/maps/hotel.ts` (reads and validates `HOTEL_*`).
- `app/api/maps/{search,route,photo,health}/route.ts`.
- `app/kiosk/discover/page.tsx`, `app/kiosk/discover/[placeId]/page.tsx`, `app/kiosk/rides/page.tsx`.
- `components/kiosk/maps/{MapView,PlaceCard,CategoryChips,RouteSteps,DirectionsQr,GrabGuide,AirportPicker}.tsx`.
- `tests/fixtures/maps/*.json`, `tests/unit/maps-*.test.ts`, `tests/e2e/discover.spec.ts`, `tests/e2e/rides.spec.ts`.

## 7. Research: Grab deep links (2026-12-13)
- Grab's developer portal (https://developer.grab.com/docs/) lists only the Farefeed API under Rides; no passenger deep link or prefill is documented.
- A `grab://open?screenType=BOOKING&dropOffLatitude=…` scheme appears only in unofficial code (e.g. a GitHub PR), with no documentation; it also cannot work from a kiosk QR on a phone without the app.
- Conclusion: unsupported officially → the fallback in 5.4.

## 8. Left to the builder
Exact spacing and colours within v4 tokens, icon drawings, fixture contents, the wording of empty/error states (plain, sentence case).

## 9. Risks
- Place details "Enterprise" fields (rating, opening hours, photos) have the smallest free caps. Mitigation: calls only on a tap or submit, 10 results, per-device rate limit, results kept in the page while the guest browses.
- Google may return KL transit without fares; the screen then says "Fare unavailable".
- The browser key's referrer restriction must include the Vercel domain and localhost, or the map stays grey.
