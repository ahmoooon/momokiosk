import { z } from 'zod';
import { klLocalToIso } from '../time.ts';

/** Staff event form (M2 spec §6.6). Inputs are form strings; times are KL `datetime-local` values. */
const LOCAL_DATETIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/;
const blankToNull = (v: unknown) => (typeof v === 'string' && v.trim() === '' ? null : v);
const text = (max: number) => z.string().trim().max(max);
const optionalText = (max: number) => z.preprocess(blankToNull, z.string().trim().max(max).nullable());

export const EVENT_AVAILABILITY = ['open', 'limited', 'full'] as const;
export type EventAvailability = (typeof EVENT_AVAILABILITY)[number];

export const eventFormSchema = z
  .object({
    title: text(120).min(1),
    description: text(2000),
    venue: text(120),
    startsAt: z.string().regex(LOCAL_DATETIME).transform(klLocalToIso),
    endsAt: z.preprocess(blankToNull, z.string().regex(LOCAL_DATETIME).transform(klLocalToIso).nullable()),
    feeMyr: z.preprocess(
      (v) => (blankToNull(v) === null ? null : typeof v === 'string' ? Number(v) : v),
      z.number().finite().min(0).max(100_000).multipleOf(0.01).nullable(),
    ),
    requirements: optionalText(500),
    registrationUrl: z.preprocess(
      blankToNull,
      z
        .url({ protocol: /^https$/ })
        .max(500)
        .nullable(),
    ),
    availability: z.enum(EVENT_AVAILABILITY),
  })
  .superRefine((v, ctx) => {
    // Zod still runs this when a field failed; compare only two converted (ISO, UTC) times.
    const iso = (x: unknown) => typeof x === 'string' && x.endsWith('Z');
    if (iso(v.startsAt) && iso(v.endsAt) && v.endsAt! <= v.startsAt) {
      ctx.addIssue({ code: 'custom', path: ['endsAt'], message: 'end_before_start' });
    }
  });

export type EventInput = z.output<typeof eventFormSchema>;

/** Names of the form fields that failed, for per-field messages. */
export function failedFields(error: z.ZodError): string[] {
  return [...new Set(error.issues.map((i) => String(i.path[0] ?? 'form')))];
}
