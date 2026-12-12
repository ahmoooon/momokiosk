import { isMapsFake } from '@/lib/maps/google';

/** Lets tests prove they are talking to fake Google before they search. Names no key. */
export function GET() {
  return Response.json({ fake: isMapsFake() }, { headers: { 'cache-control': 'no-store' } });
}
