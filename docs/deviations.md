# Deviations from the original specification

The brief (`docs/implementation-prompt.md`) is the source of truth. Where it differs from the original documents (`MoMos_Software_Development_Requirements.docx`, `hotel_services_overview.txt`), the brief wins. Recorded here so nobody is surprised.

| # | Original spec | What MoMo Access does | Why |
|---|---|---|---|
| 1 | Check-in fallback: booking reference + surname (spec §03) | Fallback is **email + booking ID**; the main path is the booking QR code | Brief. Email + a random booking ID is much harder to guess than a surname; a room number never grants access. |
| 2 | Big Buns food ordering "not required unless agreed" (spec §06) | Big Buns ordering is **in scope** (M5) | Brief M5. |
| 3 | Offline demo mode (spec §07) | **No offline mode** | Brief / M8. The demo always runs online. M8 adds only a "No connection" banner and Try again on every live call; nothing is cached for offline use. Hotspot backup: operating guide §3. |
| 4 | WhatsApp and SMS notifications | **Telegram** replaces WhatsApp; **no SMS** | Brief (cost rule: everything runs at USD 0). |
| 5 | — | In M1 the kiosk dashboard shows the later services as tiles marked **"Available soon"** | Accepted default during M1 design, so the final layout is visible from the first milestone. |
| 6 | Venue photos: "labelled placeholder – awaiting approved photo" until real photos arrive | **Licensed stock photos** (Wikimedia Commons, CC0 / CC BY / CC BY-SA) stand in, with credits on the kiosk and at `/credits` | User-approved 2026-12-12: the placeholders made the app look empty. AI-generated venue photos stay banned. |
| 7 | Separate 16-language Welcome screen before the dashboard | **One start screen**: greeting, check-in/out and services together; languages open from the top-bar pill | User-approved 2026-12-12 ("follow v4"). One fewer tap; every language is still one tap away on every screen. |
| 8 | — | Tile names "Hotel help" (was Hotel Services), "Rides" (was Transport / Airport), "Your room" on the start-screen tile (the page stays "Room information") | v4 copy; "Room information" does not fit the small tile at 820 px. |
| 9 | Take Me There offers cycling | **No Cycle tab** | Brief: "cycling only if supported". Google's Routes API returned no bicycle route in Kuala Lumpur (checked 2026-12-13). |
| 10 | Grab booking hand-off | **No deep link**: official grab.com and app-store QR codes, the drop-off address as a QR to paste, and four steps | Grab documents no deep link that pre-fills a trip (research 2026-12-13). The kiosk never books or opens Grab. |
| 11 | Order food and drinks from Big Buns | **Alcohol is listed but can't be ordered on the kiosk**: it says to order at the Big Buns counter (ID may be required) | User-approved 2026-12-13. An unattended kiosk can't check age. |
| 12 | Menu prices "subject to service charge and the prevailing government taxes" | The note is shown, but **no service charge or tax is added**; the demo charges the listed prices | No rates are published; inventing them is not allowed (brief). |
| 13 | Store lists for malls near the hotel | **Official store directories only for Pavilion Kuala Lumpur and The Exchange TRX**; other malls show Google Maps results and their website | User-approved 2026-12-14. Suria KLCC and Sunway Putra (checked 2026-12-14) load their directories with JavaScript, so they can't be read without a headless browser, which is outside the allowed dependencies; other malls weren't imported. Tenants are never invented. |
| 14 | Translations through Gemini | **Claude wrote the 15 translation files directly**; `npm run translate` (Gemini) handles later changes to English. Staff pages stay in English | User-approved 2026-12-14 ("free and finishing faster"). Writing them directly costs no Gemini quota and finished in one session; every file passes the same validator a Gemini result would. Staff are trained in English. |
