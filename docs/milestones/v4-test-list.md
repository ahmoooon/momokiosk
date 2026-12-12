# v4 look-and-feel test list (iPad)

Production: **https://momoaikiosk.vercel.app/kiosk** on the iPad Air (home-screen app, portrait). Tick each step; note the step number if something looks wrong. Don't run the automated tests while testing (they end with Reset demo).

## Start screen
1. Open the kiosk. The screen fills the iPad with no scrolling: skyline photo, **MoMo's**, the KL time, **English** pill, "Welcome to MoMo's Kuala Lumpur" and a greeting that matches the time of day (morning before 12:00, afternoon until 18:00, evening after).
2. Everything rises in once: photo, greeting, the yellow sticker spins in, then the two big cards, the black news strip and the service cards.
3. The yellow sticker keeps turning slowly. Tap it: Check in opens.
4. Tap **Check in** (peach card): the check-in screen slides in from the right. Tap the round Home button: the start screen slides back in and the entrance plays again.
5. Press and hold a card: it sinks onto its shadow; let go and it springs back.
6. The black strip lists the real upcoming events from staff **Events**. Tap it: it stops; tap again: it moves. If there are no upcoming events, the strip is not shown.
7. **The Playground** card shows a dark chip with when the next event is (On now / Tonight / Today / Tomorrow / a date).
8. **Ask MoMo** types sample questions in its bubble. Tap it: a sheet says **Coming soon**. Close it with the round ✕. Same for **Big Buns**, **Discover KL** and **Rides**.
9. **Hotel help**, **The Playground** and **Your room** open their screens.
10. Tap **Photo credits** at the bottom: six photos with author and licence.

## Language
11. Tap the **English** pill: a menu with 16 languages in two columns grows from it. Tap **العربية**: everything flips right-to-left (the sticker moves to the left) and nothing spills off the screen. Switch back to English.
12. Leave the start screen in Arabic and walk away for 2 minutes: a "still there?" prompt appears, then the screen returns to English.

## Inner screens
13. Check in with Demo Guest A: the camera card has yellow corners and a peach line moving up and down. After the lookup the corners turn green and close in with a tick, then the **Booking found** card slides up: "Welcome, <name>.", Stay, Room type, dates, booking ID, **Make my key card**.
14. On the key card step, **Simulate scan** turns yellow while encoding and green when the card is ready.
15. **Hotel help**: towel photo at the top, white item cards, round yellow − / + buttons.
16. **Your room** after a scan: the room number on a yellow block, the QR in a white card, a green **Done**.

## Reduce motion
17. iPad Settings → Accessibility → Motion → **Reduce Motion** on. Open the kiosk: the photo, sticker, news strip and dots stand still; screens fade instead of sliding. Turn it off again.

## Phone, staff, booking
18. Phone room page: green header band with the room number, white cards, a yellow banner for the next reminded event.
19. Laptop `/staff`: dark pill for the current tab, tables with a yellow header row, coloured status pills.
20. `/book`: skyline photo, the dates card overlapping it, room types as yellow / green / peach blocks; the confirmation shows the booking in a card with the QR in a tilted yellow frame.
