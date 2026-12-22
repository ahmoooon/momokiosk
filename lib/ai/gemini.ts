import { GoogleGenAI, ThinkingLevel, type Content, type GenerateContentConfig } from '@google/genai';
import { fakeModelClient } from './fake.ts';

/**
 * The only module that calls Gemini (server only, GEMINI_API_KEY). With
 * AI_FAKE=1 (Playwright) it answers from tests/fixtures/ai instead.
 * Model IDs were looked up on the official models page (docs/progress.md).
 */
export const PRIMARY_MODEL = 'gemini-3.8-flash';
export const FALLBACK_MODEL = 'gemini-3.1-flash-lite';

export type FunctionCall = { name: string; args: Record<string, unknown> };
/** One model turn: the functions it asked for, and its content to append to the conversation. */
export type ModelReply = { calls: FunctionCall[]; content: Content };
export type ModelClient = (model: string, contents: Content[], config: GenerateContentConfig) => Promise<ModelReply>;

/** Every model was busy or out of quota: the screen says "MoMo AI is busy". */
export class AiBusy extends Error {}

export function isAiFake(): boolean {
  return process.env.AI_FAKE === '1';
}

/** Quota, overload, server trouble or no connection: worth a retry or the fallback model. */
export function isBusyError(e: unknown): boolean {
  const status = (e as { status?: unknown })?.status;
  if (typeof status === 'number') return status === 429 || status >= 500;
  const msg = e instanceof Error ? e.message : '';
  return /RESOURCE_EXHAUSTED|UNAVAILABLE|fetch failed|network|timed? ?out/i.test(msg) || e instanceof TypeError;
}

const sleepMs = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

/** A model call that has not answered by now is treated as busy (it once hung until Vercel's 300 s limit). */
export const CALL_TIMEOUT_MS = 20_000;
class CallTimeout extends Error {}

function withTimeout<T>(p: Promise<T>, ms: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new CallTimeout(`timed out after ${ms} ms`)), ms);
  });
  return Promise.race([p, timeout]).finally(() => clearTimeout(timer));
}

/** Out of quota (429 / RESOURCE_EXHAUSTED): retrying the same model soon won't help. */
export function isQuotaError(e: unknown): boolean {
  const status = (e as { status?: unknown })?.status;
  if (status === 429) return true;
  return e instanceof Error && /RESOURCE_EXHAUSTED|quota/i.test(e.message);
}

/** After a quota error the primary rests this long; questions go straight to the fallback meanwhile. */
export const PRIMARY_REST_MS = 5 * 60_000;
/** Per server instance; exported so tests can reset it. */
export const primaryRest = { until: 0 };

/**
 * Primary → (1.5 s) primary again → fallback → AiBusy, for overload (503).
 * A call with no answer after CALL_TIMEOUT_MS goes straight to the fallback.
 * Out of quota: no retry, straight to the fallback, and the primary rests for
 * PRIMARY_REST_MS. Other errors are thrown as they are.
 */
export async function generateWithFallback(
  client: ModelClient,
  contents: Content[],
  config: GenerateContentConfig,
  sleep: (ms: number) => Promise<void> = sleepMs,
  clock: () => number = Date.now,
): Promise<ModelReply> {
  const resting = clock() < primaryRest.until;
  const attempts = resting ? [FALLBACK_MODEL] : [PRIMARY_MODEL, PRIMARY_MODEL, FALLBACK_MODEL];
  for (let i = 0; i < attempts.length; i++) {
    const model = attempts[i];
    try {
      return await withTimeout(client(model, contents, config), CALL_TIMEOUT_MS);
    } catch (e) {
      if (!isBusyError(e)) throw e;
      console.error(`gemini busy (${model}):`, (e as Error).message.slice(0, 120));
      if (model === PRIMARY_MODEL && isQuotaError(e)) {
        primaryRest.until = clock() + PRIMARY_REST_MS;
        i = attempts.lastIndexOf(FALLBACK_MODEL) - 1;
      } else if (model === PRIMARY_MODEL && e instanceof CallTimeout) {
        // A second 20 s wait on the same stalled model is too long for a guest: go to the fallback.
        i = attempts.lastIndexOf(FALLBACK_MODEL) - 1;
      } else if (i === 0 && !resting) {
        await sleep(1500);
      }
    }
  }
  throw new AiBusy('all models busy');
}

/**
 * Per-model config. The primary model thinks by default, which made answers
 * slow and once used up the whole output limit; LOW keeps it brief. The
 * fallback model gets nothing extra (it doesn't think, and may refuse the setting).
 */
export function modelConfig(model: string, config: GenerateContentConfig): GenerateContentConfig {
  return model === PRIMARY_MODEL ? { ...config, thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } } : config;
}

let real: GoogleGenAI | null = null;

const realClient: ModelClient = async (model, contents, config) => {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new Error('Missing environment variables: GEMINI_API_KEY');
  real ??= new GoogleGenAI({ apiKey: key });
  const res = await real.models.generateContent({ model, contents, config: modelConfig(model, config) });
  const content = res.candidates?.[0]?.content ?? { role: 'model', parts: [] };
  const calls = (res.functionCalls ?? []).map((c) => ({ name: c.name ?? '', args: (c.args ?? {}) as Record<string, unknown> }));
  // Diagnostics only: no question text or tool arguments, so no guest data.
  const u = res.usageMetadata;
  console.info(
    `gemini ${model}: finish=${res.candidates?.[0]?.finishReason ?? 'none'} calls=[${calls.map((c) => c.name).join(',')}]` +
      ` tokens in=${u?.promptTokenCount ?? '?'} out=${u?.candidatesTokenCount ?? '?'} thoughts=${u?.thoughtsTokenCount ?? 0}`,
  );
  return { calls, content };
};

export function modelClient(): ModelClient {
  return isAiFake() ? fakeModelClient : realClient;
}
