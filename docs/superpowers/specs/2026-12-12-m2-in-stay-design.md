# MoMo Access — Milestone 2 (In-stay) design

Status: draft for approval (2026-12-12). Builds on the M1 design (`2026-12-07-m1-core-stay-design.md`) and `docs/decisions.md`; everything there still holds unless this document says otherwise.

## 1. Intent

A checked-in guest can ask the hotel for things (towels, water, toiletries, housekeeping, maintenance, other) at the kiosk and watch the request progress on their phone's room page without refreshing. They can browse The Playground's events and save a reminder to their room page. Staff work the request queue and manage events. The showcase test from the requirements is the yardstick:

- "Request two towels; staff receives request, marks completed; guest inbox updates."
- "Open Playground event; save reminder to verified room; confirm inbox entry."

## 2. Goals, non-goals, anti-goals

**Goals**
- Hotel Services flow at the kiosk: item → quantity (where relevant) → notes → verified room → summary → confirm → done.
- `/room/[token]` becomes the guest inbox: stay details, request statuses (live), saved reminders, upcoming-event banner ("Starts in X h"), room-charge balance.
- The Playground at the kiosk: event list and detail (title, date/time, venue, description, availability, fee, requirements), "Remind me" for verified guests, a separate registration option where an event has one.
- Staff: request queue with timestamps and status controls (live); add, edit and remove events.
- Edge cases: unverified guest tries a room action (prompt to scan the booking QR); request cancelled by staff; duplicate reminder; event in the past.

**Non-goals (later milestones)**
- Any notification delivery (email, push, Telegram) for requests or reminders — M9.
- Translating event content (titles, descriptions) — M7. UI strings go through keys as always.
- Big Buns ordering (M5), Ask MoMo (M4), Discover KL / Transport (M3).
- The visual redesign (colourful v4 mockup): parked by the user until features are done. M2 uses the M1 look.
- Event photo upload. Events show the labelled placeholder.

**Anti-goals (failure even if it works)**
- Any room action granted by typing a room number.
- Guest data travelling over the public realtime connection.
- A guest's phone link being enough to place requests (the user chose kiosk-only actions).
- Invented event schedules presented as real: sample events are visibly labelled.

## 3. Constraints

All M1 constraints carry over (brief global rules 1–11, USD 0, service-role-only database access, every string through translation keys, 56 px kiosk targets, iPad 820×1180 and 1080×1920 with no code change). Applied migrations are never edited; M2 adds new ones.

## 4. Approaches

**Where guests act** (decided by the user): **kiosk only**. The phone's room page is read-only. The alternative — requests from the phone too — was declined: a second ordering surface to build and test, and the room link alone would become enough to order.

**How the room page and staff queue update live** (my call; the user handed over the how):
- **Chosen: database "changed" pings.** Triggers on `service_requests` and `reminders` call `realtime.send` with an empty payload on a per-stay topic and on a staff topic. Browsers subscribe with the public anon key and, on a ping, re-render from the server (`router.refresh()`). No guest data on the wire; the topic name only lets someone learn that *something* changed.
- Rejected: polling every few seconds — the brief asks for live updates without refresh.
- Rejected: Supabase Postgres Changes with row-level policies — needs browser-side database access tied to custom JWT claims (the project doesn't hold the JWT secret), breaking the M1 rule that only the server reads data.

## 5. Decisions made in conversation

- Kiosk only for requests and reminders; `/room` is read-only (user, 2026-12-12).
- Build in the current M1 styling; the UI/UX revamp happens after features are done (user, 2026-12-12).

## 6. Design

### 6.1 Verification for in-stay actions

- `POST /api/kiosk/lookup` accepts a third purpose, `instay`. Eligibility: `checked_in` → ok; `confirmed` → `not_checked_in` ("Please check in first"); `checked_out` → `checked_out`; `cancelled` → `cancelled`. Same QR / email + booking ID methods and the same lockout as M1.
- In-stay API routes accept **any active kiosk session whose reservation is currently `checked_in`**, whatever its purpose (a guest who just checked in can request towels before pressing Done). The reservation status is re-read on every call.
- **Verify once per visit.** Once verified, the guest can make several requests and save reminders without scanning again, until the session ends (Done, the top-bar chip's *End*, idle timeout, or the 15-minute absolute expiry from M1). Home still ends the session, as in M1 (`TopBar` calls `DELETE /api/kiosk/session`), so moving between Hotel Services and The Playground via Home asks for a scan again; *Make another request* and the Playground detail keep it.
- **Verified chip** (my call, privacy): while verified, the kiosk top bar shows "Room {n} · End". *End* ends the session at once, so a guest who walks away mid-visit isn't relying on the 90 s idle timeout alone.
- The "verified room" step shows "Room {n} · {firstName}" with a *Not you?* button (ends the session and shows the scan step). Room number is fine to show here: the guest has proven who they are.
- Migration: `guest_sessions.purpose` check gains `instay`.
- `VerifyStep` gets `purpose: 'checkin' | 'checkout' | 'instay'`; `GET /api/kiosk/session` (new) returns `{ verified: false }` or `{ verified: true, roomNumber, firstName }` so a flow can skip the scan step.

### 6.2 Hotel Services (`/kiosk/services`)

One client page, state machine `item → quantity → notes → verify → summary → done` (Back goes one step; the top bar stays).

| Item | Quantity | Notes |
|---|---|---|
| Fresh towels | 1–4, default 2 | optional |
| Drinking water (bottles) | 1–6, default 2 | optional |
| Toiletries | 1–4, default 1 | optional ("e.g. toothbrush, shampoo") |
| Housekeeping | — | optional ("e.g. clean now, skip today") |
| Maintenance | — | **required** ("what needs fixing?") |
| Other | — | **required** |

- Notes: plain text, trimmed, max 300 characters, on-screen keyboard. Required notes block *Next* with an inline message.
- Summary: item, quantity, notes, room → *Send request*. `POST /api/kiosk/requests { category, quantity?, notes? }` → row with status `pending`.
- Done: "Request sent — we'll update your room page", the request's status badge, *Make another request* (back to `item`, still verified) and *Done* (ends session → Welcome).
- Server validation mirrors the table (quantity present and in range only for the first three; notes required for the last two). **Rate guard** (my call): at most 10 open (`pending`/`in_progress`) requests per stay → `too_many_open` ("You have several requests in progress — please see reception").
- Lost response: the client sends an `Idempotency-Key` (UUID per summary screen); the server stores it on the row (`client_key`, unique per reservation) and returns the existing row on a repeat.

### 6.3 The Playground (`/kiosk/playground`, `/kiosk/playground/[id]`)

- **Times** are always shown in KL time (`timeZone: 'Asia/Kuala_Lumpur'`), whatever the device's clock zone.
- **List** (open to everyone): upcoming events (not yet ended; `ends_at`, or `starts_at` + 2 h when there is no end), soonest first; empty → "No upcoming events right now. Check back soon." Card: placeholder photo, title, date/time (KL time, locale-formatted), venue, fee ("Free" / "MYR x"), availability badge. Sample events show a "Sample event" badge.
- **Detail**: everything on the card plus description, requirements, and:
  - *Remind me* → if not verified, the detail page swaps to the scan step in place and saves automatically once verified → `POST /api/kiosk/reminders { eventId }` → "Saved to your room page". Already saved → `already_saved`, shown as a calm success ("Already on your room page"), not an error.
  - *Register* only when the event has `registration_url`: shows a QR for the guest's phone plus the URL as text (the kiosk never opens external sites). The copy says registration is separate from the reminder.
  - Past event (detail opened from a stale screen or a direct URL): "This event has ended"; no *Remind me*. The server rejects reminders for ended events (`event_ended`).
  - Availability `full`: *Remind me* still works (it's not a booking); *Register* is hidden.
- **Event fields** (migration): add `availability text not null default 'open' check (availability in ('open','limited','full'))` and `is_sample boolean not null default false`. Existing columns cover the rest (`capacity` stays unused in the UI).

### 6.4 Room page (`/room/[token]`)

Server component (as in M1) plus a small client `LiveRefresh` that subscribes to the stay's topic and calls `router.refresh()` on a ping. Sections, top to bottom:

1. **Upcoming-event banner** — the next reminded event that hasn't ended: within 24 h "{title} starts in {X h | X min}"; further out "{title} · {weekday, time}"; "Happening now" while it runs; nothing when none. Ticks every minute client-side.
2. **Stay** — greeting, room number, arrival → departure (as M1).
3. **Requests** — newest first: item, quantity, notes, status badge (Pending / In progress / Completed / Cancelled, text label + colour), "Updated {relative time}". Cancelled-by-staff shows "Cancelled — please see reception if you still need this". Empty: "No requests yet. Ask at the kiosk any time."
4. **Reminders** — event title, date/time, venue; ended events move to the bottom, greyed, "Ended". Empty: "Save events from The Playground at the kiosk."
5. **Room charges** — sum of unpaid `room_charge` orders with line items (same query as check-out), "Settle at check-out". Hidden when zero.

Read-only: no buttons that change data.

**Live connection health:** if the channel isn't `SUBSCRIBED` within 10 s or drops, show a small "Live updates paused — reconnecting" line and refresh every 30 s until it recovers; always refresh on `visibilitychange` to visible (phones sleep).

### 6.5 Realtime pings (migration)

- `room_topic(token) = 'stay:' || encode(extensions.digest(token, 'sha256'), 'hex')` — SQL function plus the same in `lib/realtime/topics.ts` (Node `crypto`), unit-tested for equality on a fixed token.
- Trigger `after insert or update or delete` on `service_requests` and `reminders`: look up the reservation's `room_token`; if present, `realtime.send('{}'::jsonb, 'changed', room_topic(token), false)`; always `realtime.send('{}', 'changed', 'staff', false)`. Wrapped so a realtime failure never fails the write (`exception when others then null`).
- Trigger on `events` (insert/update/delete) → `staff` and `'events'` pings (the kiosk Playground list refreshes on the latter).
- Client: `lib/realtime/client.ts` creates one browser Supabase client from `NEXT_PUBLIC_SUPABASE_URL` / `NEXT_PUBLIC_SUPABASE_ANON_KEY` used **only** for channels (no table reads). The room page receives its topic from the server component; it never computes it.
- Precondition to check at plan time: the project's Realtime setting allows public channels (default).

### 6.6 Staff (`/staff`)

The staff area gets a tab bar: **Reservations** (M1 page, unchanged) · **Requests** · **Events**.

- **Requests** (`/staff/requests`): table, newest first: created time, room, guest first name, item, quantity, notes, status badge, updated time. Filter chips: Open (default: pending + in progress) / Completed / Cancelled / All. Row actions by status: pending → *Start* / *Cancel*; in progress → *Complete* / *Cancel*. *Cancel* asks for confirmation. `PATCH /api/staff/requests/[id] { from, to }` — compare-and-set on `from`, validated with `REQUEST_TRANSITIONS`; a stale `from` → `409 conflict` ("This request was updated elsewhere") and the page refreshes. Live via the `staff` topic. A count of open requests shows on the tab.
- **Events** (`/staff/events`): list (upcoming first, then past greyed) with *Add event*, *Edit*, *Remove*. Form fields: title (required, ≤ 120), description (≤ 2000), venue (≤ 120), starts at (required, KL time), ends at (optional, after start), fee MYR (blank = free), requirements (≤ 500), registration URL (optional, `https:` only), availability (open / limited / full). Removing asks for confirmation and deletes the event's reminders (cascade) — the confirmation says "{n} guests saved a reminder". `POST /api/staff/events`, `PATCH /api/staff/events/[id]`, `DELETE /api/staff/events/[id]`. Staff-created events have `is_sample = false`.

### 6.7 Kiosk dashboard and Room information

- Tiles enabled: **Hotel Services**, **The Playground**, **Room information**. Others stay "Available soon".
- **Room information** (`/kiosk/room`) (my call — the tile exists and a guest who lost their link needs a way back): verify (`instay`) → room number, dates, and the room page QR + "Scan with your phone to open your room page". *Done* ends the session.

### 6.8 API routes (zod-validated, `{ error: code }` on failure)

| Route | Auth | Purpose |
|---|---|---|
| `GET /api/kiosk/session` | kiosk cookie (optional) | verified state for skipping the scan step |
| `POST /api/kiosk/requests` | in-stay session | create request (idempotent by key) |
| `POST /api/kiosk/reminders` | in-stay session | save reminder (`already_saved`, `event_ended`, `not_found`) |
| `PATCH /api/staff/requests/[id]` | staff | status change, compare-and-set |
| `POST /api/staff/events`, `PATCH`/`DELETE /api/staff/events/[id]` | staff | event content |

Kiosk event list/detail and staff pages read on the server; no extra GET routes.

### 6.9 Seed and reset

A new migration replaces `reset_demo(p_seed)` (new version via `create or replace` in the new migration file) so it also:
- deletes and re-inserts **sample events** (`is_sample = true`) — staff-created events (`is_sample = false`) survive a reset;
- inserts seed service requests.

`buildSeed` gains:
- **4 sample events**, relative to reset time (KL): "Sample: Rooftop sunset session" T 18:30–20:00 (free, open); "Sample: Batik painting workshop" T+1 15:00–17:00 (MYR 45, limited, requirements "Ages 12+", registration URL `https://example.com/register` — clearly fake); "Sample: Morning stretch" T+2 08:00–09:00 (free, full); "Sample: Live acoustic night" T−1 20:00–22:00 (ended — past-event edge case). Titles carry "Sample:" and `is_sample` shows the badge.
- **Seed requests** on fictional in-house booking #5 (so the staff queue isn't empty): towels ×2 `completed`, maintenance "Air-con is noisy" `in_progress`. Demo Guest B starts with none, so the live demo creates the first one.
- No seed reminders.

### 6.10 i18n

New keys under `kiosk.services`, `kiosk.playground`, `kiosk.roomInfo`, `room.*`, `staff.requests`, `staff.events`, and error codes in `useErrorText`. English only (other locales fall back, as in M1). Relative times via next-intl's `format.relativeTime`.

### 6.11 Testing

**Vitest:** request validation table (§6.2); in-stay eligibility; reminder rules (ended event, duplicate); banner formatting boundaries (59 min, 1 h, 24 h, started, ended); topic derivation matches the SQL (fixed vector); seed builder (4 events incl. one past, 2 requests on #5, none on Guest B, no overlap regressions); staff event form validation.

**Playwright** (existing projects; test rows use `@e2e.momo.test` bookings and events titled `[e2e] …`, removed in teardown):
1. Towels: kiosk manual verify → towels ×2 → summary → sent; staff Requests shows it; staff *Start* then *Complete*; an already-open room page shows In progress then Completed **without reload**.
2. Unverified: Hotel Services → item → … → verify step appears; Room information → scan prompt. Verified chip *End* → next room action asks for a scan again.
3. Not checked in (`confirmed` booking) → "Please check in first".
4. Staff cancels → room page shows the cancelled message live.
5. Playground: open event → Remind me → verify → saved; second tap → "Already on your room page"; room page lists it and shows the banner.
6. Past event detail → "This event has ended", no Remind me; API returns `event_ended`.
7. Staff events: add → appears on the kiosk list; edit → updated; remove → gone and its reminder disappears from the room page.
8. Stale staff action (two tabs) → conflict message.
9. Reset demo restores the 4 sample events and leaves an `[e2e]` staff event deleted only by teardown (reset runs last, as in M1).

No Gemini or Maps calls in M2.

### 6.12 Edge cases (brief → where handled)

| Edge case | Handled in |
|---|---|
| Unverified user tries a room action | verify step inside the flow (§6.1, 6.2, 6.3); API returns `not_verified` 401 |
| Request cancelled by staff | staff Cancel (§6.6) → room page message (§6.4) |
| Duplicate reminder | unique `(reservation_id, event_id)` → `already_saved` (§6.3) |
| Event in the past | hidden from list; detail says ended; API `event_ended` (§6.3) |
| Guest checks out with open requests | requests stay as they are; room page shows "This stay has ended" (M1) |
| Event removed after reminder saved | cascade delete; room page refreshes via ping |

## 7. File structure (M2 additions)

```
supabase/migrations/2026121200000{5..}_m2_*.sql   purpose 'instay', events columns, client_key, topics + triggers, reset_demo v2
lib/db/requests.ts            create/list/transition requests
lib/db/events.ts              list/get/create/update/delete events
lib/db/reminders.ts           save/list reminders
lib/db/inbox.ts               room page data (requests, reminders, balance)
lib/rules/requests.ts         per-category quantity/notes rules (pure)
lib/rules/events.ts           ended/upcoming/starts-in (pure)
lib/realtime/topics.ts        room topic derivation (server)
lib/realtime/client.ts        browser channel client (anon key, channels only)
components/realtime/LiveRefresh.tsx
app/kiosk/services/page.tsx
app/kiosk/playground/page.tsx, app/kiosk/playground/[id]/page.tsx
app/kiosk/room/page.tsx
app/room/[token]/page.tsx     (rewritten: inbox)
app/staff/requests/page.tsx, app/staff/events/page.tsx (+ form components)
app/api/kiosk/session (GET added), app/api/kiosk/requests, app/api/kiosk/reminders
app/api/staff/requests/[id], app/api/staff/events, app/api/staff/events/[id]
tests/unit/*, tests/e2e/m2-*.spec.ts
docs/milestones/M2-test-list.md
```

## 8. Left to the builder

Component breakdown inside each page, exact copy wording beyond what's quoted, staff tab bar styling, query shapes, and how `LiveRefresh` debounces bursts of pings (several within 300 ms → one refresh).

## 9. Risks

- Realtime public channels disabled in project settings → room page falls back to 30 s refresh (visible notice); check before building.
- `realtime.send` inside a trigger adds a little write latency; failures are swallowed so writes never fail.
- Free-tier Realtime limits (concurrent connections) are far above a showcase's needs.
