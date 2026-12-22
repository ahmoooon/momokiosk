import { after } from 'next/server';
import { z } from 'zod';
import { askMoMo, FALLBACK_REPLY } from '@/lib/ai/agent';
import { cacheAnswer, cachedAnswer } from '@/lib/ai/answer-cache';
import { AiBusy, isAiFake, modelClient } from '@/lib/ai/gemini';
import { MAX_TURNS } from '@/lib/ai/history';
import { apiError } from '@/lib/api-errors';
import { recordQuestion } from '@/lib/db/ask-questions';
import { registerRateHit } from '@/lib/db/rate-limits';
import { LOCALES } from '@/lib/i18n/locales';
import { MapsUnavailable } from '@/lib/maps/types';

/** Per kiosk device (user decision 2026-12-13): 10 questions a minute, 200 a day. */
const LIMITS = [
  { prefix: 'ai:min', max: 10, windowSeconds: 60 },
  { prefix: 'ai:day', max: 200, windowSeconds: 86_400 },
] as const;

const body = z.object({
  question: z.string().trim().min(1).max(300),
  history: z
    .array(
      z.object({
        role: z.enum(['user', 'model']),
        text: z.string().max(1200),
        places: z.array(z.object({ id: z.string().max(200), name: z.string().max(200) })).max(5).optional(),
      }),
    )
    .max(MAX_TURNS),
  lang: z.enum(LOCALES),
});
const deviceSchema = z.uuid();

/**
 * Ask MoMo (M4 spec §5.2). Only the Ask button calls this. Only the text of a
 * first question is kept (lib/db/ask-questions), never the device or the
 * answer. Gemini busy on every model → 503 ai_busy, so
 * the screen can offer map search instead.
 */
export async function POST(request: Request) {
  const device = deviceSchema.safeParse(request.headers.get('x-kiosk-device'));
  if (!device.success) return apiError('invalid_input', 400);
  const parsed = body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return apiError('invalid_input', 400);

  try {
    for (const l of LIMITS) {
      const wait = await registerRateHit(`${l.prefix}:${device.data}`, l.max, l.windowSeconds);
      if (wait > 0) return apiError('rate_limited', 429, { retryAfterSec: wait });
    }
    const { question, history, lang } = parsed.data;
    const cached = await cachedAnswer(lang, question, history);
    if (cached) return Response.json(cached);
    const answer = await askMoMo({ ...parsed.data, now: new Date() }, modelClient());
    await cacheAnswer(lang, question, history, answer);
    // First questions only (a follow-up makes no sense alone); never test questions.
    if (history.length === 0 && answer.reply !== FALLBACK_REPLY && !isAiFake()) {
      after(() => recordQuestion(lang, question).catch((e) => console.error('ask question not saved:', (e as Error).message)));
    }
    return Response.json(answer);
  } catch (e) {
    if (e instanceof AiBusy) return apiError('ai_busy', 503);
    if (e instanceof MapsUnavailable) return apiError('maps_unavailable', 503);
    console.error('ask failed:', (e as Error).message);
    return apiError('server_error', 500);
  }
}
