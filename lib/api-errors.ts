/** Every error code an API route may return. Each has a message in messages/en.json `errors`. */
export const API_ERROR_CODES = [
  'invalid_input',
  'not_found',
  'locked',
  'session_expired',
  'unauthorized',
  'network',
  'server_error',
  'no_availability',
  'payment_required',
  'cancelled',
  'already_checked_in',
  'checked_out',
  'arrival_future',
  'departure_passed',
  'already_checked_out',
  'not_checked_in',
  'arrival_past',
  'departure_before_arrival',
  'too_long',
  'too_far',
  'invalid_guests',
  'not_verified',
  'too_many_open',
  'event_ended',
  'conflict',
  'maps_unavailable',
  'rate_limited',
  'ai_busy',
  'closed',
  'unavailable',
  'counter_only',
  'import_failed',
] as const;

export type ApiErrorCode = (typeof API_ERROR_CODES)[number];

export function apiError(code: ApiErrorCode, status: number, extra?: Record<string, unknown>): Response {
  return Response.json({ error: code, ...extra }, { status });
}
