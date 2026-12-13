# M4 manual test list: Ask MoMo

Production: **https://momoaikiosk.vercel.app**. Use the iPad Air (home-screen app, portrait) and one phone for the QR scan. Tick each step. If something fails, note the step number, the question you typed and what you saw.

Each **Ask** uses Gemini (and often Google Maps). The free Gemini allowance is small: after a handful of questions in a few minutes the main model runs out and the backup model answers for the next 5 minutes. That's expected. Each kiosk may ask 10 questions a minute and 200 a day. Ask each question once; don't repeat in a loop.

## Before testing: fill in the hotel facts
0. Open `lib/ai/hotel-facts.ts` and replace each `null` you know with MoMo's real details: check-in time, check-out time, breakfast, Wi-Fi network name (**not** the password), reception hours, Big Buns hours, where the Playground is, luggage storage. Leave a `null` for anything you'd rather guests ask reception about. Tell me when it's done and I'll deploy it (or send me the details and I'll fill them in).

## Ask MoMo (iPad)
1. Start screen → **Ask MoMo**. The screen shows the question box, the **Ask** button, "Questions are processed by Google Gemini. Don't enter personal information." and sample questions.
2. Tap a sample question: it only fills the box. Nothing is asked until you tap **Ask**.
3. Ask **Where is the nearest mamak open now?** While waiting, the box locks and "MoMo is thinking…" shows. The answer: a short reply, a map with MoMo's star and numbered pins, and numbered cards that match. Each card says "Google Maps · checked …" with a time.
4. Without starting over, ask **only the ones open after 10 pm**. The answer follows on from the mamak list (the follow-up remembers the last few questions).
5. Tap a card: Take Me There opens for that place. **Back** returns to Ask MoMo.
6. **New question**, then **Which malls have Prada?** Mall cards (KLCC, Pavilion, TRX or similar).
7. **How do I get to KLIA at 5 am?** A route on the map, time/distance (and leave/arrive and fare for public transport), a **Show route** button and a QR. At 5 am the answer may offer driving if no train runs then; that's fine.
8. Scan the QR with the phone: Google Maps opens directions from MoMo's to KLIA in the same mode.
9. **Can I get two towels?** A "Ready to send to reception" box shows **Fresh towels × 2** and "Nothing is sent until you confirm on the next screen". Check the staff page: **no new request yet**.
10. Tap **Review and send**: Hotel help asks for the booking QR (or email and booking ID) of a checked-in demo guest, then shows the summary with towels × 2. Tap **Send**: done screen; the request appears on the staff page.
11. **Where is the nearest chicken rice restaurant?** Chicken rice cards, nearest first.
12. Ask about the hotel, e.g. **What time is check-out?** With the fact filled in (step 0) it answers from it; with `null` it says to ask reception. It must never invent hotel details.
13. Ask something it can't do, e.g. **Book me a Grab**. It says it can't book rides (it may point to the Rides screen).
14. Ask something unrelated or rude. It stays polite and brief, and shows no cards.

## Safety
15. Type a fake phone number or email into a question. It isn't stored on the kiosk after you leave the screen (going Home and back shows an empty Ask MoMo).
16. Leave the iPad on Ask MoMo: the idle warning appears and it returns to the start screen, forgetting the conversation.
17. If Gemini is busy you see "MoMo AI is busy, please try again in a minute…" with **Search the map instead**, which opens Discover KL on Local food.
18. Switch the language (e.g. 中文) and ask a question: the reply comes back in that language; the screen text stays English until M7.
