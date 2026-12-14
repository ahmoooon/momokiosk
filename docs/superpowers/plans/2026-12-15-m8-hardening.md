# M8 Hardening Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans. Steps use checkbox (`- [ ]`) syntax.

**Goal:** Every failure on the kiosk looks deliberate and recoverable, room privacy is proven by tests, staff can set up the iPad from `/staff/device`, and the team has an operating guide and a §08 test script.

**Architecture:** Next 16 `error.tsx` boundaries (props `error`, `retry`) for server pages; client calls already go through `kioskFetch` (never throws, `network` code) — fill the Retry gaps and add an offline banner in `KioskShell`. Device preferences live in `localStorage` on the iPad.

**Tech Stack:** Next.js 16.5, next-intl, React 19, Tailwind 4, Supabase, Vitest, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-15-m8-hardening-design.md`

## Global Constraints

- No new dependencies, no schema change, no offline mode.
- Guest-facing text goes through `messages/*.json`; new keys added to all 16 locale files (Claude-written, as M7) and `npm run check-messages` stays clean. Staff text is English-only (`staff.*` in en.json only).
- Playwright never calls Google or Gemini (MAPS_FAKE=1, AI_FAKE=1); outage tests abort requests with `page.route`.
- Touch targets ≥ 44 px; Arabic RTL respected.
- Never print `.env*` values.

## Review Focus

1. An error page inside Arabic: RTL and translated — covered in Task 1 test.
2. Retry after the network comes back actually succeeds (not just shows a button) — Task 2.
3. A session for stay A sending stay B's id in a body — Task 3.
4. QR input "Camera" must also stop the wedge listener, "Scanner" must not open the camera — Task 4.
5. Fault switch must be inert without `MAPS_FAKE=1` — Task 1 unit test.

---

### Task 1: Error pages

**Files:** Create `lib/test-fault.ts`, `app/kiosk/error.tsx`, `app/room/[token]/error.tsx`, `app/staff/error.tsx`, `tests/unit/test-fault.test.ts`, `tests/e2e/error-pages.spec.ts`. Modify `app/kiosk/room/page.tsx`, `app/kiosk/playground/page.tsx`, `app/kiosk/big-buns/page.tsx`, `app/room/[token]/page.tsx`, `messages/*.json`.

**Interfaces:** Produces `throwIfTestFault(page: 'room' | 'playground' | 'big-buns' | 'inbox'): Promise<void>` — throws `Error('test fault')` only when `process.env.MAPS_FAKE === '1'` and cookie `momo_fault` equals `page`. Messages `kiosk.errorPage.title`, `kiosk.errorPage.body`, `kiosk.errorPage.home`.

- [ ] Step 1: Unit tests (`isTestFault(env, cookie, page)` pure helper): true only with env `'1'` and matching cookie; false with env unset/`'0'`, other cookie, no cookie.
- [ ] Step 2: E2E: for `room` (signed-in stay), `playground`, `big-buns` with the cookie → `role=alert` visible with `en.kiosk.errorPage.title`, Try again + Home buttons ≥ 44 px; clear cookie, Try again → page renders normally. Same under `NEXT_LOCALE=ar` → `html[dir=rtl]` and the Arabic title. Inbox with fault → error page with Try again.
- [ ] Step 3: Run → FAIL. Implement. Run → PASS. Commit `feat(m8): translated error pages with Try again`.

### Task 2: Network outage and offline banner

**Files:** Create `components/kiosk/OfflineBanner.tsx`, `tests/e2e/outage.spec.ts`. Modify `components/kiosk/KioskShell.tsx`, callers lacking retry (at least `components/kiosk/malls/MallsScreen.tsx`, `components/kiosk/malls/MallScreen.tsx` brand search; audit Ask, Discover, Services, Reminder, Big Buns, Verify), `messages/*.json` (`kiosk.offline`).

- [ ] Step 1: E2E `outage.spec.ts`: for each live call — verify lookup, services send, reminder save, Big Buns pay, Ask, Discover search, route, airport routes, malls list, mall brand search, store page — abort its API route, trigger it, expect `en.errors.network` in a `role=alert`; unroute, use the retry path (Retry button, or the same submit), expect success. Offline banner: `context.setOffline(true)` → `role=status` with `en.kiosk.offline`; back online → gone.
- [ ] Step 2: Run → FAIL where gaps are. Add Retry (`ErrorState onRetry`) where missing; add `OfflineBanner` to `KioskShell`. Run → PASS. Commit `feat(m8): retry on every live call and an offline banner`.

### Task 3: Privacy isolation and idle

**Files:** Create `tests/e2e/privacy.spec.ts`; modify `tests/e2e/kiosk-shell.spec.ts` (idle mid-flow).

- [ ] Step 1: Two checked-in test stays A, B (`createTestReservation`, then check-in via verify). As A: `/api/kiosk/session`, `/kiosk/room`, `/kiosk/services` history, reminders list, orders — never contain B's surname, room or booking ID. POST request/reminder/order with B's reservation id / room in extra body fields → stored on A (check DB) or rejected. `/room/<A token>` shows A only; `/room/<random 32-hex>` and `/room/abc` → 404. Check B out; B's old cookie on requests/reminders/room → `not_verified`/`session_expired`. No cookie → refused.
- [ ] Step 2: Idle mid-flow: signed-in, idle past warning + countdown (clock API) → start screen and `/api/kiosk/session` reports no session.
- [ ] Step 3: Run. A failing case is a real bug: fix at the server (stay from session only). Commit `test(m8): privacy isolation and idle mid-flow`.

### Task 4: Device settings page

**Files:** Create `lib/kiosk/device-prefs.ts`, `app/staff/device/page.tsx`, `components/staff/DeviceSettings.tsx`, `tests/unit/device-prefs.test.ts`, `tests/e2e/staff-device.spec.ts`. Modify `components/staff/StaffTabs.tsx`, `components/kiosk/VerifyStep.tsx`, `messages/en.json` (`staff.device.*`, `staff.tabs.device`).

**Interfaces:** `type QrInput = 'camera' | 'scanner' | 'both'`; `readQrInput(storage: Pick<Storage,'getItem'> | null): QrInput` (default `'both'`, unknown → `'both'`); `writeQrInput(storage, v)`; key `momo.qrInput`.

- [ ] Step 1: Unit tests for read/write/defaults. E2E: staff signs in, `/staff/device` has tab "Device" current; pick Camera → `/kiosk/check-in` has no scanner listener (typing a token fast does nothing) and shows the camera panel; pick Scanner → no `video` element, wedge input works; Both → both. Sound test click → caption "Playing…" then back. Full screen button present; when `document.fullscreenEnabled` false → fallback text.
- [ ] Step 2: Run → FAIL. Implement. Run → PASS. Commit `feat(m8): device settings page for QR input, sound and full screen`.

### Task 5: Docs, verification, deploy

**Files:** Create `docs/operating-guide.md`, `docs/milestones/M8-test-list.md`. Modify `docs/deviations.md` (row 3 note), `docs/decisions.md` (M8 section), `docs/progress.md` (M8 build).

- [ ] Step 1: Write the docs (test list: 12 sections mapped to §08, each with steps, expected, automated coverage).
- [ ] Step 2: Full verification: lint, typecheck, vitest, check-messages, build, check-bundle, full Playwright. Commit `docs(m8): operating guide, showcase test script`.
- [ ] Step 3: Fast-forward main, push, confirm Vercel READY for the new SHA, live-check `/staff/device` redirects to login and a kiosk page renders.
