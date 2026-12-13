# M7 Languages Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Every kiosk screen works in all 16 languages, Arabic right-to-left, no overflow, staff-entered menu/event text translated.

**Architecture:** next-intl already loads `messages/<locale>.json` merged over English (cookie locale, `lib/i18n/request.ts`). Claude writes the 15 files; a validator guards placeholders and plurals. Staff content goes through one server helper (cache → bundled → Gemini batch → English).

**Tech Stack:** Next.js 16.5, next-intl, zod 4, `@google/genai` via `lib/ai/gemini.ts`, Supabase `translations_cache`, Vitest, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-14-m7-languages-design.md`

## Global Constraints
- Locales: `en, ms, zh-Hans, zh-Hant, ja, ko, th, id, ar, fr, de, es, ta, hi, vi, ru`; `ar` is `rtl`.
- No new dependencies; no paid APIs; Gemini never called in automated tests (`AI_FAKE` / injected client).
- Never translate: MoMo's, MoMo Access, Big Buns, The Playground, Grab, Google Maps, Gemini, Telegram, KLIA, place and mall names, RM amounts, booking/order references.
- Western digits in every locale. Staff pages stay English.
- Placeholders and ICU plural/select arguments identical to English; plural categories per language.
- Buttons ≥ 44 px tall; no text overflow at 820 px.
- Never edit applied migrations; `translations_cache` already exists (no migration needed).

## Review Focus
1. A translated plural missing `other` or using a category the language lacks → validator must reject (Task 1 test).
2. Staff edits a dish after its translation was cached → old translation must not show (Task 3 test: hash change).
3. Gemini returns fewer/more items or reorders → must not attach translations to the wrong dish (Task 3 test).
4. Locale cookie with an unknown value → English, no crash (Task 5 e2e).
5. Arabic: prices, booking IDs, QR captions and phone numbers must stay left-to-right inside RTL text (Task 6 e2e asserts `dir="ltr"` on price and booking ID).

---

### Task 1: Message validator

**Files:** Create `lib/i18n/check.ts`, `scripts/check-messages.ts`; modify `package.json` (`check-messages`); test `tests/unit/i18n-check.test.ts`.

**Interfaces — Produces:** `checkLocale(en: object, tr: object, locale: Locale): { missing: string[]; extra: string[]; errors: { key: string; reason: string }[] }`; `PLURAL_CATEGORIES: Record<Locale, string[]>` (from `Intl.PluralRules(locale).resolvedOptions().pluralCategories`, `zh-Hans`→`zh`).

- [ ] Step 1: Tests: extra key → `extra`; missing key → `missing`; `{name}` dropped → error `placeholders`; ICU that fails to parse (unbalanced `{`) → error `syntax`; plural without `other` → error `plural`; `ru` plural with `one/few/many/other` passes; `ja` plural with only `other` passes; `ar` plural with an unknown category `dual` → error.
- [ ] Step 2: Run `npx vitest run tests/unit/i18n-check.test.ts` → FAIL (module missing).
- [ ] Step 3: Implement with a small hand parser for ICU argument names and `plural`/`select` blocks (no new dependency). Placeholder compare: set of argument names equal. Script prints counts per locale, exits 1 on any `extra` or `errors` (missing is a warning).
- [ ] Step 4: Run → PASS. Step 5: commit `feat(m7): message validator`.

### Task 2: No hard-coded kiosk strings

**Files:** modify `eslint.config.mjs`, offending files under `app/kiosk`, `components/kiosk`, `messages/en.json`.

- [ ] Step 1: Add `react/jsx-no-literals` (`noStrings: true`, `ignoreProps: true`, `allowedStrings`: `·`, `★`, `−`, `+`, `×`, `→`, `←`, `%`, `:`, `/`, `(`, `)`, `–`) for `app/kiosk/**` and `components/kiosk/**`. Run `npm run lint` → list of offenders (the failing check).
- [ ] Step 2: Move each offender into `messages/en.json` keys (aria strings in props too, by grep for `aria-label="` / `alt="` / `placeholder="` with letters). Run lint → 0 problems; `npx tsc --noEmit`; affected Playwright specs.
- [ ] Step 3: commit `feat(m7): lint rule against hard-coded kiosk strings`.

### Task 3: Staff content in the guest's language

**Files:** Create `lib/i18n/content.ts`, `messages/content/` (`<locale>.json`, written in Task 5), tests `tests/unit/i18n-content.test.ts`, `tests/e2e/languages-content.spec.ts`; modify `app/kiosk/big-buns/page.tsx`, `app/kiosk/page.tsx`, `app/kiosk/playground/page.tsx`, the playground event page, `components/kiosk/big-buns/MenuItemCard.tsx` (English name under translated name), `lib/db/` (cache read/write in `lib/db/translations.ts`).

**Interfaces — Produces:**
- `type ContentField = { table: 'menu_items' | 'events' | 'big_buns_settings'; id: string; field: string; text: string }`
- `translateContent(fields: ContentField[], locale: Locale, deps?: ContentDeps): Promise<Map<string, string>>` keyed `${table}:${id}:${field}`, value = translated or English.
- `ContentDeps = { readCache, writeCache, bundled(locale): Record<string,string>, model(texts: string[], locale): Promise<string[]>, allow(): Promise<boolean>, timeoutMs: number }`; default `timeoutMs` 4000; `allow` = `registerRateHit('translate:global', 10, 600) === 0`.
- `sourceHash(text) = sha256(text)` hex.
- `localiseMenu(items: MenuItem[], locale): Promise<(MenuItem & { nameEn: string })[]>`, `localiseEvents(events: HotelEvent[], locale)`, `localisePromo(text, locale)`.

- [ ] Step 1: Unit tests (fake deps): `en` → no deps called; cache hit with matching hash used; cache hit with stale hash ignored and re-translated; bundled hit used with no model call; model called once for all misses in one batch, results written to cache; model returns wrong count → all English, nothing cached; model throws `AiBusy` → English; model slower than `timeoutMs` → English; `allow()` false → English, model not called; empty/whitespace output → English for that item.
- [ ] Step 2: Run → FAIL. Step 3: Implement. Model prompt: JSON array in, JSON array out (`responseMimeType: application/json`), glossary in system instruction, through `generateWithFallback` with `modelClient()`; under `AI_FAKE=1` a fake returns `"[<locale>] " + text` except texts starting `e2e-busy` → throws `AiBusy`.
- [ ] Step 4: Wire pages: translate fields: menu `name`, `description`; events `title`, `description`, `venue`, `requirements`; settings `promo`. Dish card shows translated name and, when it differs, the English name in small type.
- [ ] Step 5: E2E (ipad): Japanese cookie → Big Buns shows bundled Japanese for Classic Beef with "Classic Beef" underneath and no Gemini call (asserted by text: fake model output starts `[ja]`, bundled text does not); an `[e2e]` dish added via DB helper shows `[ja] …` (fake model) and after a second visit still `[ja]` from cache; an `[e2e] e2e-busy` dish shows English. Teardown removes `translations_cache` rows for `[e2e]` items (`source_id` of deleted items — delete cache rows where `source_table='menu_items'` and id not in `menu_items`).
- [ ] Step 6: Run unit + e2e → PASS. Commit `feat(m7): staff content in the guest's language`.

### Task 4: `scripts/translate.ts`

**Files:** Create `lib/i18n/translate-messages.ts`, `scripts/translate.ts`, `messages/.translate-state.json`; `package.json` `translate`; test `tests/unit/i18n-translate.test.ts`.

**Interfaces — Produces:** `planChunks(en, tr, state, size=60): { key: string; text: string }[][]` (keys whose English hash differs from state or missing in tr); `runTranslate({ locales, model, sleep, write, saveState })`; state = `{ [locale]: { [key]: hash } }`.

- [ ] Step 1: Tests: unchanged keys skipped; changed English re-queued; chunk size 60; invalid item (placeholder lost) retried once then left English and reported; state saved after each chunk (interrupt after chunk 1 → rerun starts at chunk 2); sleep 5000 ms between requests.
- [ ] Step 2: FAIL → Step 3: implement (model = fallback model first; validation via Task 1 per string) → PASS.
- [ ] Step 4: After Task 5, generate the state file from current files with `node scripts/translate.ts --mark-current` (no Gemini call). Commit `feat(m7): translate script for changed strings`.

### Task 5: The 15 locale files

**Files:** Create `messages/{ms,zh-Hans,zh-Hant,ja,ko,th,id,ar,fr,de,es,ta,hi,vi,ru}.json`, `messages/content/<locale>.json` (published menu names and descriptions, promo, category labels if not in messages, sample event titles/descriptions/venue/requirements); test `tests/unit/i18n-files.test.ts`, `tests/e2e/languages.spec.ts`.

- [ ] Step 1: Test `i18n-files.test.ts`: for every locale, `checkLocale` reports no `extra`, no `errors`, no `missing`; content files have a key for every published menu name/description and sample event text. Run → FAIL (files absent).
- [ ] Step 2: Write files one locale at a time (Python with `newline='\n'`, `ensure_ascii=False`), running `npm run check-messages` after each. Order: ms, zh-Hans, zh-Hant, ja (user can read these), then the rest.
- [ ] Step 3: E2E `languages.spec.ts` (ipad): for each locale, set cookie, open `/kiosk`, Discover, Big Buns, Ask MoMo: `html[lang]` matches, no text matching `/\{[a-zA-Z]+\}/`, the language pill shows the endonym; unknown cookie `xx` → English.
- [ ] Step 4: Run → PASS. Commit per batch `feat(m7): <locales> translations`.

### Task 6: Arabic right-to-left and long text

**Files:** Test `tests/e2e/languages-layout.spec.ts`; modify CSS/TSX as findings require.

- [ ] Step 1: E2E over every kiosk route (start, check-in, check-out, services, room, discover, malls, mall page, take me there, rides, playground + event, big buns + review, ask): Arabic → `html[dir=rtl]`, language pill visible, back control on the right side (bounding box x > half width), prices and booking IDs inside an element with `dir="ltr"`; German and Russian → for every `button, a[role=button], [role=tab], .chip` visible: `scrollWidth <= clientWidth + 1` and height ≥ 44.
- [ ] Step 2: Run → expect FAIL somewhere; fix with logical properties (`ms-/me-/ps-/pe-/start-/end-`, `rtl:` variants for arrows and slide direction), `dir="ltr"` on prices/IDs/phone numbers/QR captions, wrapping/`hyphens-auto`, shorter wording in that locale only if wrapping is not enough.
- [ ] Step 3: Screenshot pass in Arabic at 820 px of every route (scratch spec, deleted after); look at each; fix.
- [ ] Step 4: Run → PASS. Commit `feat(m7): Arabic right-to-left and long-text fixes`.

### Task 7: Docs, verification, merge, deploy

- [ ] Docs: `docs/milestones/M7-test-list.md`; `docs/decisions.md` M7 section; `docs/deviations.md` (#14: Claude wrote the files, Gemini script for later changes, user's decision 2026-12-14; staff pages English); `docs/progress.md`.
- [ ] Verify: `npm run lint`, `npx tsc --noEmit`, `npm test`, `npm run check-messages`, `npm run build`, `npm run check-bundle`, `npx kill-port 3000; npx playwright test`.
- [ ] Final self-review; Critical/Important fixed test-first.
- [ ] Commit, fast-forward main, push (standing approval), confirm Vercel READY, check `/kiosk` with `NEXT_LOCALE=ar` cookie returns `dir="rtl"` and `ja` returns Japanese.
