# M1 manual test list

Production: **https://momoaikiosk.vercel.app**. Use the laptop (Chrome) for `/book` and `/staff`, and the iPad Air (Safari, portrait) for `/kiosk`. Tick each step. If something fails, note the step number and what you saw.

**Do not run the automated tests (`npx playwright test`) while you are testing or demoing:** the test run ends with Reset demo, which deletes any bookings you made by hand.

Before you start: on the laptop, sign in to `/staff` and press **Reset demo** so the 12 demo bookings are fresh. Print `out/qr-sheet.pdf` (made by `npm run qr-sheet`; step 20).

## iPad setup
1. On the iPad, open `https://momoaikiosk.vercel.app/kiosk` in Safari → Share → **Add to Home Screen**. Open MoMo Access from the home screen. It fills the screen with no Safari bars.
2. The welcome screen shows 16 languages. Tap **English**. The dashboard shows **Check in**, **Check out**, and 7 service tiles marked "Available soon".

## Booking (laptop)
3. Open `/book`. Choose today → tomorrow, 1 guest, **See available rooms**. Pick a room type, enter your name and an email you can read, pay with the demo payment (it says "Demo – no charge").
4. The confirmation page shows a booking ID like `MOMO-XXXX-XXXX` and a QR code. Keep it open.

## Check-in (iPad)
5. Check in **by camera QR**: Dashboard → **Check in**. Allow the camera when asked. Hold the laptop's QR code in front of the iPad's front camera. Your stay details appear (name, dates, nights).
6. Tap **Confirm**. On the keycard screen, with the iPad **volume up**, tap **Simulate scan**: you hear a beep, see progress, then a success sound. The room number and a room-link QR appear.
7. Scan the room-link QR with your phone: `/room/...` shows your room.
8. Tap **Done**; the kiosk returns to the welcome screen.
9. Check in **by email + booking ID**: make a second booking on the laptop (step 3). On the iPad, Check in → type the email and booking ID → **Find booking** → confirm → keycard. Repeat the keycard step with the iPad **muted**: the progress bar and status light still show and check-in still succeeds.
10. Try checking in the first booking again: the kiosk says it is already checked in.

## Staff view (laptop)
11. Open `/staff` (refresh). Both bookings show **Checked in** with their room numbers.

## Check-out (iPad)
12. Check out **Demo Guest B** (seed, checked in with a MYR 28.00 room charge): Dashboard → **Check out** → scan Demo Guest B's QR from the printed sheet (or type their email + booking ID). The summary shows the room, the dates and **Balance MYR 28.00**.
13. Pay with the demo payment. "Thanks for staying" appears and the screen returns to the start after about 10 seconds.
14. Check out one of your own bookings: there is nothing to pay, so it shows **Confirm check-out** with no payment.
15. Try checking out Demo Guest B again: the kiosk says the stay is already checked out.
16. On the laptop, refresh `/staff`: Demo Guest B and your booking show **Checked out**.

## Safety and shell
17. **Lockout**: Check in → type a wrong booking ID 5 times. The 6th try is refused with a wait time (5 minutes), even with the correct details.
18. **Idle reset**: leave the kiosk on any screen for 90 seconds. An "Are you still there?" warning counts down 15 seconds, then the kiosk returns to the welcome screen in English. Tapping **I’m still here** keeps you on the page.
19. **Arabic**: tap the language button → **العربية**. The layout flips right-to-left. Switch back to English: it flips back.

## Persistence and reset
20. Refresh both browsers (laptop `/staff`, iPad kiosk). Every status you set above is still there.
21. On `/staff`, press **Reset demo** and confirm. The list returns to the 12 demo bookings (your test bookings are gone). The printed QR sheet still works: scan any "confirmed, arrives today" code at Check in.
