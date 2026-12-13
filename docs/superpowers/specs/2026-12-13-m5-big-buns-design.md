# MoMo Access — Milestone 5 (Big Buns) design

Status: for the user's review (2026-12-13). Source: `docs/implementation-prompt.md` § M5. User decisions 2026-12-13:
- Menu content comes from MoMo's published Big Buns menu (https://stayatmomos.com/wp-content/uploads/2026/03/menu.pdf, 17 pages) and hours from https://stayatmomos.com/eat-drink/.
- Dish photos are cropped from that PDF and credited "Photo: MoMo's menu".
- Alcohol is listed with prices but marked "Order at the Big Buns counter"; it can't be ordered on the kiosk.
- A verified guest chooses room delivery or counter pickup; either way they can pay now or charge to the room.
- New migration approved: menu, order and settings fields, and Reset demo restores the published menu.

Calls marked **(my call)** were not discussed.

## 1. Intent
Anyone at the kiosk can browse Big Buns' real menu and order. Walk-ins pay (demo payment) and collect at the counter with a number. Hotel guests verify once and can charge the order to their room; it then appears in the check-out balance. Staff run a live order queue and keep the menu, hours and promotion up to date.

## 2. Goals, non-goals, anti-goals
Goals
- Menu screen open to everyone: categories, photos, names, descriptions, prices, Vegetarian tags, sold-out and counter-only states, open/closed status with hours, the promotion.
- Basket → choose "I'm a guest at MoMo's" or "Pay and pick up" → pay or charge → confirmation with a pickup number or "on its way to Room N".
- Staff Orders tab with live statuses; staff Menu tab to edit items, availability, hours and promotion.
- Acceptance: a room-charged order appears in the balance at check-out; a walk-in order gets a pickup number.
- Edge cases blocked with a clear message: item sold out mid-order; charge to room when not checked in; ordering outside opening hours.

Non-goals
- Order notes or customisation ("no onions") **(my call)**: not in the brief; the counter handles it.
- Showing order progress to the guest on the kiosk or room page **(my call)**: the room page already lists the room charges; live status lives in the staff queue as the brief says.
- Ask MoMo taking orders. Its fact sheet is updated with the real hours and that ordering is on the kiosk.
- Applying service charge or tax (no rates are published).
- Translating menu content (M7 handles screen strings; dish names stay as published).

Anti-goals
- Never invent menu facts: no halal claims, no calories, no allergens beyond what the menu says. Only "(v)" becomes "Vegetarian".
- Prices are always read from the database when the order is placed; the screen's numbers are never trusted.
- Alcohol can never be added to a kiosk order.
- Typing a room number never charges a room; only a verified, checked-in session can.

## 3. Constraints
- Allowed dependencies only; nothing new is needed.
- Verification reuses M2's in-stay session (booking QR or email + booking ID). A guest already signed in (top-bar "Room N" chip) is not asked again.
- Times are Kuala Lumpur time. Hours published: noon to 10:30 pm daily.
- Prices are MYR as published. The menu's own note is shown word for word: "All prices are in Malaysian ringgit (RM) and are subject to service charge and the prevailing government taxes." The demo charges the listed prices; the payment already shows "Demo – no charge".
- Photos: MoMo's own menu photos. Sides, drinks and alcohol have none in the PDF and show a colour tile with the category icon (not the "PLACEHOLDER" label, since no photo is expected) **(my call)**.

## 4. Approaches
- **Chosen: one database function places the order.** `place_order` checks availability, opening hours, counter-only items, and for room charges that the stay is checked in; reads prices from `menu_items`; assigns the pickup number; and writes the order and its items in one transaction. Same pattern as `create_booking` and `checkout_reservation`.
- Rejected: several separate calls from the API route. Two kiosks could get the same pickup number, and an item could sell out between the check and the insert.

## 5. Design

### 5.1 Menu content (seed)
From the PDF, in this order (names title-cased for the kiosk; descriptions are the published ingredient lists, joined with " · "):
- **Burgers** (photos): Classic Beef 25, Taiwanese Chicken 22, Beef Bacon 28, Chicken Satay 22.
- **Toasties** (photos): Kimchi (v) 22, Beef Rendang 28, Egg Mayo (v) 22, Garlic Mushroom (v) 22. Egg Mayo and Garlic Mushroom share one photo.
- **Hotdogs** (photos): Spicy Relish 15, Garlic Cereal 15.
- **Pasta** (photos): Beef Bolognese 22, Chicken Alfredo 22, Smoked Duck Aglio Olio 24, Aglio Olio (v) 18.
- **Sides**: Taiwanese Popcorn Chicken 18, Mozzarella Sticks (v) 18, Onion Rings (v) 15, Chicken Wings 18, Spiced Fries (v) 12, Fries (v) 10.
- **Milkshakes** (one shared photo): Sweet Cream 18, Chunky Monkey 18, Sunshine Shake 18.
- **Coffee, tea and chocolate**: Espresso 8, Double Espresso 10, Long Black 12, Cappuccino 12, Latte 12, Flat White 12, Hot Chocolate 12, Mocha 14, English Breakfast 10, Green Tea 10, Chamomile 10.
- **Soft drinks**: Cola, Sprite, Tonic Water, Ginger Ale, Soda Water, 8 each.
- **Juices**: Orange 15, Apple 15. **Mocktails**: Earl Grey Berry Iced Tea 15, Virgin Mojito 15.
- **Counter only (alcohol)**: bottle beers (Tiger 24, Heineken 26, Guinness 26, Corona 28, Kirin Ichiban 29, Apple Fox 25); cocktails (Pisco Sour, Caipirinha, Margarita, Mojito, 35 each); XL cocktails, 1 litre (MoMo Island 95, Red Sangria 85, White Sangria 85); wine and liquor as separate glass and bottle items (El Molino Sauvignon Blanc / Merlot glass 25, bottle 120; Absolut Blue, Gordon's Gin, Famous Grouse, Bacardi, Sierra Reposado glass 20, bottle 300) **(my call: one item per size)**.
- Promotion text, as published: "Enjoy complimentary fries and a drink with every burger, toastie or hotdog order at lunch." Lunch hours aren't published, so the kiosk only shows the text and adds "Ask at the counter" **(my call)**; nothing is added to the order automatically.
- Source line on the menu screen: "Menu and prices from MoMo's published menu (March 2026)."

### 5.2 Database (new migration `20261213000008_m5_big_buns.sql`)
- `menu_items` add: `code text unique` (stable slug for seeding), `counter_only boolean default false`, `photo_credit text`.
- `orders` add: `pickup_number int` (null for room delivery), `device_id uuid`, `idempotency_key uuid unique`. `fulfilment` keeps its existing values `room` / `pickup`; `payment` keeps `pay_now` / `room_charge`.
- New one-row `big_buns_settings`: `opens_at time`, `closes_at time`, `promo text`, `pickup_day date`, `pickup_seq int`. RLS on, no anon policy, like every table.
- `place_order(p_items jsonb, p_payment text, p_fulfilment text, p_reservation_id uuid, p_device_id uuid, p_idempotency_key uuid, p_now timestamptz)` → `{ok, order_number, pickup_number, total_myr}` or `{ok:false, error, unavailable_ids}`. Errors: `closed`, `unavailable` (with the item IDs), `counter_only`, `not_checked_in`, `invalid`. A repeated idempotency key returns the first order. Pay-now orders get `paid_at = now()`.
- Pickup number: resets each KL day; taken from `big_buns_settings` under a row lock, so two kiosks never share one.
- Order number keeps the existing `order_number` column (`MOMO-ORD-` + random), as the seed already does.
- Status changes compare-and-set (as M2 requests). Allowed: `pending → in_progress → ready_for_pickup → completed` for pickup, `pending → in_progress → completed` for room, and `cancelled` from any open state. A cancelled room charge drops out of the balance (the check-out query already excludes cancelled orders).
- Realtime: a trigger on `orders` pings the `staff` topic (same empty-ping pattern as M2).
- `reset_demo` (redefined in this migration): restores the published menu from the seed (`code` upsert; items not in the seed are removed) and the settings row.
- Orders per kiosk device: 10 per 10 minutes via `register_rate_hit` **(my call)**. Basket: at most 10 of one item and 20 items in all **(my call)**.

### 5.3 Kiosk screens
Start screen: the Big Buns tile opens `/kiosk/big-buns` (no more "Coming soon" sheet; the sheet's room-delivery promise is gone).

```
┌───────────────────────────────────────────────┐
│ ⌂                                  English ▾  │
│ Big Buns    ● Open now · 12:00–22:30  (🛍 3)  │
│ ┌ Lunch: complimentary fries and a drink … ┐  │
│ [Burgers][Toasties][Hotdogs][Pasta][Sides]…   │
│ ┌─────┐ Classic Beef                   RM 25  │
│ │photo│ grilled beef · american cheese · …    │
│ └─────┘ Photo: MoMo's menu        [ − 1 + ]   │
│ ┌─────┐ Kimchi  Vegetarian             RM 22  │
│ │photo│ …                          [ Add ]    │
│ ...  Tiger  RM 24    Order at the counter     │
│ ───────────────────────────────────────────── │
│  3 items · RM 62                [ Review ▸ ]  │
└───────────────────────────────────────────────┘
```
- **Add to basket animation (user request 2026-12-13): the one from the approved v4 mockup** (`.superpowers/brainstorm/1877-1797059052/content/momo-v4.html`, `addItem`/`flyToBag`):
  - The Add button confirms in place: it turns sage and its label swaps to "Added ✓", then after about a second it becomes the item's quantity stepper.
  - A 30 px peach dot with an ink border flies from the button to the basket pill in 420 ms along an arc: X uses `cubic-bezier(.55,0,.8,.45)` and Y `cubic-bezier(.2,.75,.35,1)`, run as two nested WAAPI animations so the path bends. The dot scales 1 → 1.3 (at 45%) → 0.55 with its shadow growing from `0 2px 4px` to `0 24px 32px` and back, on `cubic-bezier(.32,.72,0,1)`.
  - When the dot lands, the basket pill (butter, ink border, bag icon and count, top right beside the language pill) appears from scale .6 if it was hidden, the count swaps, and the pill pops (scale 1.1 at 40%, 300 ms, the `back` curve).
  - Reduced motion: no flight and no pop; the count updates at once. Steppers (+/−) don't fly; only Add does.
  - Tapping the basket pill opens Review, as does the bottom bar.
- Category chips scroll to their section. Sold-out items show "Sold out" and no Add button. Counter-only items show "Order at the Big Buns counter (ID may be required)".
- Closed: the status reads "Closed · opens 12:00", Add buttons stay but Review says "Big Buns is closed. Ordering opens at 12:00." Browsing always works.
- Review: lines with steppers and remove, total, the price note, then two choices:
  - **Pay and pick up** → payment → "Your order number is **17**. Show it at the Big Buns counter."
  - **I'm staying at MoMo's** → verify (skipped if already signed in) → **Bring it to Room N** or **I'll pick it up** → **Pay now** or **Charge to Room N** → done ("On its way to Room N" or the pickup number; "Charged to Room N" or "Paid").
- If the order fails as `unavailable`: back to Review with those lines marked "Just sold out" and a message; nothing is charged. `closed` and `not_checked_in` show their message on the same screen.
- Payment before placing: the demo payment runs first, then `place_order`; if placing fails, the screen says "Your demo payment was not taken" **(my call; nothing real is charged)**.
- Idle reset clears the basket.

### 5.4 Staff
- **Orders** tab: open orders newest first, each with the order number (and pickup number), time, Room N or Pickup, Paid or Room charge, items and total. Buttons move it to the next status; **Cancel** asks first. Live via the Realtime ping plus the 20 s safety refresh (as Requests). Completed and cancelled orders from today in a collapsed list.
- **Menu** tab: items by category with a quick **Sold out / Available** toggle; edit name, description, price, category, Vegetarian, counter only; add and remove items; choose the photo from the bundled menu photos or none. Hours (opens, closes) and promotion text at the top. Saving validates on the server (price ≥ 0 with 2 decimals, name ≤ 80, description ≤ 300, closes after opens).

### 5.5 Ask MoMo
`lib/ai/hotel-facts.ts`: `bigBuns` and `bigBunsHours` updated from the website (burgers, toasties and snacks; ordering on the kiosk; daily noon–10:30 pm).

## 6. Tests (all with fake Gemini and Maps; no new live calls)
- Unit: opening-hours check in KL time; basket totals and limits; status transitions.
- E2E:
  - Browse without verification: categories, prices, Vegetarian tag, counter-only alcohol can't be added.
  - Walk-in: add items → Pay and pick up → payment → pickup number → the order appears on the staff Orders tab without a refresh → Ready → Completed.
  - Verified guest: charge to room → the kiosk check-out balance shows the items and total (acceptance).
  - Sold out mid-order: staff marks an item sold out after it's in the basket → placing fails with "Just sold out", nothing saved.
  - Charge to room when not checked in → blocked.
  - Closed: the test sets hours that exclude now through the settings row, checks the block, then restores them.
  - Double tap on Pay → one order (idempotency).
  - Staff menu edit: change a price → the kiosk shows the new price.

## 7. Left to the builder
Exact wording of states, the layout details within the v4 design system, the photo crops, test helpers, and the order of the plan's tasks.
