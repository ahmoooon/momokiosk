# M5 manual test list: Big Buns

Production: **https://momoaikiosk.vercel.app**. Use the iPad Air (home-screen app, portrait) for the kiosk and a laptop for the staff page (`/staff`). Tick each step. If something fails, note the step number and what you saw.

Big Buns uses no Google or Gemini calls. Payments are a demo: no card is ever asked for and nothing is charged.

## Before testing
0. On the laptop, sign in at `/staff` and tap **Reset demo**. Then open the **Menu** tab: the hours say 12:00 to 10:30 pm. If you are testing outside those hours, set **Opens** 00:00 and **Closes** 23:59, save, and put them back at the end (step 22).

## Browse (iPad, no sign-in)
1. Start screen → **Big Buns**. The menu opens without asking who you are. The top says whether it is open now with today's hours, the lunch promotion, "Menu and prices from MoMo's published menu (March 2026)" and the ringgit, service charge and tax note.
2. The section chips (Burgers, Toasties, Hotdogs, Pasta, Sides, Milkshakes, drinks…) jump to their section. Dishes with a photo say "Photo: MoMo's menu" under them; vegetarian dishes carry a **Vegetarian** tag.
3. Scroll to **Bottled beer**, **Cocktails**, **Wine** or **Liquor**: each item says "Order at the Big Buns counter (ID may be required)" and has no Add button.

## The add-to-basket animation
4. Tap **Add** on Classic Beef. The button turns straight into **− 1 +** (no in-between "Added" label), a dot flies in an arc to the basket pill beside the language pill, the pill appears and pops, and the count goes to 1.
5. Add two more items quickly. Each lands and the count catches up (3). The + and − on an added item change its quantity.
6. (Optional) With **Reduce Motion** on in iPad Settings → Accessibility → Motion, adding updates the count with no flying dot.

## Walk-in: pay and pick up
7. Tap the basket pill: Review shows each line, its price and the total. Tap **Pay and pick up**, then pay on the demo payment screen. Done shows a big **pickup number**, the order reference and "Paid".
8. On the laptop, the **Orders** tab shows the order within a few seconds without reloading: "Pickup N", the items, the total and **Paid**. The tab title counts open orders.
9. Tap **Start**, then **Ready** (badge "Ready"), then **Collected**. The order moves into "Finished today" at the bottom.

## Hotel guest: room delivery, charged to the room
10. On the iPad, add an item and open the basket → **I'm staying at MoMo's**. Scan a checked-in demo guest's QR code (or type the email and booking ID). Choose **Bring it to Room N**, then **Charge to Room N**. Done says it's on its way to Room N and is charged to the room.
11. On the laptop the order shows "Room N" and **Room charge**. **Start** then **Delivered** (no Ready step for room orders).
12. Back on the iPad, start **Check out** for the same guest: the balance lists the Big Buns items and their total.

## Hotel guest: pay now and pick up
13. Signed in as the guest (the Room N chip is in the top bar), order again and choose **I'll pick it up**, then **Pay now**. You are not asked to verify again. Done shows a pickup number and "Paid".

## Problems on purpose
14. **Sold out mid-order.** Put Fries in the basket and open Review. On the laptop, **Menu** → Sides → switch Fries off (**Sold out**). On the iPad, pay and pick up: you return to Review with Fries under "Just sold out", the rest kept, and "Your demo payment was not taken." The kiosk menu now shows Fries as sold out. Switch Fries back on.
15. **Closed.** On the laptop set hours that exclude now (for example Opens 06:00, Closes 06:30) and save. On the iPad the menu still browses but says it's closed and when it opens; ordering is blocked with the opening time. Put the hours back.
16. **Not checked in.** On the iPad, sign in as a checked-in demo guest and stop at the **Charge to Room N** step. In a laptop browser tab open `/kiosk` and **Check out** the same guest. Back on the iPad tap **Charge to Room N**: it says "Charging to a room needs a checked-in stay. Please pay now or ask reception." and no order appears on the Orders tab.
17. **Double tap.** Tap **Charge to Room N** twice quickly: only one order appears on the laptop.

## Staff menu editing (laptop)
18. **Edit** Classic Beef, change the price to 26 and save. Reload the iPad menu (or wait a moment): it shows RM 26.00. Change it back to 25.
19. **Add to Sides**: name "Test onion rings", price 12.50, Vegetarian, pick a photo, save. It appears on the iPad. **Remove** it (the dialog asks first); it leaves the iPad menu.
20. Try a price of **12.345**: the form refuses it with a message beside Price, and nothing is saved.
21. Cancel an open order from the **Orders** tab: it asks first. A cancelled room charge no longer shows in that guest's check-out balance.

## Reset
22. Put back anything you changed (hours, promotion, prices). Then **Reset demo** on the Reservations tab: the menu returns to the published one (70 items, Classic Beef RM 25, all available), hours 12:00 to 10:30 pm with the lunch promotion, and walk-in orders are cleared.
