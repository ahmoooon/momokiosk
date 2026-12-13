# M6 manual test list: Malls

Production: **https://momoaikiosk.vercel.app**. Use the iPad Air (home-screen app, portrait) for the kiosk and a laptop for the staff page (`/staff`). Tick each step. If something fails, note the step number and what you saw.

Malls use Google Maps (Text Search, Place Details, one drive route per mall page, photos). Each brand search is one Text Search plus at most 5 small lookups, so a full run of this list costs a few dozen Google calls. Store lists in the mall directories come from the malls' own websites (Pavilion Kuala Lumpur and The Exchange TRX only).

## Malls list (iPad, no sign-in)
1. Start screen → **Discover KL** → the **Malls** chip. The title says "Malls near MoMo's", with "Within 20 km · nearest first · straight-line distance" and "Not every mall is listed."
2. The map shows MoMo's star and numbered pins; each card has the mall's photo, name, area, open now / hours, rating and "x km straight line". Pavilion Kuala Lumpur and The Exchange TRX carry **✓ Store directory imported**.
3. Tap **Show more malls**. More cards are added below with no mall listed twice. Keep tapping until it says "That's all Google returned (up to 60)."
4. Tick **Open now**: only malls open now stay.

## Pavilion → Prada → store → Take Me There
5. Tap **Pavilion Kuala Lumpur**. The mall page shows up to 5 photos with "Photo: …" credits, the address, this week's hours with today highlighted, "x km straight line" and "x km by road · n min drive" (or "Road distance unavailable"), **Take me there**, and "Listed in mall directory, as of <date> · ~400 stores" with the directory's web address and a QR code.
6. In **Find a store in Pavilion Kuala Lumpur**, search **Prada**. Prada shows **✓ Confirmed on Google Maps** and **✓ Listed in mall directory, as of <date>** with its lot ("Lot 2.22.00 & 3.24.00 …"). Prada Beauty shows the same way, with its own lot.
7. Tap **Prada**. The store page says "Inside Pavilion Kuala Lumpur (Google Maps)", the directory lot, open now / today's hours and the straight-line distance.
8. Tap **Take me there**: the usual route screen (walk / transit / Grab) opens for the store. Go back, then **Back to the mall** returns to the mall page with the Prada search still shown.

## Brand across malls
9. Back on the Malls list, search **Prada** in the top search box. Results are grouped by mall (Pavilion, The Exchange TRX, Suria KLCC …), nearest first, with numbered pins for the malls. Stores Google doesn't place inside a mall are listed under "Not inside a mall on Google Maps" with their address.
10. A mall with no imported directory (for example Suria KLCC) shows "No directory imported" next to its stores; it never says "Listed in mall directory".
11. A store that is only in a mall's directory (Google didn't return it) shows a dashed row marked **Not confirmed on Google Maps** with **Take me to the mall**.
12. Search a brand that isn't in any mall, e.g. **zzqx**: "No store called "zzqx" found in malls within 20 km. Not every store is listed."

## Staff: mall directories (laptop)
13. Sign in at `/staff` → **Malls** tab. Two rows: Pavilion Kuala Lumpur and The Exchange TRX, each with its website and "As of <date> · N stores".
14. Tap **Re-import** on one mall: a dialog asks "Re-import <mall>? This replaces the saved list with the mall's current website." **Cancel** closes it and nothing changes.
15. Tap **Re-import** again → **Re-import**. After a few seconds: "Imported N stores", and the row shows today's date. (This fetches the mall's website once.)
16. Tap **Re-import** on the same mall straight away: "This mall was imported a moment ago. Please try again in … seconds." Nothing is fetched.

## When Google is busy
- If Google's quota runs out, the Malls list shows "Google Maps is unavailable right now…" with a QR code to search malls on Google Maps on the phone.
- A brand search then still shows what the Pavilion and TRX directories list, with "Google Maps is unavailable right now, so these are directory listings only." Rows are marked **Not confirmed on Google Maps**.
- If a mall's website changes its layout, a Re-import fails with "the page has changed (too few stores found). The list from <date> is kept." The kiosk keeps using the saved list.
