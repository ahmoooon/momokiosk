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

## Design tokens
(Filled in during M1 Task 7.)
