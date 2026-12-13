# M7 manual test list: Languages

Production: **https://momoaikiosk.vercel.app**. Use the iPad Air (home-screen app, portrait) for the kiosk and a laptop for the staff page (`/staff`). Tick each step. If something fails, note the step number, the language and what you saw.

All 15 translations were machine-written (by Claude, checked by a validator, not by a native speaker). The ones you read (Malay, Chinese, Japanese) are worth a careful read; for the rest, look for layout and anything that looks broken rather than for wording.

## Switching language (iPad)
1. On the start screen tap the language pill (top right). 16 languages appear, each in its own script. Choose **Bahasa Melayu**: the whole screen switches, the pill now says "Bahasa Melayu" and the menu closes.
2. Open **Check-in**, **Hotel services**, **Big Buns**, **Discover KL**, **Rides**, **The Playground** and **Your room** in turn. Every heading, button and hint is in Malay; nothing shows raw text like `{room}` or `kiosk.home.checkIn`.
3. Repeat step 2 in **简体中文**, **繁體中文** and **日本語**. Read a few screens properly: anything that reads wrong, note it with the screen name.
4. Wait 2 minutes without touching: the idle warning and the start screen stay in the chosen language.

## Arabic (right to left)
5. Choose **العربية**. The layout mirrors: the language pill is on the left, Back and Home on the right, arrows point the other way, text is right-aligned.
6. Open **Big Buns**. Prices read "RM 25.00" (left to right) at the left of each card; add an item and open the review: the line prices and total also read "RM …".
7. Check in with a test booking (email + booking ID). The booking ID on the details screen reads left to right (MOMO-XXXX-XXXX).
8. Open **Rides** → KLIA → train: the fare reads "RM…" correctly inside the Arabic sentence.

## Long words (German, Russian, Tamil)
9. Choose **Deutsch**, then **Русский**, then **தமிழ்**. On the start screen no tile or check-in/out box spills its text; on Discover KL, Malls and Big Buns no button or chip cuts its label off.

## Menu and events in the guest's language
10. In **日本語**, open **Big Buns**. Dish names are in Japanese with the English name in small type underneath (for example クラシックビーフ / Classic Beef). Drink brand names (Tiger, Absolut …) stay in English.
11. On the laptop, **Menu** tab: add a test dish, e.g. "Mango Lassi" with a short description. On the iPad in 日本語, reload Big Buns: within a few seconds the new dish shows in Japanese with "Mango Lassi" underneath. (This is one Gemini call; it is then cached.) Remove the test dish afterwards.
12. Edit that dish's English description, reload in 日本語: the new description is translated again (the old translation is not reused).
13. In **The Playground**, sample events show translated titles and venues.

## Staff stays English
14. On the laptop, set the language cookie by choosing Japanese on the kiosk in the same browser, then open `/staff`. Staff pages stay in English.
