# M8 showcase test script (spec §08 acceptance checklist)

Production: **https://momoaikiosk.vercel.app**. Devices: the kiosk **iPad** (Home Screen app, portrait, Guided Access off while testing), a **laptop** for `/staff` and `/book`, and a **phone** for scanning QRs. Start with **Reset demo** (operating guide §4) and a fresh QR sheet.

Each section is one line of the spec's §08 checklist. Tick a step when its *Expect* holds. "Automated" names the Playwright spec that checks the same thing on every build (with Google and Gemini faked).

## 1. Fictional booking on the laptop
1. Laptop → `/book` → pick dates and a room type → fill a name and an email you control → pay with the demo card.
   *Expect:* a confirmation with a unique booking ID (MOMO-XXXX-XXXX) and a booking QR.
2. Book again with the same details. *Expect:* a different booking ID and QR.
- Automated: `book.spec.ts`.

## 2. Retrieve the booking on the iPad
1. iPad → **Check-in** → type the email and booking ID from step 1.1 → Find booking. *Expect:* the stay details for that booking.
2. Back → Check-in → hold the booking QR (on the laptop screen or phone) to the front camera. *Expect:* found within a few seconds. If camera permission is refused, the screen says so and the form still works.
3. With a barcode scanner: `/staff/device` → *Scanner only* → scan the QR. *Expect:* found; no camera preview. Set it back to *Camera and scanner*.
4. Type a wrong booking ID 5 times. *Expect:* "Too many attempts. Please wait 5 min…".
- Automated: `checkin.spec.ts`, `lookup-api.spec.ts`, `staff-device.spec.ts`.

## 3. Simulated key card
1. Continue the check-in → confirm → **Simulate scan**. *Expect:* one beep + LED flash, an encoding progress bar (~3 s), then two beeps and "Keycard ready".
2. Laptop → `/staff` → the booking shows **Checked in**. Reload: still checked in.
3. No sound? `/staff/device` → Sound test (operating guide §1).
- Automated: `checkin.spec.ts`, `staff-device.spec.ts` (sound test).

## 4. Two towels → staff → inbox
1. iPad → **Hotel services** → Towels → quantity 2 → Next → Next → verify → Send. *Expect:* "Request sent", status Pending.
2. Laptop → **Requests** tab: the request appears within a few seconds without reloading → **In progress** → **Completed**.
3. Phone → scan the room-page QR from **Your room** on the iPad. *Expect:* the request shows Completed (live).
- Automated: `services.spec.ts`, `staff-requests.spec.ts`, `room.spec.ts`.

## 5. Playground reminder
1. iPad → **The Playground** → open an upcoming event → **Remind me** → verify if asked. *Expect:* "Saved to your room page".
2. Phone (room page from 4.3). *Expect:* the event is listed under reminders.
- Automated: `playground.spec.ts`.

## 6. Ask MoMo: a nearby mamak open now
1. iPad → **Discover KL** → Ask → "A mamak near the hotel that's open now?". *Expect (within about a minute):* a reply naming places, each with a source line ("Google Maps, checked HH:MM") and today's hours; pins on the map.
2. Tap a place → its route screen. *Expect:* real distance and time.
- Automated: `ask.spec.ts`, `ask-api.spec.ts` (Gemini faked).

## 7. Malls within 20 km → Pavilion
1. iPad → Discover KL → **Malls**. *Expect:* malls within 20 km, Show more for the next page; "Store directory imported" on Pavilion and The Exchange TRX.
2. Open **Pavilion Kuala Lumpur**. *Expect:* photos, week hours with today marked, straight-line and road distance, the official directory with its date and store count, and a QR to it.
3. Search "Prada" in the mall. *Expect:* stores labelled *Listed in mall directory, as of …* and/or *Confirmed on Google Maps*; open one → lot and level from the directory.
- Automated: `malls.spec.ts`, `malls-api.spec.ts`, `staff-malls.spec.ts`.

## 8. Walking, driving and transit
1. Open any place → **Take me there**. *Expect:* origin is MoMo's; Walk shows distance + time and a line on the map.
2. Switch to **Drive**, then **Transit**. *Expect:* each recalculates; transit lists lines, stops and the final walk.
- Automated: `discover.spec.ts`, `maps-api.spec.ts`.

## 9. Directions QR on a separate phone
1. On the route screen, scan the Google Maps QR with the phone. *Expect:* Google Maps opens with the same destination and the same travel mode.
- Automated: `discover.spec.ts` (QR payload).

## 10. Airport: route and Grab guidance
1. iPad → **Rides** → pick **KLIA Terminal 1**, then **klia2**. *Expect:* car and train routes with times; fares only where Google gives them.
2. Grab panel. *Expect:* "Getting a Grab" with the app QRs, the drop-off address QR and four steps; no booking on the kiosk.
- Automated: `rides.spec.ts`.

## 11. Languages, Arabic, touch targets, portrait
1. Language pill → 日本語 / 中文 / Bahasa Melayu: open five screens each. *Expect:* everything translated, no `{placeholders}`.
2. العربية: layout mirrors; prices and booking IDs read left to right.
3. Deutsch / Русский: no label cut off; every button at least finger size.
4. Hold the iPad in portrait throughout. *Expect:* nothing needs sideways scrolling.
- Automated: `languages*.spec.ts`, `design-system.spec.ts`, `start-screen.spec.ts`. Details: `M7-test-list.md`.

## 12. Check-out, idle, failed lookup, outage, privacy
1. **Check-out:** iPad → Check-out → verify the checked-in guest → settle the balance with the demo card → Done. *Expect:* laptop shows **Checked out**; the room page says the stay has ended.
2. **Idle reset:** start a flow in Arabic, then leave the iPad. *Expect:* at 90 s a warning with a 15 s countdown, then the start screen in English; the guest is signed out (Your room asks to verify again).
3. **Failed lookup:** Check-in with a made-up booking ID. *Expect:* "We couldn't find that booking…", form kept.
4. **Network outage:** turn on Airplane Mode on the iPad. *Expect:* the dark "No connection" banner. Tap Discover KL / a mall. *Expect:* "We couldn't connect…" with **Try again**. Airplane Mode off → Try again → it loads; the banner goes.
5. **Error page:** (automated only; it needs a server fault) every failing kiosk page shows "This screen didn't load" with Try again and Back to start.
6. **Privacy:** check in guest A on the iPad and note the room; tap End session; check in guest B. *Expect:* B's screens, room page QR and requests show only B. A's room page URL shows only A. Typing a room number never opens a room.
- Automated: `checkout.spec.ts`, `kiosk-shell.spec.ts` (idle, including mid-flow), `checkin.spec.ts`, `outage.spec.ts`, `error-pages.spec.ts`, `privacy.spec.ts`.

## M8 additions to check once
13. `/staff/device` on the iPad: the three QR choices save and survive a reload; Sound test beeps; Full screen button or the Guided Access hint.
14. Read `docs/operating-guide.md` with the team and do its §8 five-minute check.
