# M8 Hardening — design

Approved by the user on 2026-12-15 (device settings: option A, `/staff/device`).

## Intent

The demo goes in front of an examiner and clients on a real iPad and a real network. M8 makes every failure look deliberate: a clear, translated message and a way forward, never Next.js's bare error page. It also proves the privacy promise (one room can never see another) and gives the team the operating instructions and test script they run before the showcase.

## Goals

1. **Server-page failures.** `app/kiosk/error.tsx` and `app/room/[token]/error.tsx`: translated title and text, **Try again** (Next 16 `retry()`), and **Home** (kiosk) — inside the kiosk shell's look, 44 px+ targets. Staff pages get `app/staff/error.tsx` in English.
2. **Network outage on every live call.** Each kiosk call that goes to the network shows the translated `errors.network` text and a way to try again (a Retry button, or the original submit button still enabled). Calls that show an error with no way to retry get a Retry button. A slim **offline banner** (`navigator.onLine` + `online`/`offline` events) shows in the kiosk shell while the device is offline.
3. **Idle timeout** stays as built (90 s warning, 15 s countdown); the existing e2e test stays, plus one that idles mid-flow in a signed-in stay and checks the session is gone afterwards.
4. **Privacy isolation tests.** With two checked-in test stays A and B:
   - a session for A never returns B's name, room, requests, reminders or orders through any kiosk API or kiosk page;
   - body fields can't redirect a request/reminder/order to B (the server takes the stay from the session only);
   - room inbox `/room/<token>`: A's token shows only A; an unknown or malformed token is a 404;
   - after B checks out, B's old session gets `not_verified`/`session_expired` everywhere;
   - kiosk APIs without a session refuse.
5. **Device settings page `/staff/device`** (staff login; English; new staff tab "Device"):
   - **QR input:** Camera, Scanner, or Both (default Both). Saved in this browser's `localStorage` (`momo.qrInput`); the kiosk verify step reads it — Camera hides the wedge listener, Scanner hides the camera preview.
   - **Sound test:** a button that unlocks Web Audio inside the tap and plays the keycard detect + success beeps, with a visible "Playing…" caption (works muted too).
   - **Full screen:** a button calling `requestFullscreen` (webkit fallback); if unsupported, text pointing to Add to Home Screen + Guided Access in the operating guide.
6. **`docs/operating-guide.md`:** Guided Access setup, Add to Home Screen, hotspot backup, reset procedure (staff Reset demo), where demo credentials live (names only, never values), Google Maps daily quotas, device settings page, Telegram/Resend left for M9.
7. **`docs/milestones/M8-test-list.md`:** the full showcase test script, one numbered section per §08 checklist line (12 lines), each with steps, expected result and which automated test covers it.
8. **`docs/deviations.md`:** row 3 (no offline mode) already records the agreement; M8 adds the offline banner note to it.

## Non-goals / anti-goals

- No offline mode, no service worker caching (deviation 3).
- No new dependencies, no schema changes.
- No PIN or hidden guest-facing settings door (option B rejected).
- No retries in loops against Google or Gemini; outage tests mock the network.

## Approaches considered

- Device settings at `/staff/device` behind the existing staff login (**chosen**): no new secret, guests can't reach it; staff leave Guided Access to use it.
- Hidden `/kiosk/settings` with long-press + PIN: faster mid-demo but a new secret and a guest-facing door. Rejected.

## Builder's calls (Claude's, recorded here)

- Test-only fault switch to exercise server error pages: `lib/test-fault.ts` `throwIfTestFault(name)`, active only when the server runs with `MAPS_FAKE=1` (the Playwright server) and the `momo_fault` cookie names that page. Called from the kiosk room, playground, Big Buns and room inbox pages. Inert in production (env flag absent).
- QR input preference is per browser, not in the database: the setting belongs to the physical iPad.
- Offline banner text is translated (`kiosk.offline`), `role="status"`.
