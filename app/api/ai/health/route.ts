import { isAiFake } from '@/lib/ai/gemini';

/** Lets tests prove they are talking to fake Gemini before they ask. */
export function GET() {
  return Response.json({ fake: isAiFake() }, { headers: { 'cache-control': 'no-store' } });
}
