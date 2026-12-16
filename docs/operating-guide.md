# MoMo Access — operating guide

For the team running the showcase. Production: **https://momoaikiosk.vercel.app**. Kiosk: `/kiosk` on the iPad. Staff: `/staff` on a laptop (or the iPad, for device settings).

## 1. Set up the kiosk iPad (once)

1. Safari → `https://momoaikiosk.vercel.app/kiosk` → Share → **Add to Home Screen**. Open MoMo Access from the Home Screen icon from now on: it runs without Safari's address bar.
2. Settings → Display & Brightness → **Auto-Lock: Never** (or the longest available) for the day of the showcase.
3. Settings → Safari (and the app when asked) → allow **Camera**, so the guest can scan their booking QR.
4. Turn the side switch / Control Centre mute **off** and volume to about 70 %: the keycard reader beeps.
5. **Device settings:** on the iPad itself, open `/staff/device` (sign in with the staff password).
   - **Booking QR input:** *Camera and scanner* (default), *Camera only*, or *Scanner only* (a USB/Bluetooth barcode scanner that types like a keyboard). The choice is saved on this iPad only.
   - **Sound test:** tap *Play the keycard beeps*. You should hear one beep, then two. If not, check the mute switch and volume.
   - **Full screen:** where the browser allows it, *Go full screen*. On iPad Safari this is usually not available; the Home Screen app plus Guided Access does the same job.

## 2. Guided Access (locks the iPad to the kiosk)

1. Settings → Accessibility → **Guided Access** → on. Set a **passcode** the team knows (not the staff password).
2. Same screen → **Time Limits** off; **Display Auto-Lock**: Never.
3. Open the MoMo Access Home Screen app on the start screen. Triple-click the top (or Home) button → **Guided Access** → *Options*: leave **Touch** on, turn **Volume Buttons** off if you want the volume fixed → **Start**.
4. To leave (e.g. to change device settings): triple-click → passcode → **End**.

## 3. Network and hotspot backup

There is **no offline mode** (deviation 3): every screen needs the internet. If the connection drops, the kiosk shows a dark "No connection" banner at the top, and each screen that fails says "We couldn't connect" with **Try again**.

- Primary: the venue Wi-Fi. Test `/kiosk` and one Discover search before guests arrive.
- Backup: a phone hotspot. Before the showcase, join the iPad to the hotspot once so it remembers it. If the venue Wi-Fi fails: phone → Personal Hotspot on → iPad Settings → Wi-Fi → choose the phone. Then tap **Try again** on the kiosk (or Home).
- A captive-portal Wi-Fi (a sign-in page) blocks the kiosk until someone signs in in Safari; prefer the hotspot in that case.

## 4. Reset the demo (between sessions)

1. Laptop → `/staff` → sign in → **Reservations** tab → **Reset demo** → confirm.
2. All bookings are deleted and the demo set is restored (the message says how many). What else happens:
   - requests, reminders and orders go with the bookings (walk-in orders too), and the sample requests come back;
   - the sample Playground events are re-created; events staff added stay;
   - the Big Buns menu goes back to the published menu (staff edits undone, everything available again) and the settings to the seed;
   - mall directories are not touched.
3. Print a fresh QR sheet if the dates changed: `npm run qr-sheet` on the developer laptop writes `out/qr-sheet.pdf` (booking QRs for the demo set).
4. On the iPad: tap **Home** (or wait 2 minutes for the idle reset) so the kiosk is back on the start screen in English.

## 5. Demo credentials — where they live

Never paste these into chats, slides or documents.

- **Staff password:** `STAFF_PASSWORD`, in `.env.local` on the developer laptop and in the Vercel project's Environment Variables (Settings → Environment Variables). Ask the developer for it in person.
- **Demo guests:** `DEMO_GUEST_A_NAME` / `_EMAIL` and `DEMO_GUEST_B_NAME` / `_EMAIL` (same two places). Their booking IDs and QRs are on the printed QR sheet after a reset.
- **Supabase / Google / Gemini keys:** same two places. Only the names are listed in `.env.example`.
- Changing a value in Vercel needs a redeploy (Deployments → ⋯ → Redeploy) to take effect.

## 6. Google Maps daily quotas (keep it free)

The app uses: **Places API (New)** (Text Search, Nearby Search, Place Details, Place Photos), **Routes API** (Compute Routes) and the **Maps JavaScript API** (the map on screen). Two keys: `GOOGLE_MAPS_SERVER_KEY` (server only) and `NEXT_PUBLIC_GOOGLE_MAPS_BROWSER_KEY` (HTTP-referrer restricted to the Vercel domain).

To cap usage so the free monthly allowance is never exceeded:

1. Google Cloud Console → the project → **APIs & Services → Enabled APIs & services**.
2. Open **Places API (New)** → **Quotas & System Limits**. For each *… requests per day* row used (Text Search, Nearby Search, Place Details, Place Photo), tick it → **Edit quota** → set a daily cap, e.g. **300** → Submit.
3. Same for **Routes API** → *Compute Routes requests per day* → e.g. **300**.
4. Same for **Maps JavaScript API** → *Map loads per day* → e.g. **500**.
5. Billing → **Budgets & alerts** → create a budget of USD 1 with alerts at 50 % / 100 % (an early warning only; caps above do the limiting).

When a cap is hit, Google answers "quota exceeded"; the kiosk shows its "unavailable right now" message with a Google Maps QR instead of breaking. Caps reset at midnight Pacific Time (15:00–16:00 KL time).

The kiosk also keeps answers in memory for 10 minutes, so tapping back and forth does not spend extra calls.

## 7. Ask MoMo (Gemini free tier)

Questions go to Gemini's free tier. The primary model's free quota is small; a fallback model answers when it runs out. Replies can take up to a minute. If both are exhausted, Ask MoMo says so and offers Discover KL instead. Keep live demos of Ask MoMo to a handful of questions.

## 8. Before guests arrive (5-minute check)

1. iPad on the right network, volume up, mute off, in Guided Access on the start screen.
2. `/staff` on the laptop, signed in; **Requests** and **Orders** tabs open.
3. One quick run: check in a demo guest from the QR sheet → keycard beeps → request towels → see it on the laptop → mark done.
4. Reset demo (section 4).

## 9. If something goes wrong

| What you see | Do this |
|---|---|
| "No connection" banner | Switch to the hotspot (section 3), then Try again. |
| "This screen didn't load" | Tap **Try again**; if it repeats, tap **Back to start** and check the network. |
| A guest's session ended mid-flow | It ends after about 2 minutes idle (warning at 90 s) or 15 minutes in total, by design. Start again from Home. |
| No beep | Mute switch / volume; `/staff/device` → Sound test. |
| Camera doesn't start | Allow the camera in Settings → Safari; or `/staff/device` → *Scanner only* with the barcode scanner; guests can always type email + booking ID. |
| Maps "unavailable right now" | Daily cap reached or Google down; the QR still opens Google Maps on the guest's phone. |
| Staff page asks to sign in again | The staff session expired; sign in again. |

## 10. Notifications

Checked-in guests can get updates on their own phone: when staff move a request or a Big Buns order, and about an hour before an event they saved. Email arrives without any step from the guest: a welcome at check-in with the room page link, then the same updates, sent to the booking's email address from a Gmail account (deviation 15). Telegram and web push are sent only to a guest who turns them on.

- **How a guest turns them on.** On the room page (scan the QR on the kiosk's *Your room* screen): *Get updates on Telegram* opens the MoMo's bot with a one-time link (15 minutes, also shown as a QR), or *Turn on notifications* for web push. On an iPhone or iPad, web push works only after *Share → Add to Home Screen* and opening the room from that icon; the room page shows these steps.
- **Stopping.** Send `/stop` to the bot, or tap *Turn off* on the room page. Check-out and **Reset demo** stop every channel of the stay, email included.
- **Reminders.** A database job (`momo-reminders`, pg_cron) calls `/api/cron/reminders` every minute with a key kept in the database (`cron_keys`). Each reminder is sent once.
- **Log.** Every send is a row in `notification_log` (channel, trigger, status, error). Status `sent`, `failed`, `blocked` (guest blocked the bot: link removed) or `gone` (subscription expired: removed). Tests write `fake`.
- **Credentials (names only).** `TELEGRAM_BOT_TOKEN`, `TELEGRAM_BOT_USERNAME`, `TELEGRAM_WEBHOOK_SECRET`, `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`, `GMAIL_USER`, `GMAIL_APP_PASSWORD`, set in Vercel and `.env.local`.
- **Setting up email.** Use a Gmail account made for the hotel, not a personal one. Turn on 2-Step Verification, then create an app password (Google Account → Security → App passwords). Put the address in `GMAIL_USER` and the 16-letter app password in `GMAIL_APP_PASSWORD` (Vercel, then redeploy). Until both are set, no email is sent or logged. Gmail allows about 500 emails a day; bounces from made-up booking addresses land in that inbox.
- **After changing the bot token or webhook secret,** run `npm run telegram-webhook` once. It points the bot at production and prints yes/no.
- **Free.** Telegram's bot API, browser push services and Gmail cost nothing; pg_cron and pg_net are included in Supabase's free plan.
