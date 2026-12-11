# MoMo Access — progress

| Milestone | Status |
|---|---|
| M1 Core stay | in progress |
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
