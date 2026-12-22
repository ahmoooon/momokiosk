# MoMo Access — decisions

Final decisions from `docs/implementation-prompt.md` (the brief) and the M1 design (`docs/superpowers/specs/2026-12-07-m1-core-stay-design.md`). The brief wins over the original spec documents; do not reopen these without the user.

## Product and scope
- Four web apps on one domain sharing one backend/database: `/book` (only place bookings are created), `/kiosk` (never creates bookings or assigns rooms), `/room` (verified guest inbox), `/staff` (demo login).
- University showcase demo. Timeline under 3 weeks, built one milestone at a time; deploy and stop after each.
- Source documents: `docs/MoMos_Software_Development_Requirements.docx`, `docs/hotel_services_overview.txt`.

## Stack and cost
- Next.js 16 (App Router, TypeScript, Tailwind 4), Supabase (Postgres; Realtime and `pg_cron` later), Vercel Hobby, Vitest, Playwright.
- Later: Google Maps Platform (Maps JS, Places New, Routes), Gemini free tier via `@google/genai`, Resend, web push (VAPID), Telegram Bot API.
- No SMS, no WhatsApp, no Anthropic API, no real payments, no PMS, no real NFC, no offline mode.
- Everything runs at USD 0 (free tiers; Maps within free caps, quota errors treated as "unavailable").
- Allowed dependencies are the brief's list. Accepted extras: packages installed by `create-next-app` itself (`@tailwindcss/turbopack`, `eslint-config-next`, `@types/*`) and `@zxing/library` (required peer of `@zxing/browser`). next-intl brings `@swc/core` and `@parcel/watcher` transitively.
- Next.js 16.5's Cache Components is **off**: every surface reads cookies/DB per request.
- Next.js 16 `proxy.ts` (formerly middleware) guards `/staff`.

## Devices and design
- Main device: iPad Air 11" (M2), iPadOS 18, Safari, portrait 820×1180, home-screen app. Must also work on a 1080×1920 portrait kiosk in Chrome with no code change.
- Modern architectural style: white background, black type and primary buttons, hairline borders, colourful recognisable icons, strong grid. Touch targets ≥ 56 px on kiosk (≥ 44 pt), Back/Home always visible, visible loading states.
- Missing assets use labelled placeholders: "PLACEHOLDER – awaiting approved photo". No AI-generated venue photos. Logo is a placeholder until the team's handwritten logo is supplied.
- Icons are inline SVG components (no icon library on the allowed list).
- The kiosk camera is the **front** camera (`facingMode: 'user'`), because the iPad faces the guest.

## Data, identity and security
- All database access is server-side with the Supabase service-role key. RLS is enabled on every table with no anon policies.
- Atomic multi-step writes are Postgres functions (`create_booking`, `checkout_reservation`, `reset_demo`), executable only by `service_role`.
- Double-booking is prevented by an exclusion constraint on `(room_id, daterange(arrival, departure))` for non-cancelled stays.
- Booking IDs: `MOMO-XXXX-XXXX` from `23456789ABCDEFGHJKMNPQRSTUVWXYZ`, CSPRNG with rejection sampling.
- Booking QR tokens and room-link tokens: separate random 128-bit values, encoded as 32 lowercase hex characters (survives keyboard-wedge scanners and keyboard layouts). QR payloads contain no personal data.
- Seed booking IDs and tokens are derived with HMAC-SHA256 from `SESSION_SECRET`, so the printed QR sheet stays valid across Reset demo while no token is in git. **Rotating `SESSION_SECRET` invalidates the printed sheet and all sessions.**
- Sessions: `jose` HS256 cookies (`momo_kiosk` 15 min, `momo_staff` 8 h, `momo_book_conf` 1 h), httpOnly, SameSite=Lax, Secure on Vercel. Kiosk sessions are backed by revocable `guest_sessions` rows.
- Verification: booking QR, or email + booking ID. Typing a room number never grants access. Fallback lookup: 5 failures → 5-minute lockout per kiosk device and per booking ID (the 6th attempt is refused). QR lookups are not rate-limited (128-bit tokens are unguessable).
- Status values validated server-side: bookings `confirmed → checked_in → checked_out` or `cancelled`; requests/orders `pending → in_progress → completed` or `cancelled` (orders also `ready_for_pickup`). Status changes are compare-and-set.
- `checked_in` is set only after the keycard simulation succeeds. A retry after a lost response on the same kiosk session returns the same success.
- Startup refuses to run if `SESSION_SECRET` < 32 characters or equals `STAFF_PASSWORD`.
- Secrets never printed, logged, committed or sent to the browser; `npm run check-env` reports names only; `npm run check-bundle` scans `.next/static` before deploys.

## Demo data
- "Today" is the Asia/Kuala_Lumpur calendar date.
- Seed: 3 placeholder room types (Queen ×10, Twin ×6, Family Loft ×4), rooms 101–405, 12 bookings with dates relative to the reset day. Demo Guest A = confirmed arriving today; Demo Guest B = checked in with a MYR 28.00 demo room charge. Their real names/emails come from env at seed time and are never in git.
- Reset demo (staff, with confirmation) restores the seed set; it is the only sanctioned destructive operation.
- Automated tests run against the `momokiosk` Supabase project; test bookings use `@e2e.momo.test` emails and are removed in teardown. The final Playwright project runs Reset demo, so a full test run leaves the seed set.

## Infrastructure
- Supabase project `momokiosk`. Migrations live in `supabase/migrations/` and are applied through the Supabase MCP connection (user's choice); applied migrations are never edited.
- GitHub: `https://github.com/ahmoooon/momokiosk.git` (private), branch `main`; pushes to `main` auto-deploy on Vercel.
- Daily keep-alive: Vercel Cron → `/api/cron/keepalive`, protected by `Authorization: Bearer CRON_SECRET`.
- i18n: next-intl without locale URL prefixes; locale in the `NEXT_LOCALE` cookie; 16 locales (en source; ar right-to-left); missing keys fall back to English.

## M2 In-stay (2026-12-12)
- **Actions happen at the kiosk only.** Requests and reminders are made at the kiosk after a QR scan; the phone room page (`/room/<token>`) is read-only. User's choice.
- **Verify once per visit.** An in-stay scan (`purpose = instay`) keeps the guest signed in at the kiosk, shown as a top-bar chip "Room N · End session". The session is re-checked on every call (the stay must still be checked in) and ends with **End session**, **Home**, **Done**, idle reset or "Not you?".
- **Live updates by database pings.** Triggers on `service_requests`, `reminders` and `events` send an empty Realtime broadcast to `stay:<sha256(room token)>`, `staff` or `events`; the page then re-renders from the server. No data travels over Realtime, and the browser never holds a database key beyond the public anon key for subscribing. The room token is hashed so the topic name doesn't reveal it.
- **Safety refresh.** Realtime occasionally drops a ping (seen about 1 in 14 in testing), so live pages also refresh every 20 s while visible and when they become visible again. A missed update shows within 20 s; normally it shows in about 1 s.
- **Request rules.** Items: towels 1–4 (default 2), drinking water 1–6 (default 2), toiletries 1–4 (default 1), housekeeping (no quantity), maintenance and other (description required). Notes up to 300 characters, shown as plain text everywhere. At most 10 open requests per stay. Each request carries an idempotency key, so a double tap or a retry after a lost response creates one request.
- **Staff status changes are compare-and-set** (`update … where status = <the status the screen showed>`); a stale screen gets "This was updated elsewhere" and a refreshed list.
- **Events.** Staff add, edit and remove events; times are entered in Kuala Lumpur time. Registration links must be `https://` and are shown as a QR code (the kiosk never opens them). An event without an end time counts as two hours long. Removing an event removes guests' reminders for it, and the confirmation says how many.
- **Sample events.** Reset demo restores four labelled sample events (`is_sample`) and two seed requests; staff-made events survive a reset.
- **Reminders are not bookings.** "Remind me" saves the event to the guest's room page, once per event; the room page shows a banner for the next one ("starts in N min / N h").

## Design tokens (v4, approved 2026-12-12)
Direction: **colourful and chunky** (the approved mockup `momo-v4.html`). It replaced M1's "lobby wayfinding" look, which the user found too empty. Spec: `docs/superpowers/specs/2026-12-12-v4-redesign-design.md`.

Tokens live in `app/globals.css` (Tailwind `@theme`).

- Colour: cream `#FFF8EC` (ground), ink `#26302A`, butter `#FBCE81`, sage `#94A497`, peach `#F59B7E`, white `#FFFFFF`, muted ink `#4F5C53` (never on sage or peach). Text-safe status words on cream: danger `#A8432A`, ok `#3F5446`. Focus ring: ink, 4 px, offset 5 px.
- Status fills (always with a word): confirmed and pending butter; checked in and completed sage; checked out cream; cancelled peach; in progress white with a pulsing peach dot.
- Type: Bricolage Grotesque (display, 800, −0.03em; width 88 for the greeting) and Figtree (text 600, buttons 700) via `next/font`; system faces for CJK, Thai, Arabic, Tamil, Devanagari, Cyrillic. Kiosk sizes use `clamp()` on viewport width (820 and 1080 px screens).
- Shape: 3 px ink borders with hard ink shadows (slab 7, tile 5, button 6, small 4 px); radii slab/card 30, tile 24, button 22, input 16, pills round. Kiosk targets ≥ 56 px (primary buttons 76 px), staff and booking ≥ 44 px.
- Press-down: on touch the element sinks by its shadow at once and springs back over 140 ms. Hover lift only for a real mouse.
- Motion tokens: enter `cubic-bezier(.22,1,.36,1)`, move `(.32,.72,0,1)`, expo `(.19,1,.22,1)`, back `(.34,1.56,.64,1)`, press `(.25,.46,.45,.94)`; press .14 s, hover .15 s, menu .2 s, page .38/.3 s, sheet .38 s, card .34 s. Reduced motion stops every loop and turns slides into fades.
- Page changes: the incoming kiosk page slides in 60 px from the side of travel (CSS on mount, `NavLink`/`setNavDirection` + `KioskPage`). Browser view transitions were tried first and **crashed WebKit** when the page changed mid-transition, so they are not used.
- Start screen (`/kiosk`) replaces the Welcome language grid and the dashboard: photo hero, KL clock, greeting by KL time, spinning check-in sticker, Check in / Check out slabs, a ticker of real upcoming events (tap to pause), service tiles, "Coming soon" sheets for unbuilt services, photo credits. Languages open from the top pill (16 languages, 2 columns). Grain only on the start screen.
- Photos: six licensed Wikimedia Commons stand-ins in `public/photos/`, listed with author and licence in `lib/photos.ts`, the kiosk credits sheet and `/credits`. No AI-generated venue photos; the unlicensed bedroom photo from the mockup is not used.
- Staff: the calm version (no grain, sticker, ticker or entrances): pill tabs, white tables with a butter header, small-shadow buttons.

## Local food search radius (decided 2026-12-13, open to change)

**Decision:** the **Local food** results on Discover KL, and Ask MoMo's food searches, show only places **within 3 km of MoMo's**. Decided by the project lead for now; to be confirmed or changed after review.

- **Why:** without a limit, Google sometimes returned mamak places across all of KL, so the map zoomed far out and the nearest good options were hard to see. 3 km is about a 35–40 minute walk or a short Grab ride.
- **Before:** Google was asked to *prefer* places within 5 km but could return farther ones.
- **What still reaches farther:** typed searches (e.g. "nasi lemak") prefer 5 km with no cut-off; Malls, Cafés, Sights and Public transport stay within 5 km; Airports within 60 km.
- **Trade-off:** fewer results on a quiet night or with **Open now** ticked (it may show fewer than 10, or "Nothing found nearby"). A larger radius gives more choice but a wider, less useful map.
- **How to change it:** one number, `FOOD_RADIUS_M` in `lib/maps/categories.ts` (in metres; 3000 today). The unit test in `tests/unit/maps.test.ts` pins it, so change both. Options worth considering: 2 km (walkable only), 3 km (current), 5 km (matches the other categories).

## M5 Big Buns (2026-12-13)

- **Real menu.** The 70 items, descriptions and prices come from MoMo's published Big Buns menu (PDF, March 2026); the kiosk says so. 43 can be ordered; the 27 alcoholic drinks are listed but **counter-only** ("Order at the Big Buns counter (ID may be required)"). Staff can change any of it on the Menu tab; **Reset demo** restores the published menu, hours and promotion.
- **Photos.** The 14 dish photos are taken from the same menu PDF and credited "Photo: MoMo's menu" under each dish. Staff can only pick from these bundled photos (or none). No AI-generated photos.
- **Hours.** Daily 12:00–22:30 KL time, from MoMo's website; the lunch promotion is shown as published. Staff set hours and promotion on the Menu tab. Outside the hours the menu still browses but ordering is blocked with the opening time.
- **Prices as published, no service charge or tax added.** The menu's own note ("subject to service charge and the prevailing government taxes") is shown word for word, but no rates are published, so the demo charges the listed prices.
- **Who orders.** Anyone can browse and order **Pay and pick up** (demo payment). A verified, checked-in guest can also choose **room delivery** and **charge to room**. Room charges join the check-out balance; a cancelled order leaves it.
- **One transaction in Postgres** (`place_order`): prices come from the database (the kiosk sends only item IDs and quantities), hours, availability, counter-only and stay status are checked there, and an idempotency key makes a double tap one order. Basket limits: 10 of an item, 20 items.
- **Pickup numbers** count from 1 each Kuala Lumpur day, unique under concurrent orders (settings-row lock).
- **Sold out mid-order.** The order fails as a whole; the sold-out lines leave the basket and show under "Just sold out" on Review, and "Your demo payment was not taken" if the guest had paid.
- **Statuses.** Pending → In progress → Ready (pickup only) → Completed, or Cancelled before completion. Staff labels: Start, Ready, Delivered (room) / Collected (pickup), Cancel (asks first). Compare-and-set like requests.
- **Live.** New orders and menu changes ping the `staff` and `menu` Realtime topics (no data on the wire); the kiosk menu and the staff tabs re-render, with the 20 s safety refresh.
- **Add-to-basket animation.** Add turns straight into the − 1 + stepper (it pops in with a short sage flash; no in-between "Added" label, changed 2026-12-14 after the user found it confusing); a dot flies on an arc to the basket pill (scale and shadow peak mid-flight, 420 ms), and the pill pops when it lands. With reduced motion the count changes with no flight.

## M6 Malls (2026-12-14)

- **Where.** The Malls chip in Discover KL switches to malls mode (`/kiosk/discover?mode=malls`); no new start-screen tile. Mall page `/kiosk/malls/<placeId>`, store page `/kiosk/malls/<placeId>/stores/<placeId>`; Take Me There reuses the existing route screen.
- **Malls list.** Google Text Search for shopping malls within a 20 km rectangle, nearest first, 20 a page, Show more up to Google's 60. The server drops anything over 20 km straight line; the kiosk drops repeats. "Not every mall is listed" is always shown.
- **Two sources, labelled apart.** "Confirmed on Google Maps" only when Google's `containingPlaces` names the mall; "Listed in mall directory, as of <date>" only from a saved copy of the mall's own store list. Neither is ever inferred from the other. A Google store not inside a mall is listed under "Not inside a mall on Google Maps"; on a single mall's page, one within 300 m is "Near <mall>".
- **Matching.** A store matches a search only when its name contains the words searched, whole and in order (lower case, accents removed, `&` = "and", punctuation ignored). A directory entry joins the Google store whose name contains it; the longest entry wins and each joins once.
- **Mall directories (user's choice: Pavilion + TRX).** Only Pavilion Kuala Lumpur (`/shop/`, 402 stores on 14 Dec 2026) and The Exchange TRX (`/dine/directory/`, 346 stores) publish lists readable without a browser. They are saved as dated snapshots (`npm run import-malls` or the staff **Re-import** button). An import that finds fewer than 200 stores, or can't reach the site, fails and keeps the last snapshot. Reset demo leaves directories alone (reference data).
- **Re-import limits.** At most one Re-import per mall every 2 minutes; 15 s fetch timeout; the request names itself "MoMoAccessDemo".
- **Google cost per action.** Malls list: one Text Search per page. Brand search: one Text Search (Pro, for `containingPlaces`) plus at most 5 tiny place lookups for mall names. Mall page: one Place Details, one drive route, up to 5 photos. All through the existing per-device limit (60/min) and maps-unavailable handling.
- **Google down.** Brand search still shows directory listings with "Google Maps is unavailable right now, so these are directory listings only"; the mall list shows a Google Maps QR code.

## M7 Languages (2026-12-14)

- **16 languages, one cookie.** English plus ms, zh-Hans, zh-Hant, ja, ko, th, id, ar, fr, de, es, ta, hi, vi, ru. The choice lives in the `NEXT_LOCALE` cookie (no language in the URL). An unknown value means English. Missing keys fall back to English key by key.
- **Who wrote the translations (user's choice: free and fast).** Claude wrote all 15 files directly. `npm run check-messages` checks every file against English: same keys, same `{placeholders}`, valid plural and select forms for the language. Later changes to English go through `npm run translate` (Gemini free tier, changed strings only, validated, at most one request every 5 s).
- **Staff pages stay English.** `staff.*` keys are English-only and the validator rejects them in other files.
- **Menu and events (staff-entered text).** Shown in the guest's language by: (1) the translation cache, if the English text is unchanged (sha256 match); (2) the bundled translation in `messages/content/<locale>.json` for the seed menu, promo, photo credit and sample events; (3) one batched call to the backup Gemini model, 4 s limit, at most 10 calls per 10 minutes for the whole demo. If none answers in time, English is shown and a late answer still fills the cache. Dish names show the English name underneath; brand names stay English.
- **Right to left.** Arabic sets `<html dir="rtl">`; layouts use start/end spacing. Bare prices, fares and booking IDs sit in `dir="ltr"`; a currency inside an Arabic sentence is left to the browser's bidi rules.
- **Long text.** Start-screen tiles and check-in/out boxes must fit in every language on the iPad (tested). Where one word could not fit, the tile uses a shorter word in that language only: Tamil "உதவி" (Help) and "பயணம்" (Trips), Russian "Поездки" (Trips), and a shorter Tamil check-in/out hint.

## M8 Hardening (2026-12-15)

- **Error pages.** `app/kiosk/error.tsx` (translated, Try again + Back to start, inside the kiosk shell), `app/room/[token]/error.tsx` (translated, Try again) and `app/staff/error.tsx` (English). Next 16 passes `retry()` to error boundaries.
- **Test fault switch.** `lib/test-fault.ts`: a page throws only when the server runs with `MAPS_FAKE=1` (the Playwright server) and the `momo_fault` cookie names it (playground, big-buns, mall, inbox). Production never sets `MAPS_FAKE`, so the cookie does nothing there.
- **Outages.** Every live kiosk call shows "We couldn't connect…" and a way to try again: a Try again button on read screens (Discover, Ask, malls list, mall page, brand search, store, routes, airports), the same button on write flows (lookup, Send, Remind me, Pay). A failed Big Buns payment returns to Review. Ask shows Try again only for network/server errors. Retries are tap-driven only: nothing retries Google or Gemini on its own.
- **Offline banner.** `navigator.onLine` plus the online/offline events; a dark "No connection" line under the top bar. No offline mode (deviation 3).
- **Privacy.** Every guest action takes the stay from the server-side session; request bodies cannot name a reservation (unknown fields are dropped by the schemas). Room pages open only with their exact 128-bit token. Tested in `privacy.spec.ts`, with a positive control that the leak check does find B on B's own page.
- **Device settings at `/staff/device` (user's choice, option A).** Behind the staff login; guests cannot reach it. QR input (camera, scanner, both) is stored in this browser's `localStorage` (`momo.qrInput`) because it belongs to the physical iPad. Sound test unlocks Web Audio inside the tap. Full screen uses `requestFullscreen` (webkit fallback); where unsupported the page points to Home Screen + Guided Access.
- **Operating guide.** `docs/operating-guide.md`: iPad setup, Guided Access, hotspot backup, reset, where credentials live (names only), Google daily caps, a five-minute pre-show check and a troubleshooting table.

## M9 Notifications (2026-12-16)

- **Channels.** Telegram (bot, one-time 15-minute deep link from the room page), web push (VAPID) and email through Gmail SMTP (deviation 15).
- **Email.** Started at check-in by a row in the new `email_subscriptions` table holding the kiosk language (reservations have no language column, and existing tables stay unchanged). The row also makes the welcome email send once even if the check-in call repeats. Each email is the message plus the room page link; the subject is "MoMo's". Off until the Gmail credentials are set.
- **New tables only.** `telegram_link_tokens` (hashed, single use), `telegram_links`, `push_subscriptions`, `cron_keys`; all cascade from `reservations`, so Reset demo clears them.
- **Never blocking.** Sends run after the response (`after()`); every attempt is logged in `notification_log`; Telegram 403 removes the link and push 404/410 removes the subscription, with no retry.
- **Reminders.** `pg_cron` + `pg_net` call `/api/cron/reminders` each minute; the key lives only in the database. Reminders are claimed through `reminders.notified_at`, so each is sent once.
- **Language.** Each link or subscription keeps the language the guest used when turning it on; messages come from the same 16 locale files.
- **Manifests.** The kiosk manifest moved to `/kiosk.webmanifest`; each room page has its own (`/room/<token>/manifest.webmanifest`) so an iOS Home Screen app opens that guest's room, which iOS needs for web push.
- **Tests.** The Playwright server runs with `NOTIFY_FAKE=1`: nothing reaches Telegram or push services, rows are logged as `fake`.

## Walk-in guests (2026-12-19)

- **Book on the phone, not the kiosk.** A guest with no booking sees a "No booking?" card on the check-in screen with a QR to `/book`. They book on their own phone, then scan the booking QR at the kiosk. The kiosk still never creates bookings (brief rule kept, user's choice over full kiosk booking).

## MoMo's own photos (2026-12-22)

- **Start screen.** The hero cycles through five of MoMo's photos (6 s each, crossfade); the Big Buns and Playground tiles use MoMo's own photos. The skyline and burger stand-ins are removed, so the credits list only the four stand-ins still shown. MoMo's own photos need no credit, like the menu photos.

## Ask MoMo model order (2026-12-23)

- **Flash-Lite first.** `gemini-3.1-flash-lite` is now the primary model and `gemini-3.8-flash` the fallback. Production logs on 22 Dec showed Flash overloaded (503), out of free daily quota (429) or stalled past 20 s, while Flash-Lite answered in about 1 s. Staying on the free tier was the user's choice over a paid Claude or Gemini plan. Content translation stays on Flash-Lite.
- **Sample answers remembered.** An answer to a "Try asking" sample question, asked first and in the same language, is reused for 10 minutes (in memory, per server instance) to save free Gemini quota on showcase days. Typed questions, follow-ups, prepared hotel requests and could-not-answer replies are never reused. The answer keeps its original "checked at" time.
- **Past questions as chips (user decision 2026-12-23: shown automatically, no review).** This replaces the M4 call "never store questions". The text of a first typed question is saved with its language only (no device, no answer) in `ask_questions`, unless it has a digit, "@", "+" or a link, or is shorter than 8 or longer than 120 characters. Rows older than 30 days are deleted when new ones are saved. The 5 most-asked in the kiosk's language, asked at least twice, show after the fixed samples. Test runs (fake AI) never save. The on-screen notice now says common questions may be shown to other guests. Risk accepted by the user: an odd or rude question asked twice can appear on the kiosk.
