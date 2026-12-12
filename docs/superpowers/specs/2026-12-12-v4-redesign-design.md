# MoMo Access v4 redesign — design

Status: approved by the user, 2026-12-12.
Source of the look: the approved mockup `.superpowers/brainstorm/1877-1797059052/content/momo-v4.html` (shown at the design-preview server), its screenshots, and `credits.html` in the same folder.

## Intent

The user finds the shipped M1/M2 look (white paper, black type, hairlines, colour only in icons) "too empty" and "painful to look at". They picked the colourful, playful v4 mockup and asked to replicate it in the real app now, before M3, so every later milestone is built in it. Success: the deployed kiosk looks like the mockup at 820×1180, and every other screen (kiosk flows, phone room page, staff, booking) clearly belongs to the same family.

## Goals

- The kiosk home matches v4: photo hero with a greeting, MoMo's wordmark, KL clock, language pill, spinning "skip the queue" sticker, peach **Check in** and butter **Check out** slabs, an ink ticker, "While you're here" photo and colour tiles, and a footer line.
- One shared visual system (colours, fonts, borders, shadows, radii, motion timings) used by every screen.
- Every existing feature keeps working exactly as today: same flows, same data, same APIs, same rules.

## Non-goals

- No new features. Big Buns, Ask MoMo, Discover KL and Rides stay unbuilt (M3–M5); they only get their v4 tiles.
- No copy rewrite beyond the names and lines this design lists.
- No new npm dependencies. Fonts come from `next/font/google` (already used for Archivo).

## Anti-goals (a failure even if it "works")

- Fake information on screen: invented opening hours, a "live DJ" that isn't in the events table, a sample chat answer that looks real.
- Losing kiosk usability: touch targets under 56 px, text under 4.5:1 contrast, motion that ignores "reduce motion", broken right-to-left Arabic.
- A home screen that scrolls at 820×1180 or 1080×1920.

## Decisions already made by the user

- Apply v4 to the whole app now, before M3 ("DO THAT THEN"; "replicate the one from the localhost").
- **Follow v4: no separate language screen.** The greeting home is the kiosk start screen; languages open from the pill at the top.
- Licensed stock photos are allowed as listed stand-ins until real MoMo's photos arrive (overrides the brief's "labelled placeholder" rule; AI-generated venue photos remain banned).
- Palette: butter `#fbce81`, sage `#94a497`, peach `#f59b7e`, cream `#FFF8EC`, ink `#26302a`.

## Approaches considered

1. **Restyle in place (chosen).** Replace the theme tokens, rebuild the shared components (Button, Tile, Badge, Modal, TopBar, VerifyStep, form fields) in v4 style, rebuild the kiosk home from the mockup, then carry the style screen by screen. All motion in CSS, as the mockup does.
2. Paste the mockup page in. Rejected: static HTML with invented text, no i18n, no data, its own scripts; it would sit beside the real screens instead of replacing them.
3. Add an animation library (Motion). Rejected: a new dependency for nothing the mockup needs; every v4 effect is plain CSS.

## Visual system (tokens)

Replace the "lobby wayfinding" tokens in `app/globals.css` (`@theme`).

- **Colour:** cream `#FFF8EC` (page ground), ink `#26302a` (text, borders, hard shadows, ticker), butter `#fbce81`, sage `#94a497`, peach `#f59b7e`, white `#ffffff` (rows and inputs on cream), muted ink `#4f5c53` (secondary text), focus ring = ink, 4 px, offset 5 px (as in the mockup).
  - Contrast (measured): ink on cream 12.9, butter 9.3, peach 6.4, sage 5.2, white 13.7. Muted ink on cream 6.7, white 7.0, butter 4.8. **Muted ink is never used on sage or peach** (2.7 and 3.3).
  - Status colours become fills with ink text plus the text label: confirmed = butter, checked in = sage, checked out = cream with ink border, cancelled = peach, pending = butter, in progress = white with ink border and a pulsing peach dot, completed = sage. Colour never carries meaning alone.
- **Type:** Bricolage Grotesque (display: headings, slab titles, tile titles, numbers; weight 800, letter-spacing −0.03em, `wdth` 88 for the big greeting) and Figtree (text: 600 for body, 700 for buttons). Both via `next/font/google`, Latin + Latin-ext subsets (+ Vietnamese where the font has it). System fallbacks stay for CJK, Thai, Arabic, Tamil, Devanagari and Cyrillic. Kiosk sizes stay `clamp()`-based so 820 px and 1080 px need no code change; the mockup's px sizes at 820 px are the targets (greeting 86, slab title 50, section title 32, sheet/page title 46–56, body 18–24, small 15–17).
- **Shape:** chunky. Primary surfaces have a 3 px ink border and a hard ink drop shadow (`0 7px 0` slabs, `0 5px 0` tiles, `0 6px 0` buttons, `0 4px 0` small buttons). Radii: slabs 30, tiles 24, buttons and rows 22, cards 30, pills full. Inputs: white, 3 px ink border, radius 16, min height 56 (kiosk) / 44 (staff, booking).
- **Press:** "press-down": on `:active` the element moves down by its shadow depth and the shadow collapses to 1 px, at once (0 ms); it springs back over 140 ms (`cubic-bezier(.25,.46,.45,.94)`). Hover lift (−3 px, deeper shadow) only under `(hover:hover) and (pointer:fine)`, on a still wrapper (no edge flicker).
- **Motion tokens** (copied from the mockup): enter `cubic-bezier(.22,1,.36,1)`, move `cubic-bezier(.32,.72,0,1)`, expo `cubic-bezier(.19,1,.22,1)`, back `cubic-bezier(.34,1.56,.64,1)`; press .14 s, hover .15 s, menu .2 s / out .14 s, text swap .32 s / out .15 s, page .38 s / back .3 s, sheet .38 s / out .28 s, card .34 s.
- **Grain:** the mockup's subtle SVG noise overlay (opacity .13, multiply) on kiosk screens only.
- **Reduced motion** (as in the mockup): loops stop (hero slideshow → first photo, sticker, ticker, pulsing dots, scan beam, typing cursor); entrances, slides and sheets become fades; press feedback stays.

## Kiosk

### Start screen (`/kiosk`) — replaces Welcome and the dashboard

Matches the v4 home screenshot.

- **Hero** (≈470 px tall at 820 px; grows with height at 1080×1920): crossfading photos with a slow zoom (21 s loop): KL skyline, then the rooftop bar. Ink gradient overlay as in the mockup so cream text stays ≥ 4.5:1.
- **Top row on the hero:** wordmark "MoMo's" (apostrophe in butter), KL time (updates each minute, "KL" label), language pill (cream outline; opens the language menu).
- **Greeting:** "Welcome to MoMo's Kuala Lumpur" and "Good morning." (05:00–11:59 KL) / "Good afternoon." (12:00–17:59) / "Good evening." (18:00–04:59). Text swap animation when it changes.
- **Sticker:** 150 px butter circle, circular text "skip the queue ✦ check in here ✦", ink arrow; spins every 30 s; a link to check-in (accessible name "Check in"). In right-to-left it sits on the left.
- **Slabs:** peach **Check in** ("Scan the QR in your booking email, or type your email instead.") with the tilted QR card and scan-line flourish; butter **Check out** ("Settle up and drop your key.") with the key. Grid 1.65fr / 1fr, overlapping the hero by 64 px.
- **Ticker:** tilted ink band (−1.6°), cream text, butter ✦ separators, 38 s loop, pauses while touched. Content: real upcoming Playground events only ("The Playground: {title}, {day/time}"). No events → no ticker (the layout closes the gap). Never Big Buns hours or other invented lines.
- **"While you're here"** + "Tap a card". Grid (12 columns, 2 rows filling the remaining height):
  - Row 1: **Big Buns** (photo, 6 cols, butter "To your room" tag), **The Playground** (photo, 6 cols, "live" chip with the next event's real start, e.g. "Tonight · 6:30 pm" / "Tomorrow · 3 pm"; hidden when none).
  - Row 2: **Ask MoMo** (butter, 3 cols, speech bubble that types sample questions), **Discover KL** (photo, 3 cols), **Hotel help** (sage, bell icon, 2 cols), **Rides** (peach, taxi icon, 2 cols), **Room information** (cream, key icon, 2 cols). *(v4 had 6 tiles; Room information is added as a third icon tile.)*
- **Footer:** "Need a person? Our team is at the front desk." and "16 languages".
- **Entrance:** once each time the screen resets for a new guest (first load, idle reset, Done): staggered rise (0–660 ms delays from the mockup), hero zoom-out, sticker spins in. Not replayed on ordinary back-navigation to the start screen.
- Tile names follow v4: "Hotel help" (was Hotel Services; the request flow's page title changes with it) and "Rides" (was Transport / Airport). "Room information" keeps its name. *(Builder's call: the user asked to replicate v4.)*

### Services that aren't built yet

Big Buns, Ask MoMo, Discover KL and Rides look exactly like v4 and are tappable. Tapping opens the v4 detail sheet (grows from the card): photo header, title, one-line description of what it will do, and a clear "Coming soon" line. No sample menus, prices or chat answers. Closing returns to the start screen. *(Builder's call recorded: chosen over a flat disabled tile, so the screen stays alive without pretending.)*

### Language menu

From the pill, grows from its top corner (scale .95 → 1, 200 ms). 16 languages in two columns of 56 px rows, butter for the current language, sage on press. Choosing a language swaps the text in place. Idle reset and Done return to English (unchanged behaviour).

### Inner kiosk screens (check-in, check-out, Hotel help, The Playground, Room information)

- **Top bar** (cream): round 64 px back button (ink border) when there's a step to go back to, page title in Bricolage 46 px, then on the right: guest chip (butter pill "Room 103 · End session" when verified), round home button, language pill (ink outline). Home still ends the session.
- **Page change:** new screen slides in from the right over the start screen (300 ms, move curve), back slides in from the left (260 ms). Reduced motion: fade. (Shortened from 380/300 ms on 2026-12-12 after on-device feedback that navigation felt laggy.)
- **Scan step** (`VerifyStep`, used by check-in, check-out and in-stay): lead line, camera card (radius 34, dark) with butter corner frame and peach scanning beam over the live camera; "found" state: corners close in and turn sage, check mark draws, then the booking card slides up from the bottom (cream, ink border, hard shadow): "Booking found", "Welcome, {first name}.", facts row (Room, Stay, Room type), primary button. The manual entry button below the camera: cream, 76 px: "No QR code? Type your email and booking ID".
- **Check-in keycard:** peach "Make my key card" button turns butter while busy and sage when done; existing sounds, progress and status light kept and restyled.
- **Hotel help** (the request flow): short photo header (towels), item rows as white 76 px rows with ink border (v4 sheet rows) or a 2-column grid of the same rows; quantity stepper with 76 px round ink-bordered − / + and a big Bricolage number; notes textarea; summary as a v4 booking-style card; send button peach.
- **The Playground:** list cards with photo (the rooftop photo is the stand-in for every event until events have images), Bricolage title, time · venue, fee chip and availability chip; detail page uses the v4 sheet layout (photo header, title, facts as rows, peach "Remind me", register QR card).
- **Room information:** big Bricolage room number on butter, QR card, sage Done button.
- Errors and alerts: peach-bordered card with ink text (not red text on cream).

## Phone room page (`/room/<token>`)

Cream page; header band in sage with "Hi {first name}", Bricolage "Room {n}" and the stay dates; event banner as a butter card with the pulsing dot; sections (Requests, Event reminders, Charges) as white cards with 3 px ink border and radius 22; status pills from the token set; "Updated …" in muted ink. Live refresh behaviour unchanged.

## Staff (`/staff`, `/staff/requests`, `/staff/events`, login)

Same palette and fonts, calmer: no grain, no sticker, no ticker, no entrances. Header with the wordmark; tabs as pills (active = ink fill, cream text). Tables on white with a 3 px ink border and radius 16, ink header row in butter. Buttons use the chunky style with the small (4 px) shadow and 44 px height. Modals: cream, ink border, hard shadow, radius 24. Filter chips as pills.

## Booking site (`/book`, confirmation)

Photo hero (skyline) with the wordmark and a short line; the search form in a cream card with ink border and hard shadow overlapping the hero; room-type cards in the tile style as colour blocks (Queen butter, Twin sage, Family Loft peach) with the Bricolage name and a line icon — no licensed room photos exist, so none are used; peach primary buttons; confirmation as a v4 booking card with the QR in a tilted cream frame.

## Photos (stand-ins, listed with licences)

Copied from the brainstorm folder into `public/photos/` (960 px and 500 px versions), each listed on a credits page and in `docs/decisions.md`:

| Use | File | Source | Licence |
|---|---|---|---|
| Hero 1, booking hero | photo-f124863920 | Wikimedia: Kuala_Lumpur_skyline_long_exposure.jpg (unknown author) | CC0 |
| Big Buns tile | photo-f156680466 | Wikimedia: Cultivated_hamburger,_2013.jpg (Mosa Meat) | CC BY 4.0 |
| Hero 2, Playground tile, event stand-in | photo-f82085892 | Wikimedia: Saigon_Saigon_Rooftop_Bar-March_2014.jpg (BaonguyenCaravelas) | CC BY-SA 4.0 |
| Discover KL tile | photo-f110640823 | Wikimedia: Nasi_lemak_on_banana_leaf.jpg (Jpatokal) | CC BY-SA 4.0 |
| Hotel help header | photo-m61777177 | Wikimedia: Kelly_Sikkema_2016-03-09_(Unsplash).jpg (Kelly Sikkema) | CC0 |
| Rides sheet | photo-f46382384 | Wikimedia: KLIA_Ekspres-2015-01-12.jpg (Bigbug21) | CC BY-SA 4.0 |

The mockup's bedroom photo (`photo-m61856012`, the scan background and a hero slide) has **no recorded licence**; it is not used. The real camera feed fills the scan card anyway. If the user wants a third hero photo, it must come with a licence.

CC BY and CC BY-SA require attribution: a "Photo credits" link in the kiosk footer opens a credits sheet (author, licence, link), and `/credits` lists the same for the web pages.

## Copy changes

New strings (English, in `messages/en.json`): greeting lines (3), "Welcome to MoMo's Kuala Lumpur", sticker text, slab hints, "While you're here", "Tap a card", footer lines, "Coming soon" sheet texts for the four unbuilt services (one line each, describing what they will do), Ask MoMo sample questions (typed in the bubble, clearly questions, never answers), "Booking found", "Welcome, {firstName}.", "Make my key card", "No QR code? Type your email and booking ID", "Photo credits". The existing Welcome strings (16-language list title, Continue) are removed or moved to the language menu.

## Behaviour changes (all else stays)

- `/kiosk` is the start screen. `/kiosk/home` redirects to `/kiosk`. Every "go home" (Home button, End session, Done, idle reset, auto-return) lands on `/kiosk`; idle reset and Done also reset the language to English and replay the entrance.
- The language picker is the menu from the pill (same 16 languages, same cookie).

## Constraints

- Kiosk: 56 px minimum targets, ≥ 8 px between targets, contrast ≥ 4.5:1 (≥ 3:1 for large display text and icons), visible focus, `touch-action: manipulation`, safe-area padding, RTL mirrored, reduced motion honoured.
- Start screen fits without scrolling at 820×1180 (iPad Air, Safari home-screen app) and 1080×1920 (Chrome kiosk).
- Performance: hero photos as optimised WebP/JPEG via `next/image` with `priority` for the first slide; animations on `transform`/`opacity` only (the circular sticker text is an SVG rotated as a whole).
- No server secrets, no new paid services, no new dependencies.

## Testing

- Existing e2e tests keep their meaning; selectors and copy that change are updated (Welcome screen tests become start-screen tests: language menu, idle reset back to `/kiosk` in English, tiles).
- New checks: start screen has no vertical scroll at both kiosk sizes; every interactive element ≥ 56 px; unbuilt tiles open a "Coming soon" sheet and nothing else; ticker shows a real event title and disappears with no events; reduced-motion run shows the first hero photo and no running animations; Arabic flips the layout.
- Screenshots of every kiosk screen at 820×1180 compared side by side with the mockup screenshots before calling it done.
- Docs: `docs/decisions.md` design-tokens section rewritten; `docs/deviations.md` rows for stock photos (user-approved) and the merged start screen; a short manual test list for the iPad.

## Left to the builder

- Exact component boundaries and file layout; reuse the existing components where they fit.
- Pixel tuning at 1080×1920 (keep proportions; grow the hero and tile rows).
- How the start-screen entrance knows "new guest" (e.g. a flag set by the reset path).
- Exact wording of the four "Coming soon" descriptions and Ask MoMo sample questions, within the copy rules above.
