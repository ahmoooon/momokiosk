# Deviations from the original specification

The brief (`docs/implementation-prompt.md`) is the source of truth. Where it differs from the original documents (`MoMos_Software_Development_Requirements.docx`, `hotel_services_overview.txt`), the brief wins. Recorded here so nobody is surprised.

| # | Original spec | What MoMo Access does | Why |
|---|---|---|---|
| 1 | Check-in fallback: booking reference + surname (spec §03) | Fallback is **email + booking ID**; the main path is the booking QR code | Brief. Email + a random booking ID is much harder to guess than a surname; a room number never grants access. |
| 2 | Big Buns food ordering "not required unless agreed" (spec §06) | Big Buns ordering is **in scope** (M5) | Brief M5. |
| 3 | Offline demo mode (spec §07) | **No offline mode** | Brief / M8. The demo always runs online. |
| 4 | WhatsApp and SMS notifications | **Telegram** replaces WhatsApp; **no SMS** | Brief (cost rule: everything runs at USD 0). |
| 5 | — | In M1 the kiosk dashboard shows the later services as tiles marked **"Available soon"** | Accepted default during M1 design, so the final layout is visible from the first milestone. |
