import type { AskAnswer } from './agent.ts';
import { FALLBACK_REPLY } from './agent.ts';

/**
 * Remembers Gemini's answer to a sample question (the "Try asking" chips) for
 * 10 minutes, so repeat taps on a busy showcase day don't use the free quota.
 * Only a sample tapped as the first question, in the same language, and never
 * an answer that prepared a hotel request or could not answer.
 * shortcut: in memory per server instance, so another instance asks again; move to the database if quota still runs out.
 */
export const ANSWER_TTL_MS = 10 * 60_000;
export const answerCache = new Map<string, { answer: AskAnswer; at: number }>();

const samplesByLocale = new Map<string, Set<string>>();

async function samples(lang: string): Promise<Set<string>> {
  let set = samplesByLocale.get(lang);
  if (!set) {
    const m = (await import(`../../messages/${lang}.json`)).default as { kiosk: { ask: { samples: string[] }; start: { askSamples: string[] } } };
    set = new Set([...m.kiosk.ask.samples, ...m.kiosk.start.askSamples].map((q) => q.trim()));
    samplesByLocale.set(lang, set);
  }
  return set;
}

async function key(lang: string, question: string, history: readonly unknown[]): Promise<string | null> {
  const q = question.trim();
  return history.length === 0 && (await samples(lang)).has(q) ? `${lang}\n${q}` : null;
}

export async function cachedAnswer(lang: string, question: string, history: readonly unknown[], now = Date.now()): Promise<AskAnswer | null> {
  const k = await key(lang, question, history);
  const hit = k ? answerCache.get(k) : undefined;
  return hit && now - hit.at < ANSWER_TTL_MS ? hit.answer : null;
}

export async function cacheAnswer(lang: string, question: string, history: readonly unknown[], answer: AskAnswer, now = Date.now()): Promise<void> {
  if (answer.request || answer.reply === FALLBACK_REPLY) return;
  const k = await key(lang, question, history);
  if (k) answerCache.set(k, { answer, at: now });
}
