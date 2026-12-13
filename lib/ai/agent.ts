import { FunctionCallingConfigMode, type Content, type GenerateContentConfig } from '@google/genai';
import { z } from 'zod';
import { LOCALE_META, type Locale } from '../i18n/locales.ts';
import { hotel } from '../maps/hotel.ts';
import type { PlaceCard } from '../maps/place-card.ts';
import type { RouteMode, RouteView } from '../maps/route.ts';
import type { ValidRequest } from '../rules/requests.ts';
import { generateWithFallback, type FunctionCall, type ModelClient } from './gemini.ts';
import { historyContents, type ChatTurn } from './history.ts';
import { systemInstruction } from './prompt.ts';
import { routeKey, runTool, TOOL_DECLARATIONS, type ToolContext } from './tools.ts';

export type AskAnswer = {
  reply: string;
  places: PlaceCard[];
  route: { placeId: string; placeName: string; mode: RouteMode; view: RouteView } | null;
  request: ValidRequest | null;
  checkedAt: string;
};

export const MAX_ROUNDS = 4;
export const MAX_CARDS = 5;
export const FALLBACK_REPLY = "Sorry, I couldn't work that out. Please try asking another way, or ask reception.";

const respondArgs = z.object({
  text: z.string().min(1).max(1200),
  placeIds: z.array(z.string()).optional(),
  routePlaceId: z.string().optional(),
  routeMode: z.string().optional(),
  showRequest: z.boolean().optional(),
});

function answerFrom(call: FunctionCall, ctx: ToolContext): AskAnswer {
  const checkedAt = ctx.now.toISOString();
  const a = respondArgs.safeParse(call.args);
  if (!a.success) {
    console.warn('ask fallback: bad respond args', a.error.issues.map((i) => `${i.path.join('.')}:${i.code}`).join(' '));
    return { reply: FALLBACK_REPLY, places: [], route: null, request: null, checkedAt };
  }
  // Only places a tool returned during this question: Gemini cannot add one.
  const ids = [...new Set(a.data.placeIds ?? [])];
  const places = ids.flatMap((id) => (ctx.places.has(id) ? [ctx.places.get(id)!] : [])).slice(0, MAX_CARDS);
  const route = a.data.routePlaceId ? (ctx.routes.get(routeKey(a.data.routePlaceId, a.data.routeMode ?? '')) ?? null) : null;
  return { reply: a.data.text.trim(), places, route, request: a.data.showRequest ? ctx.request : null, checkedAt };
}

/**
 * Answers one guest question (spec §5.2): Gemini must call a function every
 * round; our tools run, their results go back as data; `respond` ends it.
 * At most MAX_ROUNDS model calls (each with its own retry and fallback).
 */
export async function askMoMo(
  input: { question: string; history: ChatTurn[]; lang: Locale; now: Date },
  client: ModelClient,
  sleep?: (ms: number) => Promise<void>,
): Promise<AskAnswer> {
  const h = hotel();
  const ctx: ToolContext = { hotel: h, lang: input.lang, now: input.now, places: new Map(), routes: new Map(), request: null };
  const config: GenerateContentConfig = {
    systemInstruction: systemInstruction({ langName: LOCALE_META[input.lang].endonym, now: input.now, hotel: h }),
    tools: [{ functionDeclarations: TOOL_DECLARATIONS }],
    toolConfig: { functionCallingConfig: { mode: FunctionCallingConfigMode.ANY } },
    temperature: 0.3,
    // Thinking tokens count against this; the reply itself stays short (respond text ≤ 1200 chars).
    maxOutputTokens: 2048,
  };
  const contents: Content[] = [...historyContents(input.history), { role: 'user', parts: [{ text: input.question }] }];

  for (let round = 0; round < MAX_ROUNDS; round++) {
    const reply = await generateWithFallback(client, contents, config, sleep);
    contents.push(reply.content);
    const respond = reply.calls.find((c) => c.name === 'respond');
    if (respond) return answerFrom(respond, ctx);
    if (reply.calls.length === 0) {
      console.warn(`ask fallback: no function call in round ${round + 1}`);
      break;
    }
    const results = await Promise.all(reply.calls.map((c) => runTool(c, ctx)));
    contents.push({
      role: 'user',
      parts: reply.calls.map((c, i) => ({ functionResponse: { name: c.name, response: { data: results[i] } } })),
    });
  }
  if (contents.at(-1)?.role === 'user') console.warn(`ask fallback: no respond after ${MAX_ROUNDS} rounds`);
  return { reply: FALLBACK_REPLY, places: [], route: null, request: null, checkedAt: input.now.toISOString() };
}
