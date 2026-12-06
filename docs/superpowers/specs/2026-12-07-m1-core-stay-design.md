# MoMo Access — Milestone 1 (Core stay) design

Date: 2026-12-07 · Status: draft for approval · Source of truth: `docs/implementation-prompt.md` (the brief). Where this doc and the brief disagree, the brief wins.

## 1. Intent

A university showcase demo of a hotel kiosk ecosystem for MoMo's Kuala Lumpur. M1 delivers the "core stay" journey end to end on real infrastructure:

guest books on `/book` (laptop) → finds the booking on `/kiosk` (iPad) by QR or email + booking ID → confirms → audible keycard simulation → room number + room link → later checks out (fake payment if a balance is owed) → staff see every status change on `/staff`.

It must be reliable on the day, honest (nothing fabricated is shown as real), and deployed at the end of the milestone so the user can test on the iPad.

## 2. Goals, non-goals, anti-goals

**Goals (M1 acceptance, from the brief)**
- A booking made on `/book` on a laptop is found on `/kiosk` on the iPad by QR *and* by email + booking ID; keycard simulation beeps and shows progress; `/staff` shows `checked_in`; check-out sets `checked_out`; the record survives refreshing both browsers.
- Booking IDs match `^MOMO-[2-9A-HJKMNP-Z]{4}-[2-9A-HJKMNP-Z]{4}$`; the QR payload contains no name or email.
- 6 failed fallback lookups trigger the lockout; a duplicate check-out is rejected.
- `npm run build`, `npm run lint`, `npx tsc --noEmit`, Vitest and Playwright pass; deployed to Vercel; `docs/milestones/M1-test-list.md` and `docs/progress.md` written.

**Non-goals for M1** (later milestones): hotel services, room inbox contents/realtime (M2), maps/places/routes (M3), Gemini (M4), Big Buns ordering UI (M5), malls (M6), the 15 non-English translations (M7), device settings page (M8), notifications (M9).

**Anti-goals (failure even if it "works")**
- Any fabricated live data, or AI-generated venue photos.
- A server secret in a client bundle, in git, or in logs.
- A status changing when the keycard step failed.
- Typing a room number granting access to anything.
- Hard-coded user-facing strings in components.
- A booking created on the kiosk.

## 3. Constraints

- Stack fixed by the brief: Next.js App Router + TypeScript, Supabase (Postgres; Realtime/pg_cron later), Vercel Hobby, Vitest, Playwright. USD 0.
- Allowed dependencies only (brief list). Packages pulled in by `create-next-app` itself (e.g. `@tailwindcss/postcss`, `eslint-config-next`) and required peer deps of allowed packages (e.g. `@zxing/library` for `@zxing/browser`) are treated as part of the allowed package — recorded in `docs/decisions.md`.
- Main device iPad Air 11" (M2), iPadOS 18, Safari, portrait 820×1180, home-screen app. Must also work at 1080×1920 portrait in Chrome with no code change.
- `.env.local` exists with all 25 names set; never read out, printed, overwritten or committed.
- Supabase project: `momokiosk` (ref `lricosuymuwhhuudmbqo`), confirmed to match `NEXT_PUBLIC_SUPABASE_URL`.
- GitHub remote: `https://github.com/ahmoooon/momokiosk.git` (private). Local branch is `master` → rename to `main` before the first push.
- Node 24.18 / npm 11 available. `gh` not installed. Supabase CLI not installed.

## 4. Approaches

**Chosen: server-only data access.** All database reads/writes go through Next.js route handlers (`app/api/*`) and server components using the Supabase service-role key (server-only module). Row-level security is enabled on every table with *no* policies for `anon`/`authenticated`, so the public anon key can read nothing. Guest and staff sessions are signed, httpOnly cookies (`jose`, HS256, `SESSION_SECRET`), backed by rows in `guest_sessions` so they can be revoked. Multi-step writes that must be atomic are Postgres functions (`create_booking`, `checkout_reservation`, `reset_demo`) callable only by the service role.

Rejected:
- *Browser → Supabase directly with RLS policies.* The verification rules (lockouts, "room number never grants access", status transitions, keycard-then-status) are much harder to make airtight as RLS policies than as server code. M2's realtime inbox will need a narrowly scoped read path; that is designed in M2.
- *Supabase Auth anonymous users for guest sessions.* Adds an account concept the brief doesn't need; `jose` + a sessions table is simpler and is on the allowed list.

**Schema delivery (user's decision): option A.** Migration files live in `supabase/migrations/` and are applied to `momokiosk` through the Supabase MCP connection (`apply_migration`), which records them in Supabase's migration history. Applied migrations are never edited; changes go in new files.

## 5. Decisions made in conversation

User decided:
- Migrations applied via the Supabase MCP connection (above).
- GitHub repo URL (above).

Proposed by me, accepted without change (user may still correct while reading):
- All 8 dashboard tiles visible from M1; tiles for later milestones are disabled and labelled "Available soon".
- Check-in success links to a minimal `/room/[token]` page (stay details only); M2 turns it into the inbox.
- Demo Guest A: `confirmed`, arriving today (check-in walkthrough). Demo Guest B: `checked_in` with a small demo room charge (check-out + fake payment walkthrough).
- Automated tests run against `momokiosk`; they clean up only their own records.
- Spec documents in `docs/` are committed to the private repo.

## 6. Design

### 6.1 Runtime shape

```
Browser (book / kiosk / room / staff)
   │  fetch JSON, httpOnly session cookies
   ▼
Next.js on Vercel ── app/api/* route handlers (zod-validated) ── lib/db (service role, server-only)
   │                                                               │
   └── server components read via lib/db ──────────────────────────┴──► Supabase Postgres (RLS on, no anon policies)
Vercel Cron (daily) ──► /api/cron/keepalive (Bearer CRON_SECRET)
```

- All "today" logic uses the `Asia/Kuala_Lumpur` calendar date (`lib/time.ts`). Stay dates are stored as `date`; arrival inclusive, departure exclusive.
- `instrumentation.ts` `register()` runs the startup check: if `SESSION_SECRET` is shorter than 32 characters or equals `STAFF_PASSWORD`, throw an error that names the variable(s) and the rule, never values. `lib/env.ts` parses the M1 server env with zod lazily on first use and reports missing *names* only.

### 6.2 Identifiers and tokens (`lib/ids/`)

- **Booking ID**: `MOMO-XXXX-XXXX`, 8 chars from `23456789ABCDEFGHJKMNPQRSTUVWXYZ` (31 chars) using `crypto.getRandomValues` with rejection sampling (no modulo bias). Collision on insert (unique violation) → regenerate and retry (max 5).
- **Booking QR token**: 128 bits from the CSPRNG, encoded as **32 lowercase hex chars**. QR payload is exactly that string. Hex is chosen because keyboard-wedge barcode scanners and non-US keyboard layouts can mangle case and punctuation; hex survives both, and input is lower-cased before lookup.
- **Room link token**: separate 128-bit hex token, created when check-in completes. Room QR encodes `${APP_BASE_URL}/room/<token>`.
- **Seed tokens are deterministic but secret**: for seed bookings, booking ID and QR token are derived as `HMAC-SHA256(SESSION_SECRET, "seed:<n>:<field>")` mapped into the alphabet / hex. This keeps a printed QR sheet valid across every Reset demo, without any token appearing in git. (Rotating `SESSION_SECRET` invalidates the printed sheet; documented in `docs/decisions.md`.)
- Booking ID input normalisation: uppercase, strip spaces/dashes, re-insert dashes; email compared case-insensitively after trim.

### 6.3 Data model (migration `0001_core_schema.sql`)

Every table: `id uuid primary key default gen_random_uuid()`, `created_at timestamptz not null default now()`, `updated_at timestamptz not null default now()`, maintained by one shared `set_updated_at()` trigger. RLS enabled on all; no policies. Extension `btree_gist` enabled. Money is `numeric(10,2)` in MYR.

| Table | Key columns (beyond id/timestamps) |
|---|---|
| `room_types` | `code text unique`, `name`, `description`, `capacity int`, `demo_rate_myr`, `amenities text[]`, `photo_url text null`, `sort_order int` |
| `rooms` | `number text unique`, `floor int`, `room_type_id → room_types` |
| `reservations` | `booking_id text unique`, `qr_token text unique`, `room_token text unique null`, `guest_name`, `guest_email`, `guests int`, `room_type_id`, `room_id → rooms not null`, `arrival date`, `departure date` (check `departure > arrival`), `status text` (check in `confirmed, checked_in, checked_out, cancelled`), `room_total_myr`, `checked_in_at`, `checked_out_at`, `cancelled_at`, `checkin_session_id uuid null`, `is_seed bool default false`. **Exclusion constraint**: `exclude using gist (room_id with =, daterange(arrival, departure, '[)') with &&) where (status <> 'cancelled')` — the database itself refuses double-booking. |
| `guest_sessions` | `reservation_id → reservations on delete cascade`, `kind text` (check `kiosk`), `purpose text` (check `checkin, checkout`), `device_id text`, `expires_at`, `revoked_at null`, `last_seen_at` |
| `service_requests` | `reservation_id` (cascade), `category` (check `towels, water, toiletries, housekeeping, maintenance, other`), `quantity int null`, `notes text null`, `status` (check `pending, in_progress, completed, cancelled`) |
| `menu_items` | `category`, `name`, `description`, `price_myr`, `dietary text[]`, `available bool`, `photo_url null`, `sort_order` |
| `orders` | `order_number text unique`, `reservation_id null` (cascade), `payment text` (check `pay_now, room_charge`), `fulfilment text` (check `room, pickup`), `status` (check `pending, in_progress, ready_for_pickup, completed, cancelled`), `total_myr`, `paid_at null` |
| `order_items` | `order_id` (cascade), `menu_item_id null`, `name_snapshot`, `unit_price_myr`, `quantity int` |
| `events` | `title`, `description`, `venue`, `starts_at`, `ends_at null`, `capacity int null`, `fee_myr null`, `requirements text null`, `registration_url text null`, `photo_url null` |
| `reminders` | `reservation_id` (cascade), `event_id` (cascade), `notified_at null`, unique (`reservation_id`, `event_id`) |
| `rate_limits` | `key text unique`, `failures int`, `locked_until timestamptz null` |
| `notification_log` | `reservation_id null` (set null), `channel`, `trigger`, `status`, `error text null` |
| `translations_cache` | `source_table`, `source_id uuid`, `field`, `locale`, `text`, `source_hash`, unique (`source_table, source_id, field, locale`) |

`telegram_links` is **not** created in M1 (brief: added in M9 by a new migration). Tables for later milestones are created now with the columns above so M2/M5 don't need schema redesigns; their details may grow via new migrations.

**Status validation.** CHECK constraints guard values. Transitions are enforced server-side in `lib/db/status.ts` (allowed-transition map, unit-tested) and applied with compare-and-set updates (`… where id = $1 and status = 'confirmed' returning *`); zero rows ⇒ the transition is rejected with a specific reason.

**Postgres functions (migration `0002_functions.sql`)**, `security definer`, `execute` revoked from `public, anon, authenticated`, granted to `service_role`:
- `create_booking(room_type_id, arrival, departure, guests, guest_name, guest_email, booking_id, qr_token, room_total)` → loops over rooms of that type in number order, tries the insert, catches `exclusion_violation` and moves on; returns the reservation or `no_availability`.
- `checkout_reservation(reservation_id, session_id, paid bool)` → in one transaction: require `status = 'checked_in'`; compute balance; if balance > 0 require `paid`; mark unpaid room-charge orders `paid_at = now()`; set `checked_out`, `checked_out_at`; revoke the session. Returns `already_checked_out` / `not_checked_in` / `payment_required` / ok.
- `reset_demo(seed jsonb)` → in one transaction: delete all rows from `reservations` (cascades sessions, requests, orders, reminders), `rate_limits`, `notification_log`; upsert `room_types` and `rooms` from the seed; insert the seed reservations and orders. `translations_cache`, `events` and `menu_items` are left alone in M1 (empty). This is the only sanctioned destructive SQL.

### 6.4 Availability and room assignment

- Availability for a date range = per room type, count rooms with no overlapping non-cancelled reservation. Shown on `/book` as "N rooms left" (or "Sold out").
- Validation (zod + server): arrival ≥ today (KL); departure > arrival; max 14 nights; arrival within 365 days; guests 1…type capacity; name 1–80 chars; valid email. *(Limits are my call.)*
- The room is assigned at booking time by `create_booking`; the exclusion constraint closes the race between two people booking the last room.
- `room_total_myr = demo_rate × nights`, paid by the fake payment at booking. The **check-out balance** is only unpaid `room_charge` orders (Big Buns in M5; Demo Guest B in seed).

### 6.5 Sessions, verification and lockout

- **Kiosk device ID**: random UUID in `localStorage` (`momo.deviceId`), sent as header `x-kiosk-device` on kiosk API calls. Used for rate limiting only, never for access.
- **Verification** (`POST /api/kiosk/lookup`): body `{ purpose: 'checkin'|'checkout', method: 'qr', token }` or `{ purpose, method: 'manual', email, bookingId }`. On a match, the server creates a `guest_sessions` row (15-minute absolute expiry) and sets cookie `momo_kiosk` = JWT `{ sid }` (httpOnly, Secure, SameSite=Lax, path `/`). Every kiosk API call re-checks the row (exists, not revoked, not expired) and the reservation it points to. The response carries only what the screen needs (first name, dates, room type, nights, status) — room number is revealed only after the keycard step.
- **Lockout (manual method only)**: keys `lookup:device:<deviceId>` and `lookup:booking:<normalisedId>` (the latter only when the ID is well-formed). Before the lookup: if either key has `locked_until > now()` → 429 `locked` with seconds remaining. On failure: increment both; when a key reaches 5 failures set `locked_until = now() + 5 min` and reset its count. On success: clear both. So attempts 1–5 fail normally, attempt 6 is refused with the lockout message (matches "6 failed lookups trigger the lockout"). Implemented as a pure decision function (unit-tested) + an upsert. QR lookups are not rate-limited (128-bit tokens are unguessable) — *my call*.
- **Staff**: `/staff/login` posts the password; server compares with `STAFF_PASSWORD` in constant time and sets `momo_staff` JWT (8 h). Middleware (or `proxy.ts`, whichever the scaffolded Next.js version uses) guards `/staff/*` except the login page and `/api/staff/*`. No login throttling in M1 (not in the brief).
- **Session end**: check-out completion revokes the session in the same transaction; idle reset, Home, and the final "Done" button call `DELETE /api/kiosk/session` (revoke + clear cookie). Reservations are never deleted.

### 6.6 Check-in rules

Given a verified reservation and KL today:

| State | Result |
|---|---|
| unknown QR / no match | "We couldn't find that booking" (+ lockout counting for manual) |
| `cancelled` | "This booking was cancelled — please see reception" |
| `checked_in` | "This booking is already checked in — please see reception for a new key" |
| `checked_out` | "This stay has already ended" |
| `confirmed`, arrival > today | "Your arrival is on {date} — check-in opens that day" |
| `confirmed`, departure ≤ today | "This booking's dates have passed — please see reception" |
| `confirmed`, arrival ≤ today < departure | proceed |

**Keycard step and status change.** The client plays: "Place your card on the reader" → *Simulate Scan* → detection beep → encoding progress bar (~3 s) → `POST /api/kiosk/checkin`. Only if that returns OK: double beep → "Keycard Ready" → room number + room link/QR. The server does a compare-and-set `confirmed → checked_in`, sets `checked_in_at`, `checkin_session_id`, generates `room_token`. On network failure or non-OK, the client shows "Couldn't finish encoding" with Retry / Cancel, and the status is unchanged. **Idempotent retry:** if the reservation is already `checked_in` *and* `checkin_session_id` equals the caller's session, the server returns the same success payload (covers "it succeeded but the response was lost").

### 6.7 Check-out

Verify (QR or email + booking ID, `purpose: 'checkout'`) → `GET /api/kiosk/checkout` returns stay summary + balance line items → if balance > 0 show `FakePayment` → `POST /api/kiosk/checkout { paid }` → `checkout_reservation`. Outcomes: `checked_in` → done screen ("Thanks for staying") then auto-return to welcome after 10 s; `checked_out` → "already checked out" (duplicate rejected); `confirmed` → "not checked in yet"; `cancelled` → cancelled message. Check-out is allowed on any day while `checked_in`.

### 6.8 Fake payment (`components/FakePayment.tsx`)

One shared component (used by `/book` and check-out in M1; Big Buns in M5). Props: amount, currency, `onSuccess`. Methods: Card / E-wallet / DuitNow QR. Card fields pre-filled with dummy values and disabled (`4242 4242 4242 4242`, `12/30`, `123` shown greyed); e-wallet shows a disabled wallet picker; DuitNow shows an illustration labelled "Demo". *Pay* → "Processing…" (1.5 s) → always succeeds. A "Demo – no charge" badge is always visible. No real card input exists anywhere. The booking itself is created by the server *after* the fake success.

### 6.9 i18n and right-to-left

- `next-intl` **without locale routing**: URLs stay `/book`, `/kiosk`, `/room`, `/staff`. Locale lives in cookie `NEXT_LOCALE`; `lib/i18n/request.ts` reads it, loads `messages/<locale>.json` deep-merged over `messages/en.json` (missing key → English). In M1 only `en.json` exists.
- `lib/i18n/locales.ts` lists the 16 locales with their endonyms (shown in the picker in their own script) and direction; `ar` is `rtl`. Root layout sets `<html lang dir>`.
- Layout uses logical properties only (Tailwind `ms-/me-/ps-/pe-/start-/end-`, `text-start`); directional icons (back arrows) flip under `rtl`.
- Every user-facing string, including errors, ARIA labels and placeholder labels, comes from `messages/en.json`, namespaced by surface (`common`, `kiosk.welcome`, `kiosk.checkin`, `book`, `staff`, `payment`, `errors`). API errors return a code (e.g. `locked`, `already_checked_in`), the client maps codes to keys.
- Selecting a non-English locale in M1 switches `lang`/`dir` and shows English text (fallback) — this is how RTL is verified before M7.

### 6.10 Design system and kiosk shell

The `frontend-design` and `ui-ux-pro-max` skills are invoked at the start of this work to set the tokens; the frame below is fixed by the brief.

- **Look**: modern architectural. White background, near-black ink and primary buttons, hairline borders, strong grid (12-column, 8 px spacing scale), generous whitespace, colourful recognisable icons as the only colour (one hue per tile). Status colours for badges (confirmed / checked in / checked out / cancelled) with text labels, never colour alone.
- **Type**: one Latin sans via `next/font` (self-hosted at build), with system fallbacks for CJK, Thai, Arabic, Tamil, Devanagari, Cyrillic. Kiosk sizes scale with viewport width (`clamp()`), so 820×1180 and 1080×1920 both look right with no code change.
- **Touch**: minimum hit area 56 px on the kiosk (≥ 44 pt), 44 px on book/staff; visible pressed and focus states; contrast ≥ 4.5:1.
- **Icons**: hand-drawn inline SVG React components in `components/icons/` (no icon library is on the allowed list).
- **Placeholders**: `components/ui/Placeholder.tsx` renders a neutral frame with the translated label "PLACEHOLDER – awaiting approved photo" (text not baked into images). Logo: a labelled placeholder wordmark until the team's handwritten logo is supplied.
- **Shared UI**: Button (primary black / secondary outline / ghost), Tile, Card, Badge, Modal, ProgressBar, LoadingState, ErrorState, Placeholder, QrCode (server-rendered SVG via `qrcode`, no third-party image service).
- **Home-screen app**: `app/manifest.ts` (`display: standalone`, `start_url: /kiosk`, portrait), Apple web-app meta tags, `viewport-fit=cover` with safe-area padding.

**Kiosk shell** (`app/kiosk/layout.tsx` → `KioskShell`):
- Top bar on every screen except Welcome: Home (left), Back where there is a previous step, Language (right). Always visible.
- **Welcome** (`/kiosk`): logo placeholder, campaign line, grid of 16 language buttons (endonyms) → sets `NEXT_LOCALE`, goes to dashboard.
- **Dashboard** (`/kiosk/home`): CHECK IN and CHECK OUT as two large black buttons; below, a 2-column grid of 7 tiles — Hotel Services, Ask MoMo AI, Big Buns, The Playground, Discover Kuala Lumpur, Transport / Airport, Room information — each greyed with "Available soon" in M1.
- **Idle timeout** (`useIdleTimer`): any touch/key resets it. At 90 s idle, a modal shows a 15 s countdown with "I'm still here". On expiry: end session (`DELETE /api/kiosk/session`), reset locale to English, return to Welcome. Not active on Welcome. Timings live in `lib/kiosk/config.ts` (M8 makes them device settings).

```
┌──────────────────────────────┐   ┌──────────────────────────────┐
│ ⌂ Home              🌐 EN    │   │ ⌂  ← Back           🌐 EN    │
│                              │   │  Check in                    │
│  [ MoMo's logo placeholder ] │   │  ┌────────────────────────┐  │
│                              │   │  │  camera preview        │  │
│  ┌──────────┐ ┌──────────┐   │   │  │  (hold your QR here)   │  │
│  │ CHECK IN │ │CHECK OUT │   │   │  └────────────────────────┘  │
│  └──────────┘ └──────────┘   │   │  Scanner ready ●             │
│  ┌──────┐ ┌──────┐           │   │  ───────── or ─────────      │
│  │🛎 Svc│ │💬 AI │  (soon)   │   │  Email  [              ]     │
│  ├──────┤ ├──────┤           │   │  Booking ID [MOMO-____-____] │
│  │🍔 BB │ │🎨 PG │  (soon)   │   │  [        Find booking     ] │
│  ├──────┤ ├──────┤           │   └──────────────────────────────┘
│  │🗺 KL │ │🚕 Air│  (soon)   │
│  ├──────┤                    │
│  │🔑Room│           (soon)   │
└──────────────────────────────┘
```

### 6.11 Screens and flows

**`/book`** (laptop-first, responsive; English only in M1)
1. `/book` — header, room type cards (placeholder photo, name, capacity, amenities, "MYR X / night · demo rate"), search form (arrival, departure, guests).
2. `/book/select?arrival&departure&guests` — the same cards with availability ("3 rooms left" / "Sold out"); choose one.
3. `/book/details?…&type` — fictional name + email form (helper text: "Use a fictional name"), stay summary and total → `FakePayment`. On success → `POST /api/book/reservations`.
4. `/book/confirmation` — booking ID (large, monospace), stay details, pre-assigned room number, booking QR (server SVG), "Show this QR at the kiosk". The page finds the reservation through a short-lived signed cookie `momo_book_conf` (`{ reservationId }`, 1 h) set by the create call, so refreshing works and the URL carries nothing guessable.
- Errors: dates invalid, sold out between steps (`no_availability` → back to step 2 with a message), network failure (retry).

**`/kiosk/check-in`** — one client page driven by a small state machine: `scan → details → keycard → done` (+ `error`, `locked`).
- `scan`: camera preview via `@zxing/browser` using the **front camera** (`facingMode: 'user'`, mirrored preview), because the iPad faces the guest. At the same time a focused, visually hidden input captures keyboard-wedge scanner input (fast keystrokes ending in Enter). Below: manual email + booking ID form. Camera denied/unavailable → message "Camera not available — use a scanner or enter your details" and the manual form stays.
- `details`: name, dates, nights, room type → *Confirm* / *Not me* (ends session).
- `keycard`: illustrated reader + MoMo's card (SVG) and the sequence in §6.6. Audio: `lib/kiosk/audio.ts` synthesises beeps with Web Audio (detection: one 1 kHz 120 ms tone; success: two 1.4 kHz 90 ms tones). The `AudioContext` is created/resumed inside the first tap (iOS unlock). Every beep has a visual twin (reader LED flash + caption), and if the context isn't `running` a "Sound is off — watch the light" notice appears.
- `done`: "Welcome, {firstName}", room number, room link + QR (`/room/<token>`), *Done* → ends session → Welcome.

**`/kiosk/check-out`** — `verify → summary → (payment) → done`, same verification UI as check-in.

**`/room/[token]`** (minimal in M1) — server component: if the token matches a `checked_in` reservation, show room number, first name, dates; if `checked_out` → "This stay has ended"; otherwise 404. M2 adds the inbox and realtime.

**`/staff`**
- `/staff/login` — password field → `POST /api/staff/login`.
- `/staff` — reservations table sorted by arrival: booking ID, guest name, room, arrival → departure, guests, status badge, updated time; status filter chips; Refresh button. **Reset demo** button → confirmation modal ("This deletes all bookings and restores the demo set") → `POST /api/staff/reset` → toast + reload. Logout.

`/` redirects to `/kiosk`.

### 6.12 API routes (all zod-validated, JSON, error = `{ error: code }`)

| Route | Purpose |
|---|---|
| `GET /api/book/availability` | per-type availability for a date range |
| `POST /api/book/reservations` | create booking (after fake payment); sets `momo_book_conf` |
| `POST /api/kiosk/lookup` | verify by QR or manual; lockout; creates kiosk session |
| `POST /api/kiosk/checkin` | complete keycard → `checked_in`, returns room + room link |
| `GET /api/kiosk/checkout` | summary + balance for the session's reservation |
| `POST /api/kiosk/checkout` | `checkout_reservation` |
| `DELETE /api/kiosk/session` | revoke + clear cookie |
| `POST /api/staff/login`, `POST /api/staff/logout` | staff session |
| `POST /api/staff/reset` | build seed → `reset_demo` |
| `GET /api/cron/keepalive` | `Authorization: Bearer ${CRON_SECRET}` required; trivial `select` on `rooms` |

`vercel.json` declares one daily cron for `/api/cron/keepalive` (Hobby allows daily). Vercel sends the bearer header automatically when `CRON_SECRET` is set.

### 6.13 Seed and reset

`lib/db/seed.ts` is a pure builder: `buildSeed({ today, secret, demoGuests })` → `{ roomTypes, rooms, reservations, orders }`. It is used by both `POST /api/staff/reset` and `scripts/seed.ts` (which calls `reset_demo` for the first seeding from the laptop). Demo Guest names and emails come from env at call time and are never written to tracked files.

- **Room types** (placeholders, demo rates): "Queen Room (placeholder)" ×10, cap 2; "Twin Room (placeholder)" ×6, cap 2; "Family Loft (placeholder)" ×4, cap 4. Rates labelled demo.
- **Rooms**: 20 rooms, numbers 101–105, 201–205, 301–305, 401–405.
- **Reservations** (T = KL today at reset time; 12 total; fictional names, `@example.com` emails):

| # | Who | Status | Dates | Purpose |
|---|---|---|---|---|
| 1 | Demo Guest A | confirmed | T → T+2 | check-in walkthrough |
| 2 | Demo Guest B | checked_in | T−1 → T+1, one unpaid room-charge order ("Demo room charge", MYR 28.00) | check-out + payment walkthrough |
| 3 | fictional | confirmed | T → T+1 | confirmed today |
| 4 | fictional | confirmed | T → T+3 | confirmed today |
| 5 | fictional | checked_in | T−2 → T+2 | in house |
| 6 | fictional | checked_in | T−1 → T | departing today |
| 7 | fictional | checked_out | T−3 → T−1 | departed yesterday |
| 8 | fictional | checked_out | T−2 → T | checked out today |
| 9 | fictional | cancelled | T → T+2 | cancelled edge case |
| 10 | fictional | confirmed | T+1 → T+3 | arriving tomorrow (future-arrival edge case) |
| 11 | fictional | confirmed | T+5 → T+7 | future booking |
| 12 | fictional | confirmed | T−2 → T−1 | no-show (departure-passed edge case) |

Rooms are assigned so no two non-cancelled stays overlap (unit test asserts this). Checked-in seed rows get a room token so `/room` works for them.

**`scripts/qr-sheet.ts`** builds the seed in memory, then writes `out/qr-sheet.pdf` (`pdf-lib` + `qrcode`): one cell per booking with QR, booking ID, status, dates and label ("Demo Guest A", "Demo Guest B", or the fictional name — real names never printed). `out/` is gitignored.

### 6.14 Scripts (run with Node 24's built-in TypeScript support; no extra dependency)

- `npm run check-env` → `node --env-file-if-exists=.env.local scripts/check-env.ts`: lists required names grouped by milestone and prints only the **names** that are missing/empty, plus the `SESSION_SECRET` rule result. Never values.
- `npm run seed` → `scripts/seed.ts` (first seed / local reset).
- `npm run qr-sheet` → `scripts/qr-sheet.ts`.
- `npm run check-bundle` → `scripts/check-bundle.ts`: after `next build`, scans `.next/static` for server variable **names** and for the actual server-secret **values** (service role key, session secret, staff password, cron secret, Maps server key, Gemini key, etc., compared in memory) and reports only which names leaked. Run before every push that deploys.
- Modules shared with scripts (`lib/ids`, `lib/db/seed.ts`, `lib/time.ts`) use relative imports with `.ts` extensions and erasable-only TypeScript; `tsconfig` sets `allowImportingTsExtensions`.

### 6.15 Testing

**Vitest (`tests/unit/`, node environment)**: booking ID format/alphabet/regex + CSPRNG usage; token formats; booking-ID normalisation; status transition map; check-in eligibility table (§6.6) against fixed "today"s; lockout decision function (5 failures → locked, 6th refused, success clears, expiry); seed builder (12 bookings, all required statuses, relative dates, no overlaps, deterministic tokens from a secret, no real emails when env absent); env startup rule; KL-date helper around midnight UTC boundaries.

**Playwright (`tests/e2e/`)** against `next build && next start` on `localhost`, using `momokiosk`. Projects: Chromium desktop (book, staff) and WebKit at 820×1180 (kiosk), plus one smoke run at 1080×1920. Test bookings use `@e2e.momo.test` emails; global teardown deletes reservations with that email suffix and `rate_limits` keys for test device IDs (a scoped `DELETE … WHERE`, never a full reset). Specs:
1. Book on `/book` → confirmation shows a valid ID and QR; QR payload (read via the rendered SVG's source data attribute) contains no name/email.
2. Kiosk check-in by manual lookup → keycard → room shown; `/staff` shows `checked_in`; reload persists.
3. Kiosk check-in by QR through the keyboard-wedge input path (camera itself is tested by hand on the iPad).
4. Keycard network failure (`page.route` abort on `/api/kiosk/checkin`) → error + Retry, status still `confirmed`; retry succeeds.
5. Five wrong lookups then a sixth → lockout message.
6. Check-out with balance (Demo-like seed row created by the test) → fake payment → `checked_out`; second check-out → rejected.
7. Edge states: cancelled, already checked in, future arrival, departure passed, unknown QR.
8. Idle: Playwright clock fast-forward → warning → Welcome; session cookie cleared.
9. Staff: wrong password rejected; login; Reset demo restores 12 seed rows. (Runs last; it restores the demo set.)
No Gemini or Maps calls exist in M1.

### 6.16 First deploy hand-off (before features)

1. Scaffold with `create-next-app` (TypeScript, App Router, Tailwind, ESLint, no `src/`) into `momos-access/.scaffold-tmp/`, move its contents into the root, delete the temp folder. Merge `.gitignore` (keep the `.env*` / `!.env.example` rules; add Next/Playwright/`out/` entries).
2. Write `.env.example` (names only), `scripts/check-env.ts`, `docs/decisions.md`, `docs/progress.md`. Look up the exact Gemini model ID strings in the official Gemini models docs (research subagent, per the brief) and record them in `docs/progress.md`.
3. `npm run build` passes → `git branch -m main` → `git status` must not list `.env.local` → first commit (includes this design doc and the docs) → `git remote add origin https://github.com/ahmoooon/momokiosk.git` → `git push -u origin main`. If auth fails: stop and offer to install `gh` (user approves), then the user runs `! gh auth login`.
4. **Stop** for the user to import the repo in Vercel, paste `.env.local` into the env box, set `APP_BASE_URL=https://<project>.vercel.app`, deploy, and send the URL.
5. Continue: apply migrations via MCP → features → seed via `npm run seed` → tests → `check-bundle` → push (auto-deploys) → write `docs/milestones/M1-test-list.md`, update `docs/progress.md`, `docs/deviations.md` → stop and report with command output.

### 6.17 Edge cases (brief list → where handled)

| Edge case | Handling |
|---|---|
| invalid/unknown QR | §6.6 row 1 |
| cancelled booking | §6.6 |
| already checked in | §6.6 (+ idempotent same-session retry) |
| arrival in future | §6.6 |
| departure passed | §6.6 |
| duplicate check-out | `checkout_reservation` → `already_checked_out` |
| camera permission denied | §6.11 scan state |
| lockout reached | §6.5 |
| network failure in keycard step | §6.6 — status unchanged, Retry/Cancel |

## 7. File structure (M1 only)

```
momos-access/
├─ .env.local                      (existing, untouched)
├─ .env.example
├─ .gitignore                      (merged)
├─ instrumentation.ts              SESSION_SECRET startup check
├─ middleware.ts | proxy.ts        staff route guard (name per scaffolded Next version)
├─ next.config.ts                  next-intl plugin → lib/i18n/request.ts
├─ vercel.json                     daily keep-alive cron
├─ playwright.config.ts
├─ vitest.config.ts
├─ app/
│  ├─ layout.tsx  globals.css  manifest.ts  page.tsx (→ /kiosk)
│  ├─ book/        page.tsx  select/page.tsx  details/page.tsx  confirmation/page.tsx  layout.tsx
│  ├─ kiosk/       layout.tsx  page.tsx (welcome)  home/page.tsx  check-in/page.tsx  check-out/page.tsx
│  ├─ room/[token]/page.tsx
│  ├─ staff/       layout.tsx  page.tsx  login/page.tsx
│  └─ api/
│     ├─ book/availability/route.ts  book/reservations/route.ts
│     ├─ kiosk/lookup/route.ts  kiosk/checkin/route.ts  kiosk/checkout/route.ts  kiosk/session/route.ts
│     ├─ staff/login/route.ts  staff/logout/route.ts  staff/reset/route.ts
│     └─ cron/keepalive/route.ts
├─ components/
│  ├─ FakePayment.tsx
│  ├─ ui/       Button  Tile  Card  Badge  Modal  ProgressBar  LoadingState  ErrorState  Placeholder  QrCode
│  ├─ icons/    one file per tile/action icon (inline SVG)
│  ├─ kiosk/    KioskShell  TopBar  IdleWarning  LanguageGrid  QrScanner  ScannerInput  ManualLookupForm  StayDetails  KeycardSimulator
│  ├─ book/     RoomTypeCard  SearchForm  BookingSummary
│  └─ staff/    ReservationsTable  ResetDemoButton
├─ lib/
│  ├─ env.ts  time.ts
│  ├─ db/       client.ts (server-only)  reservations.ts  availability.ts  sessions.ts  rate-limits.ts  status.ts  seed.ts  reset.ts
│  ├─ auth/     jwt.ts  kiosk-session.ts  staff-session.ts
│  ├─ ids/      booking-id.ts  tokens.ts
│  ├─ i18n/     locales.ts  request.ts
│  └─ kiosk/    audio.ts  config.ts  device-id.ts  use-idle-timer.ts
├─ messages/en.json
├─ supabase/migrations/  0001_core_schema.sql  0002_functions.sql
├─ scripts/  check-env.ts  seed.ts  qr-sheet.ts  check-bundle.ts
├─ tests/
│  ├─ unit/  booking-id  tokens  status  checkin-rules  rate-limit  seed  env  time  (.test.ts)
│  └─ e2e/   book  checkin-manual  checkin-qr  keycard-failure  lockout  checkout  edge-states  idle  staff  (.spec.ts) + helpers/
├─ public/placeholders/            (neutral frames only if needed; labels come from i18n)
└─ docs/
   ├─ implementation-prompt.md  MoMos_Software_Development_Requirements.docx  hotel_services_overview.txt
   ├─ decisions.md  progress.md  deviations.md
   ├─ milestones/M1-test-list.md
   └─ superpowers/specs/2026-12-07-m1-core-stay-design.md
```

Not created in M1 (brief layout, later milestones): `lib/maps`, `lib/ai`, `lib/payments`, `lib/notifications`, `public/sounds` (beeps are synthesised), `scripts/translate`, mall import, `docs/operating-guide.md`. `@supabase/ssr` is not needed (no Supabase Auth).

## 8. Deviations to record in `docs/deviations.md`

- Check-in fallback is email + booking ID (brief), not reference + surname (spec §03).
- Big Buns ordering is in scope (brief M5), beyond spec §06's "not required unless agreed".
- No offline demo mode (brief/M8), unlike spec §07.
- Telegram replaces WhatsApp; no SMS (brief).
- M1 shows later-milestone tiles as "Available soon".

## 9. Left to the builder

- Exact visual tokens (font choice, icon hues, spacing scale details) — set during the design-system skill pass within the frame in §6.10.
- Copy wording in `messages/en.json`.
- Animation timings within the stated ranges.
- Internal module boundaries inside `lib/db/*` and component props.
- Whether a small helper is a separate file, as long as the structure above holds.

## 10. Risks

- **iPad camera in home-screen mode**: supported on iPadOS 18, but permission may be asked again on each launch. Mitigated by the scanner-input and manual paths.
- **Web Audio on iOS** only plays after a user gesture. "Simulate Scan" is that gesture; visual twins cover muted cases.
- **Shared demo database**: e2e tests write to `momokiosk`; cleanup is scoped to test emails. Running the staff Reset spec restores the seed set and removes bookings made by hand.
- **Rotating `SESSION_SECRET`** invalidates the printed seed QR sheet and all sessions.
