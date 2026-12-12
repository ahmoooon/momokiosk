# M2 manual test list

Production: **https://momoaikiosk.vercel.app**. Use the iPad Air (home-screen app, portrait) for `/kiosk`, the laptop (Chrome) for `/staff`, and your phone for the room page. Tick each step. If something fails, note the step number and what you saw.

**Do not run the automated tests (`npx playwright test`) while you are testing or demoing:** the run ends with Reset demo, which deletes bookings, requests and reminders made by hand.

Before you start: on the laptop, sign in to `/staff` and press **Reset demo**. You need **Demo Guest B** (checked in), from the printed QR sheet or their email + booking ID.

## Hotel help: a request goes live (iPad, laptop, phone)
1. On the iPad: Start screen → **Hotel help** → **Fresh towels**. The quantity starts at 2; tap **Next** twice (notes are optional).
2. The kiosk asks for your booking QR. Scan Demo Guest B's QR (or type the email + booking ID). The summary shows **Fresh towels × 2** and **Room NNN · <first name>**. Tap **Send request**: "Request sent" with status **Pending**.
3. The top bar now shows a chip **Room NNN** with **End session**. Tap **Make another request** → **Maintenance** → **Next** with no notes: the kiosk says "Please tell us what you need." Type one and send. There is no second QR scan.
4. On the iPad, tap **Room information**. Your room number and a QR appear (no scan). Scan the QR with your phone: the room page opens and lists both requests as **Pending**. Keep it open on the phone.
5. On the laptop, open `/staff` → **Requests (n)**. Both requests are listed with room, first name, item, quantity, notes and time.
6. Tap **Start** on the towels: the phone shows **In progress** within a few seconds, without reloading. Tap **Complete**: the phone shows **Completed**, and the row leaves the **Open** filter (it is under **Completed**).
7. Tap **Cancel** on the maintenance request → **Cancel request**. The phone shows **Cancelled** and "Cancelled — please see reception if you still need this."

## The Playground (iPad, phone)
8. On the iPad: Home → **The Playground**. The sample events are listed with time, venue, fee (or **Free**), availability and a **Sample event** badge. The past sample (Live acoustic night) is not listed.
9. Open **Sample: Batik painting workshop**: description, time, venue, **MYR 45.00**, **Few places left**, **Ages 12+**, and a **Register** QR with the link. Registration is separate: scanning it on the phone opens the link; the kiosk never opens it.
10. Tap **Remind me**. If you ended the session, scan the QR first; the reminder then saves by itself: "Saved to your room page". Tap **Remind me** again: "Already on your room page".
11. Open **Sample: Morning stretch** (Full): there is no Register QR, and **Remind me** still works.
12. On the phone, the room page shows Batik painting under **Event reminders** and a banner "Sample: Batik painting workshop starts in N h" (or minutes under an hour, or the date if it is more than a day away). Save the Rooftop sunset reminder too: the banner shows whichever starts first.

## Staff events (laptop, iPad)
13. `/staff` → **Events** → **Add event**. Title "Test night", tomorrow 19:00, fee 30, **Few places left**, **Save event**. It appears under **Upcoming**; the iPad's Playground list shows it.
14. **Edit** it: change the title. The iPad shows the new title. Try a registration link starting with `http://`: the form says to use `https://` and saves nothing.
15. Save a reminder for "Test night" on the iPad (step 10), then **Remove** it on the laptop: the dialog says "1 guest saved a reminder." Confirm: it disappears from the Playground and from the phone's room page.

## Session and safety (iPad)
16. Tap the chip's **End session**: the kiosk returns to the start screen and the chip is gone. **Room information** asks for a scan again.
17. Try **Room information** with a booking that is not checked in (for example Demo Guest A): "This booking hasn't been checked in yet."
18. Open a request, leave the kiosk for 90 seconds: the idle warning and return to welcome also end the guest session (no chip afterwards).
19. Press **Home** while verified: the session ends (no chip on the start screen).

## Reset
20. On the laptop, **Reset demo**: the four sample events and the two seed requests come back; "Test night" (staff-made) is kept unless you removed it; hand-made requests and reminders are gone.
