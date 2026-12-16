# M9 Notifications Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans. Steps use checkbox (`- [ ]`) syntax.

**Goal:** Telegram and web push updates for checked-in guests (status changes, event reminders), opt-in from the room page, logged, never blocking.

**Architecture:** New server-only tables; `lib/notify/` sends to every channel of a stay after the response (`after()`); Telegram webhook route; `pg_cron` + `pg_net` call a cron route each minute with a database-held key.

**Tech Stack:** Next.js 16.5, Supabase (pg_cron, pg_net), web-push, next-intl, Vitest, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-16-m9-notifications-design.md`

## Global Constraints

- No email (deviation 15). Only new tables; never edit applied migrations.
- `NOTIFY_FAKE=1` on the Playwright server: no call to Telegram or push services; rows logged with status `fake`.
- Every send logged in `notification_log`; failures never change the HTTP answer of the triggering request.
- Guest text in all 16 locale files; `check-messages` clean.
- Never print `.env*` values.

## Review Focus

1. Webhook without / with a wrong secret header → 401, nothing stored.
2. A link token used twice, or after 15 minutes → refused with the rescan reply.
3. A reminder is sent once only, even though the cron runs every minute.
4. Telegram 403 (blocked) → link removed, no retry.
5. Check-out and reset remove links and subscriptions.

---

### Task 1: Schema and data helpers

**Files:** Create `supabase/migrations/20261216000010_m9_notifications.sql`, `lib/db/notify.ts`, `tests/unit/notify-tokens.test.ts`. Modify `lib/db/database.types.ts` (regenerate).

- Tables (RLS on, no policies): `telegram_link_tokens(token_hash text pk, reservation_id uuid fk cascade, locale text, expires_at timestamptz, used_at timestamptz)`, `telegram_links(id uuid pk, reservation_id fk cascade, chat_id bigint, locale text, created_at, unique(reservation_id, chat_id))`, `push_subscriptions(id uuid pk, reservation_id fk cascade, endpoint text unique, p256dh text, auth text, locale text, created_at)`, `cron_keys(name text pk, key text)` seeded with `('reminders', encode(gen_random_bytes(32),'hex'))`.
- Extensions `pg_cron`, `pg_net`; job `momo-reminders` every minute: `net.http_post('https://momoaikiosk.vercel.app/api/cron/reminders', headers jsonb with x-cron-key from cron_keys)`.
- `lib/db/notify.ts`: `createLinkToken(reservationId, locale) → token`, `redeemLinkToken(token, chatId) → {ok, roomNumber, roomToken, locale} | {ok:false, reason:'expired'|'used'|'unknown'}` (atomic: update … where used_at is null and expires_at > now() returning), `unlinkChat(chatId)`, `channelsFor(reservationId)`, `savePushSubscription(...)`, `deletePushSubscription(endpoint)`, `deleteTelegramLink(id)`, `removeChannels(reservationId)`, `logNotification(row)`, `alreadyLogged(reservationId, trigger)`, `dueReminders(now)`, `cronKeyMatches(key)`.
- Unit test: token hashing/format helpers (`hashToken`, 32-hex token).

### Task 2: Senders

**Files:** Create `lib/notify/telegram.ts`, `lib/notify/push.ts`, `lib/notify/send.ts`, `lib/notify/messages.ts`, `tests/unit/notify-send.test.ts`. Modify `package.json` (web-push), `playwright.config.ts` (`NOTIFY_FAKE: '1'`), messages (`notify.*`).

- `sendTelegram(chatId, text)`, `sendPush(sub, payload)` return `'sent' | 'blocked' | 'gone' | 'failed'` (fake → `'fake'`).
- `notifyStay(reservationId, trigger, build: (t) => {title, body, url})`: for each channel, send, log, delete blocked/gone; never throws.
- Unit tests with injected transports: blocked → link deleted + logged `blocked`; gone push → deleted; one failure doesn't stop the others.

### Task 3: Telegram link and webhook

**Files:** Create `app/api/room/telegram/route.ts` (POST {roomToken} → {url}), `app/api/telegram/webhook/route.ts`, `components/room/TelegramConnect.tsx`, `tests/e2e/telegram.spec.ts`. Modify `app/room/[token]/page.tsx`.

- E2E (fake): room page button → URL + QR with `?start=<32 hex>`; webhook without/with wrong secret → 401; `/start <token>` → link row + logged reply `connected`; second use → `used` reply; expired (set `expires_at` in past) → `expired` reply; `/start` → `howto`; `/stop` → link gone.

### Task 4: Web push

**Files:** Create `public/room-sw.js`, `app/api/room/push/route.ts` (POST/DELETE), `components/room/PushToggle.tsx`, `app/room/[token]/manifest.webmanifest/route.ts`, `app/kiosk.webmanifest/route.ts`, `tests/e2e/push.spec.ts`. Delete `app/manifest.ts`. Modify `app/kiosk/layout.tsx` (metadata.manifest), `app/room/[token]/page.tsx` (generateMetadata manifest).

- E2E: room page links its own manifest with `start_url` = that room; kiosk links `/kiosk.webmanifest`; iOS user agent not standalone → Home Screen instructions; API saves a subscription for the token's stay, rejects unknown token (404) and bad body (400); after save a fake "notifications are on" push is logged.

### Task 5: Triggers and clean-up

**Files:** Create `app/api/cron/reminders/route.ts`, `tests/e2e/notify-triggers.spec.ts`. Modify `app/api/staff/requests/[id]/route.ts`, `app/api/staff/orders/[id]/route.ts`, `app/api/kiosk/checkout/route.ts`.

- E2E (fake): staff moves a request → `fake` log row with trigger `request_status`; order → `order_status`; cron route without key → 401; with key → due reminder logged once, second call logs nothing new; checkout removes links + subscriptions.

### Task 6: Script, docs, verify, deploy

**Files:** Create `scripts/telegram-webhook.ts`, `docs/milestones/M9-test-list.md`. Modify `package.json`, `docs/operating-guide.md` §10, `docs/deviations.md` (15), `docs/decisions.md`, `docs/progress.md`.

- Full verification, fast-forward main, push, Vercel READY, run `npm run telegram-webhook` once against production, check `getWebhookInfo` reports the URL (yes/no only).
