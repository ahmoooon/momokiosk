import type { FunctionDeclaration } from '@google/genai';
import { z } from 'zod';
import { CATEGORIES } from '../maps/categories.ts';
import { AIRPORTS } from '../maps/airports.ts';
import { placeDetails } from '../maps/google.ts';
import type { Hotel } from '../maps/hotel.ts';
import { toPlaceCard, type PlaceCard } from '../maps/place-card.ts';
import { ROUTE_MODES, routeFromHotel, type RouteMode, type RouteView } from '../maps/route.ts';
import { searchPlaces } from '../maps/search.ts';
import { REQUEST_CATEGORIES, validateRequest, type ValidRequest } from '../rules/requests.ts';
import { nextKlTime } from '../time.ts';
import type { FunctionCall } from './gemini.ts';

/** What the tools found while answering one question; the answer may only show these. */
export type ToolContext = {
  hotel: Hotel;
  lang: string;
  now: Date;
  places: Map<string, PlaceCard>;
  routes: Map<string, { placeId: string; placeName: string; mode: RouteMode; view: RouteView }>;
  request: ValidRequest | null;
};

export const routeKey = (placeId: string, mode: string) => `${placeId}|${mode}`;

export const TOOL_DECLARATIONS: FunctionDeclaration[] = [
  {
    name: 'search_places',
    description: "Find places around MoMo's (within about 5 km; category food 3 km; airports 60 km), nearest first, up to 10.",
    parametersJsonSchema: {
      type: 'object',
      properties: {
        query: { type: 'string', description: 'Free text such as "chicken rice", "halal mamak", "Prada". Wins over category.' },
        category: { type: 'string', enum: [...CATEGORIES], description: 'food = local food / mamak.' },
        openNow: { type: 'boolean' },
      },
    },
  },
  {
    name: 'place_details',
    description: 'Details of one place found earlier, including its weekly opening hours.',
    parametersJsonSchema: { type: 'object', properties: { placeId: { type: 'string' } }, required: ['placeId'] },
  },
  {
    name: 'get_route',
    description: "Route from MoMo's to a place: walk, drive or transit (public transport).",
    parametersJsonSchema: {
      type: 'object',
      properties: {
        placeId: { type: 'string' },
        mode: { type: 'string', enum: [...ROUTE_MODES] },
        departAt: { type: 'string', description: 'Optional 24-hour Kuala Lumpur time "HH:MM" to leave at (transit only); the next such time.' },
      },
      required: ['placeId', 'mode'],
    },
  },
  {
    name: 'prepare_service_request',
    description: 'Prepare (not send) a hotel request for the guest to verify and confirm. Quantity is needed for towels, water and toiletries.',
    parametersJsonSchema: {
      type: 'object',
      properties: {
        category: { type: 'string', enum: [...REQUEST_CATEGORIES] },
        quantity: { type: 'integer' },
        notes: { type: 'string' },
      },
      required: ['category'],
    },
  },
  {
    name: 'respond',
    description: 'Give the final answer to the guest. Always the last call.',
    parametersJsonSchema: {
      type: 'object',
      properties: {
        text: { type: 'string', description: '1 to 3 sentences in the kiosk language.' },
        placeIds: { type: 'array', items: { type: 'string' }, description: 'Places to show as numbered cards, best first, at most 5.' },
        routePlaceId: { type: 'string', description: 'Show the route fetched for this place.' },
        routeMode: { type: 'string', enum: [...ROUTE_MODES] },
        showRequest: { type: 'boolean', description: 'Show the prepared hotel request for the guest to confirm.' },
      },
      required: ['text'],
    },
  },
];

const PLACE_ID = z.string().regex(/^[A-Za-z0-9_-]{6,200}$/);
const searchArgs = z.object({ query: z.string().max(100).optional(), category: z.enum(CATEGORIES).optional(), openNow: z.boolean().optional() });
const detailsArgs = z.object({ placeId: PLACE_ID });
const routeArgs = z.object({ placeId: PLACE_ID, mode: z.enum(ROUTE_MODES), departAt: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/).optional() });
const requestArgs = z.object({ category: z.string(), quantity: z.number().nullable().optional(), notes: z.string().nullable().optional() });

/** The few fields Gemini needs to choose and talk about a place. */
const brief = (p: PlaceCard) => ({
  id: p.id,
  name: p.name,
  category: p.category,
  address: p.address,
  distanceM: p.distanceM,
  openNow: p.openNow,
  todayHours: p.todayHours,
  rating: p.rating,
});

async function placeName(ctx: ToolContext, placeId: string): Promise<string> {
  const known = ctx.places.get(placeId)?.name ?? Object.values(AIRPORTS).find((a) => a.placeId === placeId)?.name;
  if (known) return known;
  const card = toPlaceCard(await placeDetails(placeId, ctx.lang), ctx.hotel, ctx.now);
  ctx.places.set(card.id, card);
  return card.name;
}

/** Runs one of Gemini's function calls with our own code. Bad arguments come back as an error for Gemini to fix. */
export async function runTool(call: FunctionCall, ctx: ToolContext): Promise<Record<string, unknown>> {
  switch (call.name) {
    case 'search_places': {
      const a = searchArgs.safeParse(call.args);
      if (!a.success) return { error: 'invalid arguments' };
      const found = await searchPlaces({ cat: a.data.category, q: a.data.query, openNow: a.data.openNow ?? false, lang: ctx.lang }, ctx.hotel, ctx.now);
      for (const p of found) ctx.places.set(p.id, p);
      return { places: found.map(brief) };
    }
    case 'place_details': {
      const a = detailsArgs.safeParse(call.args);
      if (!a.success) return { error: 'invalid arguments' };
      const raw = await placeDetails(a.data.placeId, ctx.lang);
      const card = toPlaceCard(raw, ctx.hotel, ctx.now);
      ctx.places.set(card.id, card);
      return { place: brief(card), weeklyHours: raw.currentOpeningHours?.weekdayDescriptions ?? null };
    }
    case 'get_route': {
      const a = routeArgs.safeParse(call.args);
      if (!a.success) return { error: 'invalid arguments' };
      const departure = a.data.departAt ? nextKlTime(ctx.now, a.data.departAt) : undefined;
      const view = await routeFromHotel(ctx.hotel.placeId, a.data.placeId, a.data.mode, ctx.lang, a.data.mode === 'transit' ? departure : undefined);
      if (!view) return { route: null, note: `No ${a.data.mode} route found.` };
      const name = await placeName(ctx, a.data.placeId);
      ctx.routes.set(routeKey(a.data.placeId, a.data.mode), { placeId: a.data.placeId, placeName: name, mode: a.data.mode, view });
      return {
        route: { to: name, mode: a.data.mode, durationMin: Math.round(view.durationS / 60), distanceKm: Math.round(view.distanceM / 100) / 10, fare: view.fare, leaves: view.departure, arrives: view.arrival, steps: view.steps },
        ...(departure ? { askedToLeaveAt: departure.toISOString() } : {}),
      };
    }
    case 'prepare_service_request': {
      const a = requestArgs.safeParse(call.args);
      if (!a.success) return { ok: false, reason: 'invalid arguments' };
      const valid = validateRequest(a.data);
      if (!valid.ok) return { ok: false, reason: valid.reason };
      ctx.request = valid.value;
      return { ok: true, request: valid.value, note: 'Draft only. The guest verifies and sends it on the next screen.' };
    }
    default:
      return { error: `unknown function ${call.name}` };
  }
}
