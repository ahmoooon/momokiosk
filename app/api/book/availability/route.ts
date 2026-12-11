import { apiError } from '@/lib/api-errors';
import { stayParamsSchema } from '@/lib/book-params';
import { getAvailability } from '@/lib/db/availability';
import { validateStay } from '@/lib/db/stay-rules';
import { klToday } from '@/lib/time';

export async function GET(request: Request) {
  const url = new URL(request.url);
  const parsed = stayParamsSchema.safeParse(Object.fromEntries(url.searchParams));
  if (!parsed.success) return apiError('invalid_input', 400);
  const problem = validateStay(parsed.data, klToday());
  if (problem) return apiError(problem, 400);
  const roomTypes = await getAvailability(parsed.data.arrival, parsed.data.departure);
  return Response.json({ roomTypes });
}
