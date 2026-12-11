import { apiError } from '@/lib/api-errors';
import { setBookingConfirmation } from '@/lib/auth/book-confirmation';
import { bookingInputSchema, createBooking } from '@/lib/db/availability';

/** Called after the fake payment succeeds. The room is assigned atomically in create_booking. */
export async function POST(request: Request) {
  const parsed = bookingInputSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return apiError('invalid_input', 400);
  try {
    const result = await createBooking(parsed.data);
    if (!result.ok) return apiError(result.error, result.error === 'no_availability' ? 409 : 400);
    await setBookingConfirmation(result.reservationId);
    return Response.json({ ok: true }, { status: 201 });
  } catch (e) {
    console.error('booking failed:', (e as Error).message);
    return apiError('server_error', 500);
  }
}
