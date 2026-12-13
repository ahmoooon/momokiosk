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

/** Primary → (1.5 s) primary again → fallback → AiBusy. Other errors are thrown as they are. */
export async function generateWithFallback(
  client: ModelClient,
  contents: Content[],
  config: GenerateContentConfig,
  sleep: (ms: number) => Promise<void> = sleepMs,
): Promise<ModelReply> {
  const attempts = [PRIMARY_MODEL, PRIMARY_MODEL, FALLBACK_MODEL];
  for (let i = 0; i < attempts.length; i++) {
    try {
      return await client(attempts[i], contents, config);
    } catch (e) {
      if (!isBusyError(e)) throw e;
      console.error(`gemini busy (${attempts[i]}):`, (e as Error).message.slice(0, 120));
      if (i === 0) await sleep(1500);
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
