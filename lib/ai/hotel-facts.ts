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
  bigBuns: "Big Buns is MoMo's restaurant (burgers and Malaysian plates). Ordering from the kiosk is coming soon.",
  bigBunsHours: null,
  playground: 'The Playground is where MoMo’s events happen; the kiosk lists what’s on.',
  playgroundLocation: null,
  luggageStorage: null,
  airportTransfer: 'MoMo’s does not book rides. The Rides screen shows trains, driving routes and how to book a Grab yourself.',
};
