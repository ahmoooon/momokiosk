# M9 notifications test script

Production: **https://momoaikiosk.vercel.app**. Devices: the kiosk **iPad**, a **laptop** for `/staff`, and a **phone** with Telegram installed (Android Chrome, or an iPhone for the Home Screen steps). Start with **Reset demo** and check in a guest on the iPad.

## 0. Email
1. Check in Demo Guest A on the iPad in Japanese (or any language). *Expect:* within a minute, an email from the hotel Gmail in that language with the room number and the room page link.
2. Staff move one of that guest's requests. *Expect:* an email "Your … request is now: …".
3. Check out. Move an old request again. *Expect:* no more email.
- Needs `GMAIL_USER` and `GMAIL_APP_PASSWORD` in Vercel. Automated: `notify-triggers.spec.ts`.

## 1. Telegram
1. iPad → *Your room* → scan the room QR with the phone → room page → **Get updates on Telegram**. *Expect:* a Telegram button and a QR, "expires in 15 minutes".
2. Tap the button → Telegram opens the MoMo's bot → **Start**. *Expect:* "Connected to room … at MoMo's" with the room page link.
3. Open the same link again (or from a second phone). *Expect:* "This link has expired or was already used…".
4. Send `/start` alone. *Expect:* how-to reply. Send anything else. *Expect:* "Send /stop to stop updates."
- Automated: `telegram.spec.ts`.

## 2. Updates
1. Guest asks for towels on the iPad. Laptop → `/staff` → move it to *In progress*. *Expect:* within seconds, Telegram: "Your Fresh towels request is now: In progress."
2. Order from Big Buns (room charge) → staff move it on. *Expect:* "Your Big Buns order … is now: …".
3. Staff add an event starting in 30–60 minutes; the guest taps *Remind me*. *Expect:* within a minute, "Reminder: … starts at …" (Kuala Lumpur time), once only.
4. Switch the kiosk language before checking in another guest. *Expect:* that guest's messages arrive in that language.
- Automated: `notify-triggers.spec.ts`.

## 3. Web push
1. Android Chrome: room page → **Turn on notifications** → Allow. *Expect:* "Notifications are on for room …" as a phone notification; tapping it opens the room page.
2. iPhone Safari: room page shows the three *Add to Home Screen* steps instead of the button. Follow them, open from the icon → **Turn on notifications** → Allow. *Expect:* the same confirmation.
3. **Turn off**. Move a request again. *Expect:* no push (Telegram still arrives if connected).
- Automated: `push.spec.ts`.

## 4. Stop and clean up
1. Send `/stop` to the bot. Move a request. *Expect:* nothing on Telegram.
2. Reconnect, then check out on the iPad. Move an old request in Supabase or staff. *Expect:* nothing arrives.
3. Supabase → `notification_log`: one row per send with status `sent` (or `blocked`/`gone`/`failed` with an error).
- Automated: `notify-triggers.spec.ts` (check-out clean-up).
