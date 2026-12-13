# M7 Languages — design

Approved approach: 2026-12-14 (user). Status: awaiting approval of this document.

## 1. Intent
Guests from anywhere can use every kiosk screen in any of the 16 languages. The examiner and the clients will look at it, so what matters most is that nothing looks broken: no Arabic layout left-to-right, no German or Russian text spilling out of a button, no raw `{count}` placeholders. Small phrasing oddities are acceptable for a demo. The user reads Malay, Japanese and Chinese and can spot-check those.

## 2. Goals, non-goals, anti-goals
- Goals: 15 translated message files (`ms, zh-Hans, zh-Hant, ja, ko, th, id, ar, fr, de, es, ta, hi, vi, ru`); Arabic right-to-left on every kiosk screen; no overflow at 44 pt buttons; missing keys fall back to English; staff-entered menu and event text shown in the guest's language; a check that no user-facing string is hard-coded.
- Non-goals: human-reviewed translations; translating the staff pages (staff stay in English, **my call**: they are hotel staff on a laptop); translating Google place names, addresses or reviews (Google's own data; Places already returns names in the requested language where it has them).
- Anti-goals: spending the free Gemini allowance on the fixed wording (it is shared with Ask MoMo); a guest-visible broken placeholder; translating brand and place names.

## 3. Constraints
- No new dependencies, no paid APIs. Gemini is never called in automated tests (mocked).
- The brief names a Gemini script as the translator. **Deviation (user's decision, 2026-12-14):** Claude writes the 15 files directly during the build, so the Gemini allowance stays free and it finishes faster. The Gemini script still exists for later changes (§5.3). Recorded in `docs/deviations.md`.

## 4. Approaches
1. **Gemini script translates en.json** (brief): ~100–150 Gemini calls, may leave Ask MoMo "busy" for a day and take two days. Low Claude usage.
2. **Claude writes the files directly, script for later changes** — chosen by the user: no Gemini use for fixed wording, done during the build; uses more of the user's Claude usage.
3. Translate live while guests use the kiosk: slow, burns quota, the brief asks for files. Rejected.

## 5. Design

### 5.1 Fixed wording (`messages/<locale>.json`)
- Same key tree as `en.json`, all ~705 strings. Placeholders (`{name}`), ICU plurals and selects are kept exactly; plural categories follow each language (e.g. Arabic zero/one/two/few/many/other, Russian one/few/many/other; Chinese, Japanese, Korean, Thai, Vietnamese, Malay, Indonesian use `other` only).
- Never translated (glossary): MoMo's, MoMo Access, Big Buns, The Playground, Grab, Google Maps, Gemini, Telegram, KLIA, place and mall names, RM amounts, booking/order references.
- Numbers stay Western digits in every language, including Arabic (**my call**: prices, room numbers and booking IDs must match what reception and receipts show).
- `npm run check-messages` (new script, also a unit test): every locale has exactly en.json's keys (extra keys fail; missing keys are reported), every string parses as ICU, and its placeholders and plural/select arguments match English.

### 5.2 Staff-entered content (menu, events)
- Shown in the guest's language when available, otherwise English. Dish names: translated name with the English name underneath in small type (**my call**: the counter and receipts use the English names).
- Lookup order per field: `translations_cache` (matching `source_hash` of the English text) → bundled translations of the published menu and sample events (`messages/content/<locale>.json`, keyed by the English text, written by Claude now, so Reset demo content needs no Gemini) → Gemini → English.
- Gemini: one request per screen and locale for all missing fields together (not one per item), through the existing `lib/ai/gemini.ts` fallback chain; at most 4 s, after which the page shows English and nothing is retried in that request. Results go into `translations_cache`. A global limit (10 translation calls per 10 minutes) protects Ask MoMo's allowance. Staff editing a dish changes its hash, so the old translation is no longer used.
- Gemini output is checked like 5.1 (same item count, non-empty); anything doubtful stays English.

### 5.3 `scripts/translate.ts`
- `npm run translate [-- --locale de]`: finds keys whose English is new or changed since the last run (hashes in `messages/.translate-state.json`), sends them in chunks of ~60 with their key paths as context and the glossary, throttled (one request every 5 s, backup model first), validates per 5.1, writes the locale file, and saves state after each chunk so it resumes. Keys that fail validation twice stay English and are listed.
- Not run during M7 (Claude's files are current; the state file is written to match them). Tested with a fake Gemini.

### 5.4 Arabic right-to-left
- `<html dir="rtl">` already switches. Every kiosk screen is checked at 820 px in Arabic: logical CSS (`ms-/me-/ps-/pe-/start/end`) instead of left/right; arrows and back/forward slides mirrored; maps, QR codes, phone numbers, prices and booking IDs stay left-to-right (`dir="ltr"` on those bits).
- Screenshot pass of every kiosk screen in Arabic; fixes as found.

### 5.5 Long text
- Playwright renders every kiosk screen in German and Russian at 820 px and asserts no button or chip text overflows its box (scrollWidth ≤ clientWidth) and every button is still ≥ 44 px tall. Fixes: wrapping, `hyphens: auto`, shorter wording in that language where needed.

### 5.6 Language switch and hard-coded strings
- The language pill is already in the kiosk top bar on every screen; a test visits each kiosk route and finds it.
- Hard-coded strings: ESLint `react/jsx-no-literals` (from the existing Next ESLint config, no new dependency) on `app/kiosk` and `components/kiosk`, allowing symbols such as `·`, `★`, `−`, `+`. Existing offenders move into messages.

### 5.7 Tests
- Unit: check-messages on all 15 files; content lookup order; Gemini batch parsing and validation; translate script resume and validation with a fake Gemini.
- E2E: all 16 locales render the start screen, Discover, Big Buns and Ask MoMo with no English fallback text where a translation exists and no `{` placeholders; Arabic `dir=rtl` and mirrored layout on every kiosk route; German/Russian overflow sweep; menu shown in Japanese from bundled content without any Gemini call; an edited dish with Gemini mocked busy shows English.

## 6. Left to the builder
Exact wording per language, which screens need layout fixes, the jsx-no-literals allow list, fixture contents.

## 7. Risks
- Translation slips the user can't read (Thai, Tamil, Hindi, Arabic…): accepted for the demo; the user spot-checks ms, ja, zh.
- Claude usage: writing ~10,000 strings is a large share of the session's output; files are written one locale at a time so an interruption loses at most one.
