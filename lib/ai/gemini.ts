import { GoogleGenAI, ThinkingLevel, type Content, type GenerateContentConfig } from '@google/genai';
import { fakeModelClient } from './fake.ts';

/**
 * The only module that calls Gemini (server only, GEMINI_API_KEY). With
 * AI_FAKE=1 (Playwright) it answers from tests/fixtures/ai instead.
 * Model IDs were looked up on the official models page (docs/progress.md).
 */
export const FLASH = 'gemini-3.8-flash';
export const FLASH_LITE = 'gemini-3.1-flash-lite';
/** Flash-Lite first: in Dec 2026 Flash was often overloaded, out of free quota or stalled, while Flash-Lite answered in about 1 s. */
export const PRIMARY_MODEL = FLASH_LITE;
export const FALLBACK_MODEL = FLASH;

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

/** After a 503 or a stalled call the primary rests this long (it is often overloaded for minutes at a time). */
export const BUSY_REST_MS = 60_000;

/**
 * Primary → fallback → (1.5 s) fallback again → AiBusy. Any busy primary
 * (503, stalled past CALL_TIMEOUT_MS, out of quota) rests: BUSY_REST_MS, or
 * PRIMARY_REST_MS for quota, so the next calls skip it and go to the fallback.
 * Other errors are thrown as they are.
 */
export async function generateWithFallback(
  client: ModelClient,
  contents: Content[],
  config: GenerateContentConfig,
  sleep: (ms: number) => Promise<void> = sleepMs,
  clock: () => number = Date.now,
): Promise<ModelReply> {
  const attempts = clock() < primaryRest.until ? [FALLBACK_MODEL, FALLBACK_MODEL] : [PRIMARY_MODEL, FALLBACK_MODEL, FALLBACK_MODEL];
  for (let i = 0; i < attempts.length; i++) {
    const model = attempts[i];
    if (i > 0 && attempts[i - 1] === FALLBACK_MODEL) await sleep(1500);
    try {
      return await withTimeout(client(model, contents, config), CALL_TIMEOUT_MS);
    } catch (e) {
      if (!isBusyError(e)) throw e;
      console.error(`gemini busy (${model}):`, (e as Error).message.slice(0, 120));
      if (model === PRIMARY_MODEL) primaryRest.until = clock() + (isQuotaError(e) ? PRIMARY_REST_MS : BUSY_REST_MS);
    }
  }
  throw new AiBusy('all models busy');
}

/**
 * Per-model config. Flash thinks by default, which made answers slow and once
 * used up the whole output limit; LOW keeps it brief. Flash-Lite gets nothing
 * extra (it doesn't think, and may refuse the setting).
 */
export function modelConfig(model: string, config: GenerateContentConfig): GenerateContentConfig {
  return model === FLASH ? { ...config, thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } } : config;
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
