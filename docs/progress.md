# MoMo Access — progress

| Milestone | Status |
|---|---|
| M1 Core stay | done (2026-12-11), awaiting iPad test |
| M2 In-stay | done (2026-12-12), awaiting iPad test |
| M3 City | built 2026-12-13 on branch `m3-city`, all tests green; awaiting deploy and iPad test (`docs/milestones/M3-test-list.md`) |
| M4 Ask MoMo AI | deployed 2026-12-13 (d6f7299); test list `docs/milestones/M4-test-list.md`; hotel facts to fill in |
| M5 Big Buns | deployed 2026-12-14 (6ae31c0, Add-to-basket fix); test list `docs/milestones/M5-test-list.md` |
| M6 Malls | deployed 2026-12-14 (694ee5a); test list `docs/milestones/M6-test-list.md` |
| M7 Languages | not started |
| M8 Hardening | not started |
| M9 Notifications | not started |

## Deployment
- Vercel URL: https://momoaikiosk.vercel.app (production alias; per-deploy URLs change each push)
- Repo: https://github.com/ahmoooon/momokiosk (private), branch `main`

## Gemini model IDs
Looked up 2026-12-07 in the official docs (ai.google.dev/gemini-api/docs/models now redirects to https://aistudio.google.com/docs/models; free tier per https://aistudio.google.com/docs/pricing):

| Role | Model | Exact ID | Status | Free tier |
|---|---|---|---|---|
| Primary | Gemini 3.8 Flash | `gemini-3.8-flash` | Stable | Yes (Standard tier, free of charge) |
| Fallback | Gemini 3.1 Flash-Lite | `gemini-3.1-flash-lite` | Stable | Yes (Standard tier, free of charge) |

- Do NOT use `gemini-3.1-flash-lite-preview` (listed as shut down).
- Free-tier RPM/RPD/TPM for these models are not on the public rate-limits page; the per-project values are at https://aistudio.google.com/rate-limit (needs the user's login). Check before M4 sizing.

## M1 log
- 2026-12-07: design and plan approved; scaffold (Next.js 16.5) created.
- `npm run check-env`: M1, M4, M9 names all present; M3 missing `HOTEL_PLACE_ID`, `HOTEL_LAT`, `HOTEL_LNG` (expected — looked up and confirmed in M3).
- 2026-12-11: M1 complete. Check-out with balance and demo payment, keep-alive cron, client-bundle secret scan.

## M1 verification (2026-12-11, local, against the momokiosk database)
| Command | Result |
|---|---|
| `npm run build` | OK (Next.js 16.5, Turbopack) |
| `npm run lint` | OK, 0 problems |
| `npm run typecheck` | OK |
| `npx vitest run` | 66 passed (66) |
| `npx playwright test` | 48 passed (desktop, ipad WebKit 820×1180, kiosk-1080 Chromium 1080×1920, reset) |
| `npm run check-bundle` | No server secrets in client bundle (31 files scanned) |

After the full run the database holds exactly the 12 seed bookings (Reset demo runs last).

Manual test list: `docs/milestones/M1-test-list.md`.

## M2 log
- 2026-12-12: design (`docs/superpowers/specs/2026-12-12-m2-in-stay-design.md`) and plan approved. Requests and reminders at the kiosk only; the room page is read-only.
- Migrations `m2_schema` (instay sessions, event availability and sample flag, request idempotency key, Realtime ping triggers) and `m2_reset_demo` (sample events and seed requests).
- Built: in-stay verification with the guest chip; Hotel Services requests; live room page (requests, reminders, event banner, charges); The Playground with reminders and registration QR; staff request queue with live tab count; staff event management; Room information.
- Found and fixed during M2: the reservation status labels had been dropped from `common.status` (staff Reservations table showed raw keys); the M1 dashboard test still expected every tile disabled.

## M2 verification (2026-12-12, local, against the momokiosk database)
| Command | Result |
|---|---|
| `npm run lint` | OK, 0 problems |
| `npm run typecheck` | OK |
| `npm test` | 90 passed (90), 19 files |
| `npm run build` | OK (Next.js 16.5) |
| `npm run check-bundle` | No server secrets in client bundle (41 files scanned) |
| `npm run check-realtime` | realtime OK (2 pings) |
| `npx playwright test` | 82 passed (desktop 20, ipad WebKit 820×1180 50, kiosk-1080 11, reset 1) |

After the full run the database holds the 12 seed bookings, 4 sample events, 2 seed requests and no reminders.

Manual test list: `docs/milestones/M2-test-list.md`.

## v4 redesign log
- 2026-12-12: the user found the M1 look too empty and approved the colourful v4 mockup for the whole app before M3 (spec `docs/superpowers/specs/2026-12-12-v4-redesign-design.md`, plan `docs/superpowers/plans/2026-12-12-v4-redesign.md`).
- Built: v4 tokens and fonts; licensed stand-in photos with credits (kiosk sheet and `/credits`); the kiosk start screen (merges Welcome and the dashboard); round top bar and language menu; scan card and booking card; Hotel help, The Playground, Room information; phone room page; staff; booking site.
- Found and fixed: browser view transitions crashed WebKit when the page changed mid-transition (replaced by a CSS slide-in); the start-screen language menu was clipped by the photo hero.

## v4 verification (2026-12-12, local, against the momokiosk database)
| Command | Result |
|---|---|
| `npm run lint` | OK, 0 problems |
| `npm run typecheck` | OK |
| `npm test` | 120 passed (120), 23 files |
| `npm run build` | OK (Next.js 16.5) |
| `npm run check-bundle` | No server secrets in client bundle (48 files scanned) |
| `npx playwright test` | 99 passed (desktop 21, ipad WebKit 820×1180 60, kiosk-1080 17, reset 1) |

Manual test list: `docs/milestones/v4-test-list.md`.

## Known limitations (M2)
- Live updates normally arrive in about a second. Realtime occasionally drops a ping; the page then catches up within 20 seconds (safety refresh).
- Event photos are labelled placeholders; the four sample events are labelled "Sample".
- Registration links open on the guest's phone via QR; the kiosk never opens external sites.

## Known limitations (M1)
- Running `npx playwright test` ends with Reset demo on the shared `momokiosk` database, so it wipes hand-made bookings. Do not run it during a demo.
- On iPad home-screen apps, Safari may ask for camera permission again after the app is closed. The scanner and the email + booking ID form remain available.
- Logo, room photos, room-type copy and rates are labelled placeholders.
- Payments are a demo only (always succeed, no card data).
- The keycard is simulated (no NFC).
- `HOTEL_PLACE_ID`, `HOTEL_LAT`, `HOTEL_LNG` set by the user on 2026-12-13 (local and Vercel).

## What the user supplies next
- The team's handwritten logo, approved photos, the real room types, rates and descriptions (any time; placeholders until then).
- M2 needed nothing new. Real Playground events can be added in `/staff` → Events at any time (the samples can be edited or removed).
- Before M4: check the Gemini free-tier limits at https://aistudio.google.com/rate-limit.

## M3 research: Grab deep links (2026-12-13)
- Grab's developer portal (https://developer.grab.com/docs/) lists only the Farefeed API under Rides; it documents no passenger deep link that prefills pickup or drop-off.
- `grab://open?screenType=BOOKING&dropOffLatitude=…` appears only in unofficial code (https://github.com/Sp4ck0/phamlab-website/pull/326), undocumented.
- Result: unsupported officially. M3 uses the brief's fallback: official link, the destination written out, step-by-step instructions, separate App Store and Google Play QR codes. Never auto-book.

## M3 verification (2026-12-13, one call each)

- Hotel (confirmed by the user): MoMo's Kuala Lumpur, 316 Jalan Tuanku Abdul Rahman, Chow Kit, 50100 Kuala Lumpur. Place ID `ChIJD28Z7k9JzDERoNpbPCQ3Iwo`, 3.1604674, 101.6969144.
- Airports (confirmed): KLIA T1 `ChIJw_aELYe_zTERW_kdoxnF2zE` (2.75427, 101.70466); KLIA T2 `ChIJd15z4ZW_zTERZcqP9BDPhvo` (2.74471, 101.68521); Subang, Sultan Abdul Aziz Shah Airport `ChIJr03Y-mlOzDERlMh7TQEFEvM` (3.12816, 101.55232). Google files the KLIA picks as the terminal rail stations inside each terminal.
- KL transit: covered. Hotel to KLIA T1: walk, KL Monorail, walk, KLIA Ekspres; 72 min, 63 km.
- Cycling: Routes API returns no bicycle route hotel to KLCC, so there is no Cycle tab (brief: "cycling only if supported").

## M3 build (2026-12-13)

- Screens: `/kiosk/discover` (map, chips, search, open now, numbered cards and pins), `/kiosk/discover/[placeId]` (Take Me There: walk, drive, public transport; directions QR + link + address), `/kiosk/rides` (KLIA T1/T2/Subang, live drive and train routes, Grab guidance). The Discover KL and Rides start-screen tiles are links now; Big Buns and Ask MoMo stay Coming soon.
- Google is called only from `lib/maps/google.ts` (server key). `MAPS_FAKE=1` answers from `tests/fixtures/maps/`; Playwright starts its server that way and every maps spec checks `/api/maps/health` first. `check-bundle` fails if `MAPS_FAKE` reaches the client.
- Maps API calls are capped at 60 per kiosk device per minute (`register_rate_hit`, migration 0007, applied to Supabase 2026-12-13). The first version reused the lookup lockout, which never resets by time, and blocked a kiosk after 60 calls in total; fixed the same day.
- The kiosk keeps maps answers (search results, places, routes) in memory for 10 minutes, so switching chips, modes and airports back and forth asks once. The map and Google's script load only on map screens. Routes use Google's basic (non-traffic-aware) routing to stay on the larger free tier.
- Verification: lint, typecheck, vitest 139/139, Playwright 130/130, production build, bundle check clean.

## M4 research: Gemini model IDs (2026-12-13)

- Source: official Gemini models page (https://ai.google.dev/gemini-api/docs/models, now redirecting to https://aistudio.google.com/docs/models).
- Primary, Gemini 3.8 Flash: `gemini-3.8-flash` (stable). Fallback, Gemini 3.1 Flash-Lite: `gemini-3.1-flash-lite` (stable). Not to be confused with `gemini-3.1-flash-lite-preview`, which is shut down.
- Checked with our key (model metadata only, no generation): both return 200, support `generateContent`, 1,048,576 input / 65,536 output tokens.
- Free-tier rate limits for these two models are not on the public rate-limits page; they are shown per project in AI Studio.

## M4 live run (2026-12-13): blocked

- Branch `m4-ask`: lint, typecheck, 166 unit tests, 149 Playwright tests (Gemini and Maps faked), build and check-bundle all pass.
- Live run of the 5 test questions on `gemini-3.8-flash`, once each: all 5 failed before any answer. Google returned
  `402 RESOURCE_EXHAUSTED: Your prepayment credits are depleted` for the first call each time. The key belongs to an AI Studio
  project on prepaid billing, not the free tier. Stop condition 4; not merged or deployed.
- No retry or fallback calls were made (402 is not treated as "busy"), so the run made 5 Gemini calls in total.
- Guests currently see the generic server error for this case (with the "Search the map instead" link). Possible follow-up:
  answer 402 as `ai_busy` too.

## M4 live runs with the new key (2026-12-13)

- Run 1, all 5 questions once: towels and chicken rice passed; mamak, Prada and KLIA gave the fallback reply. 27–93 s each.
- Added per-call diagnostics (finish reason, token counts, tool names; no guest text) and asked only the 3 failures once more:
  - Mamak: passed (3 places, walking route).
  - KLIA at 5 am: drive route, 54 min. Primary got 503 then 429 "exceeded your current quota"; fallback `gemini-3.1-flash-lite` answered.
  - Prada: `finish=MAX_TOKENS` after 572 thinking tokens with `maxOutputTokens` 600, so no function call: the cause of the fallback reply.
- Fix: `thinkingLevel: LOW` for `gemini-3.8-flash` only (`modelConfig`), and `maxOutputTokens` 2048. Not yet re-run live.
- Concerns: replies take about a minute; the primary model's free quota ran out after about 10 calls in a few minutes.

## M4 final live run (2026-12-13): 5 of 5 pass

| Question | Time | Answer |
|---|---|---|
| Nearest mamak open now | 33 s | 5 open places, nearest Restoran Kudu Abdul 55 m |
| Malls with Prada | 7 s | Suria KLCC, Pavilion, The Exchange TRX (3 cards) |
| KLIA at 5 am | 12 s | Drive route 54 min; mentions public transport and the Rides screen |
| Two towels | 8 s | Draft: towels × 2, confirm on screen |
| Nearest chicken rice | 7 s | The Chicken Rice Shop, Quill City Mall, 403 m (5 cards) |

- Only the first call reached `gemini-3.8-flash` (LOW thinking: 38 thought tokens, against 138 before). Every later call got
  429 "exceeded your current quota" on the primary twice, then `gemini-3.1-flash-lite` answered.
- So the free primary quota is very small; in practice the fallback model answers most questions. Each question also spends
  two refused primary calls and a 1.5 s wait before falling back.

## M5 build (2026-12-13)

- Migration `20261213000008_m5_big_buns` (applied to Supabase as `m5_big_buns`, checked against the file): menu columns, `big_buns_settings`, `place_order`, the `menu` ping, and Reset demo restoring the menu, hours, promotion and pickup counter.
- Kiosk: `/kiosk/big-buns` (the start-screen tile is a link now): browse without sign-in, basket pill in the top bar with the fly-to-basket animation, Review → Pay and pick up or "I'm staying at MoMo's" → room delivery or pickup → pay now or charge to room → Done with a pickup number or "On its way to Room N".
- Staff: **Orders** tab (live queue, next-step buttons, cancel with confirmation, today's finished orders folded away) and **Menu** tab (hours and promotion, Sold out / Available switch, add, edit, remove, photo picker).
- Kiosk ordering is rate-limited to 10 orders per device per 10 minutes.
- Tests touch the shared database safely: test kiosks use the device range `00000000-0000-4000-8e2e-…` and teardown removes their orders; specs save the live Big Buns settings and the edited menu item and put them back exactly. After the full run: 70 items, none sold out, Classic Beef RM 25, hours 12:00–22:30, no test orders.
- Verification: lint clean, typecheck clean, vitest 232/232, production build, bundle check clean, Playwright 191/191 (desktop, iPad, kiosk-1080 and reset projects).
- Note: during planning `npx tsx` once downloaded `tsx` into the npm cache (outside the project). Scripts now run `.ts` with plain `node` instead.

## M6 build (2026-12-14)

- Facts checked (one call each): Pavilion Kuala Lumpur `ChIJm1A1iSw2zDERtJ-nsFBslu0`, The Exchange TRX `ChIJP3e35y82zDERtMlTjdDsXTg`, Suria KLCC `ChIJH5xmLdE3zDERKa4a_IywVck`. Text Search "Prada" returns `containingPlaces` (IDs only) for stores inside Pavilion, TRX and Suria KLCC.
- Migration `20261214000009_m6_malls` (applied to Supabase as `m6_malls`): `mall_directories`, `mall_directory_stores`, `replace_mall_directory`, `record_mall_import_error`. Server-only, RLS on.
- First directory import (`npm run import-malls`, 14 Dec 2026 KL time): **Pavilion 402 stores**, **The Exchange TRX 346 stores**.
- Kiosk: Malls chip → malls mode in Discover KL (20 km, Show more up to 60, open now, brand search), mall page (photos, week hours, straight-line and road distance, directory with QR, store search), store page. Staff: **Malls** tab with Re-import (asks first; one per mall per 2 minutes).
- Tests never call Google or the mall websites: fake Google fixtures plus two test-only directory sources reading fixture HTML (`MAPS_FAKE=1`).
- Verification: lint clean, typecheck clean, vitest 255/255, production build, bundle check clean (68 files). Playwright full run on the merged tree: 227/229, the 2 failures in untouched M5/playground specs under load (staff-orders live update 5 s timeout; playground "Full" matched a parallel test's event), both 12/12 when re-run; an earlier full run was 226/227 with a different load-timing failure (design-system settle time). Every M6 test passed in both runs. After the runs: no `e2e-` directories left, Pavilion 402 / TRX 346 intact.
- Deployed 2026-12-14: production `dpl_EYK6XYhwiVrwGwgm2t3r31USpEfE` (694ee5a) READY. `/kiosk/discover?mode=malls` and the Pavilion mall page answer 200; `/staff/malls` redirects to the staff login.
- Live smoke (one Text Search): `/api/malls/brand?q=prada&mall=<Pavilion>` → Google ok; "Prada Malaysia Kuala Lumpur Pavilion" inside Pavilion + directory "Prada", Lot 2.22.00 & 3.24.00, Level 2 & 3, Couture Pavilion; "Prada Beauty Pavilion Kuala Lumpur" inside + directory "Prada Beauty", Lot 3.01.01, Level 3, Fashion Avenue. Pavilion 2.2 km straight line from MoMo's.

## M7 build (2026-12-14)

- 15 translation files (`messages/<locale>.json`) for ms, zh-Hans, zh-Hant, ja, ko, th, id, ar, fr, de, es, ta, hi, vi, ru, written by Claude (deviation #14). `npm run check-messages`: every file 0 missing, 0 extra, 0 errors. Staff (`staff.*`) stays English.
- Bundled translations of the published menu, promotion, photo credit and sample events in `messages/content/<locale>.json` (103 texts each; drink brand names kept in English).
- Staff-entered menu and event text not covered by the bundle: one batched Gemini call (backup model), cached in `translations_cache` by text hash, 4 s limit, 10 calls per 10 minutes for the whole demo. Test runs store fake translations as `fake:<locale>` and teardown removes them.
- `npm run translate` (Gemini, changed strings only) for later changes to English; `messages/.translate-state.json` marks today's files as current.
- Lint rule: no hard-coded text in kiosk components.
- Arabic: right to left throughout; bare prices, fares and booking IDs isolated left to right. Start screen fits in all 16 languages on the iPad (shorter Tamil and Russian tile words). Staff pages now always English, even when the browser chose another language for the kiosk.
- Verification: lint clean, typecheck clean, vitest 312/312, production build, bundle check clean (68 files). Playwright full run: 251/256 first time; the 5 failures were 4 older tests written before the Arabic file existed (they set Arabic then looked for English labels; fixed, 13/13 and 5/5) and the known playground "Full" flake from M6 (passes on its own).

## M8 build (2026-12-15)

- Error pages: kiosk (translated, Try again + Back to start), room page (translated) and staff (English). A test-only fault cookie, honoured only on the `MAPS_FAKE=1` test server, exercises them.
- Outages: Try again added to Ask MoMo, Discover search, the malls list and mall brand search; mall and store pages now say "We couldn't connect" on a network failure. Offline banner in the kiosk shell. `outage.spec.ts` cuts the network on 12 live calls and checks the retry path succeeds.
- Privacy: `privacy.spec.ts` (room A vs room B across session, requests, reminders, orders, room page, checkout bill; exact-token room pages; checked out elsewhere; no session). Behaviour was already correct; the tests pin it.
- Idle: new test for idle in the middle of a signed-in Arabic visit (session ended, language back to English).
- `/staff/device` (new Device tab): QR input camera/scanner/both for this iPad, sound test, full screen or the Guided Access hint.
- Docs: `docs/operating-guide.md`, `docs/milestones/M8-test-list.md` (mapped to the 12 lines of spec §08), deviation 3 note, M8 decisions.
- Verification: lint clean, typecheck clean, vitest 319/319, check-messages clean, production build, bundle check clean (72 files). Playwright full run 285/285 (11.2 min).

## M9 build (2026-12-16)

- Notifications by Telegram and web push for checked-in guests; no email (deviation 15). Turned on from the room page: a one-time Telegram link (button and QR, 15 minutes) or "Turn on notifications"; iPhone/iPad show the Add to Home Screen steps first.
- Sent on staff request and Big Buns order status changes, and for saved events starting within the hour (pg_cron every minute, each reminder once). Every send is logged in `notification_log`; a blocked bot or expired subscription is removed.
- Check-out and Reset demo remove the stay's links and subscriptions. `/stop` in Telegram, or Turn off on the room page, stops updates.
- Each room page has its own app manifest; the kiosk manifest moved to `/kiosk.webmanifest`.
- `npm run telegram-webhook` points the bot at production (prints yes/no). Docs: operating guide §10, `docs/milestones/M9-test-list.md`, deviation 15, M9 decisions.
- Verification: lint clean, typecheck clean, vitest 323/323, check-messages clean, production build, bundle check clean (73 files). Playwright full run 298/299 (12.1 min); the one failure was a navigation race in the new manifest test, fixed and re-run 3 times green (push.spec 5/5).

## M9 email (2026-12-16)

- Email through a Gmail account (SMTP, `nodemailer`, user-approved; deviation 15 updated). Welcome email at check-in with the room page link (brief trigger 1), then request, order and reminder updates, in the kiosk language; stops at check-out and reset.
- New table `email_subscriptions` (migration `m9_email`). Email stays off until `GMAIL_USER` and `GMAIL_APP_PASSWORD` are set.
- Verification: lint, typecheck, vitest 324/324, check-messages, build, bundle check clean (73 files); Playwright full run 301/301 (15.2 min).

