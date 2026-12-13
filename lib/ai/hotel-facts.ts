/**
 * What Ask MoMo may say about the hotel. Every answer about MoMo's comes from
 * here; `null` means "please ask reception". Fill in the nulls with MoMo's real
 * details (M4 test list). Never put a Wi-Fi password or personal contact here.
 */
export const HOTEL_FACTS: Record<string, string | null> = {
  address: "MoMo's Kuala Lumpur, 316 Jalan Tuanku Abdul Rahman, Chow Kit, 50100 Kuala Lumpur",
  checkInOut: 'Guests check in and check out themselves on this kiosk with the QR code from their booking email.',
  checkInTime: null,
  checkOutTime: null,
  breakfast: null,
  wifiNetwork: null,
  receptionHours: null,
  bigBuns:
    "Big Buns is MoMo's restaurant: burgers, toasties, hotdogs, pasta, sides, milkshakes, coffee and drinks. Anyone can order on this kiosk (the Big Buns screen) and collect at the counter with a pickup number; hotel guests can also have it brought to their room or charge it to the room. Drinks with alcohol are ordered at the Big Buns counter.",
  bigBunsHours: 'Open daily from 12 noon to 10:30 pm.',
  playground: 'The Playground is where MoMo’s events happen; the kiosk lists what’s on.',
  playgroundLocation: null,
  luggageStorage: null,
  airportTransfer: 'MoMo’s does not book rides. The Rides screen shows trains, driving routes and how to book a Grab yourself.',
};
