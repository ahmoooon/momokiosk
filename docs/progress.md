# MoMo Access — progress

| Milestone | Status |
|---|---|
| M1 Core stay | done (2026-12-11), awaiting iPad test |
| M2 In-stay | not started |
| M3 City | not started |
| M4 Ask MoMo AI | not started |
| M5 Big Buns | not started |
| M6 Malls | not started |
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

## Known limitations (M1)
- Running `npx playwright test` ends with Reset demo on the shared `momokiosk` database, so it wipes hand-made bookings. Do not run it during a demo.
- On iPad home-screen apps, Safari may ask for camera permission again after the app is closed. The scanner and the email + booking ID form remain available.
- Logo, room photos, room-type copy and rates are labelled placeholders.
- Payments are a demo only (always succeed, no card data).
- The keycard is simulated (no NFC).
- `HOTEL_PLACE_ID`, `HOTEL_LAT`, `HOTEL_LNG` are empty until M3.

## What the user supplies next
- The team's handwritten logo, approved photos, the real room types, rates and descriptions (any time; placeholders until then).
- M2 needs nothing new.
- Before M4: check the Gemini free-tier limits at https://aistudio.google.com/rate-limit.
