import { KL_OFFSET_MS } from '../time.ts';

export type DayPart = 'morning' | 'afternoon' | 'evening';

/** Greeting by Kuala Lumpur hour: 05–11 morning, 12–17 afternoon, otherwise evening. */
export function greetingFor(now: Date): DayPart {
  const hour = new Date(now.getTime() + KL_OFFSET_MS).getUTCHours();
  if (hour >= 5 && hour < 12) return 'morning';
  if (hour >= 12 && hour < 18) return 'afternoon';
  return 'evening';
}
