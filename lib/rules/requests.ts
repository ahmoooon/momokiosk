/** Hotel Services request rules (M2 spec §6.2). Pure; used by the kiosk UI and the API. */
export type RequestCategory = 'towels' | 'water' | 'toiletries' | 'housekeeping' | 'maintenance' | 'other';

export const REQUEST_CATEGORIES: readonly RequestCategory[] = ['towels', 'water', 'toiletries', 'housekeeping', 'maintenance', 'other'];

export type RequestItemRule = { quantity: { min: number; max: number; default: number } | null; notesRequired: boolean };

export const REQUEST_ITEMS: Record<RequestCategory, RequestItemRule> = {
  towels: { quantity: { min: 1, max: 4, default: 2 }, notesRequired: false },
  water: { quantity: { min: 1, max: 6, default: 2 }, notesRequired: false },
  toiletries: { quantity: { min: 1, max: 4, default: 1 }, notesRequired: false },
  housekeeping: { quantity: null, notesRequired: false },
  maintenance: { quantity: null, notesRequired: true },
  other: { quantity: null, notesRequired: true },
};

export const NOTES_MAX = 300;
/** Open = pending or in progress. A guard against runaway requests from one stay. */
export const MAX_OPEN_REQUESTS = 10;

export type ValidRequest = { category: RequestCategory; quantity: number | null; notes: string | null };
export type RequestInvalidReason = 'category' | 'quantity' | 'notes_required' | 'notes_too_long';

export function isRequestCategory(x: unknown): x is RequestCategory {
  return typeof x === 'string' && (REQUEST_CATEGORIES as readonly string[]).includes(x);
}

export function validateRequest(input: {
  category: string;
  quantity?: number | null;
  notes?: string | null;
}): { ok: true; value: ValidRequest } | { ok: false; reason: RequestInvalidReason } {
  if (!isRequestCategory(input.category)) return { ok: false, reason: 'category' };
  const rule = REQUEST_ITEMS[input.category];
  const q = input.quantity ?? null;

  if (rule.quantity) {
    if (q === null || !Number.isInteger(q) || q < rule.quantity.min || q > rule.quantity.max) return { ok: false, reason: 'quantity' };
  } else if (q !== null) {
    return { ok: false, reason: 'quantity' };
  }

  const notes = input.notes?.trim() || null;
  if (notes && notes.length > NOTES_MAX) return { ok: false, reason: 'notes_too_long' };
  if (rule.notesRequired && !notes) return { ok: false, reason: 'notes_required' };
  return { ok: true, value: { category: input.category, quantity: q, notes } };
}
