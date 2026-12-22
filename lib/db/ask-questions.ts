import { getServiceClient } from './client.ts';

/**
 * Typed Ask MoMo questions, kept 30 days so the most-asked ones become
 * "Try asking" chips (user decision 2026-12-23: shown automatically, no review).
 */
export const POPULAR_LIMIT = 5;
const KEEP_DAYS = 30;
const MIN_ASKED = 2;

/** Tidied question, or null when it could carry personal details (digits, email, link, phone "+") or is too short or long. */
export function shareableQuestion(raw: string): string | null {
  const q = raw.trim().replace(/\s+/g, ' ');
  if (q.length < 8 || q.length > 120) return null;
  if (/[\p{Nd}@+]|https?:|www\./iu.test(q)) return null;
  return q;
}

/** Most asked first, asked at least twice, case-insensitive, without the existing sample chips. */
export function rankQuestions(rows: { question: string }[], samples: string[]): string[] {
  const skip = new Set(samples.map((s) => s.trim().toLowerCase()));
  const counts = new Map<string, { text: string; n: number }>();
  for (const { question } of rows) {
    const k = question.toLowerCase();
    if (skip.has(k)) continue;
    const c = counts.get(k);
    if (c) c.n++;
    else counts.set(k, { text: question, n: 1 });
  }
  return [...counts.values()]
    .filter((c) => c.n >= MIN_ASKED)
    .sort((a, b) => b.n - a.n)
    .slice(0, POPULAR_LIMIT)
    .map((c) => c.text);
}

const since = (now: Date) => new Date(now.getTime() - KEEP_DAYS * 86_400_000).toISOString();

export async function recordQuestion(locale: string, raw: string, now = new Date()): Promise<void> {
  const question = shareableQuestion(raw);
  if (!question) return;
  const db = getServiceClient();
  const { error } = await db.from('ask_questions').insert({ locale, question });
  if (error) throw new Error(`ask_questions insert: ${error.code}`);
  await db.from('ask_questions').delete().lt('asked_at', since(now));
}

export async function popularQuestions(locale: string, samples: string[], now = new Date()): Promise<string[]> {
  const { data, error } = await getServiceClient()
    .from('ask_questions')
    .select('question')
    .eq('locale', locale)
    .gte('asked_at', since(now))
    .order('asked_at', { ascending: false })
    .limit(5000);
  if (error) throw new Error(`ask_questions select: ${error.code}`);
  return rankQuestions(data ?? [], samples);
}
