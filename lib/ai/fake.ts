import type { Content } from '@google/genai';
import rounds from '../../tests/fixtures/ai/rounds.json' with { type: 'json' };
import type { ModelClient } from './gemini.ts';

/**
 * Stand-in Gemini for Playwright (AI_FAKE=1). Each scripted question lists its
 * rounds of function calls; the round is the number of model turns since the
 * question. `e2e-busy` is busy on every model. Unknown questions get a
 * clarifying reply.
 */
type Script = Record<string, { name: string; args: Record<string, unknown> }[][]>;
const SCRIPT = rounds as Script;

const key = (q: string) => q.trim().toLowerCase().replace(/[?.!]+$/, '');

export const fakeModelClient: ModelClient = async (_model, contents: Content[]) => {
  let qIndex = -1;
  for (let i = contents.length - 1; i >= 0; i--) {
    if (contents[i].role === 'user' && contents[i].parts?.some((p) => typeof p.text === 'string')) {
      qIndex = i;
      break;
    }
  }
  const question = contents[qIndex]?.parts?.find((p) => typeof p.text === 'string')?.text ?? '';
  if (key(question) === 'e2e-busy') throw Object.assign(new Error('RESOURCE_EXHAUSTED'), { status: 429 });
  const round = contents.slice(qIndex + 1).filter((c) => c.role === 'model').length;
  const script = SCRIPT[key(question)] ?? [[{ name: 'respond', args: { text: 'Could you tell me a bit more about what you are looking for?' } }]];
  const calls = script[Math.min(round, script.length - 1)];
  return { calls, content: { role: 'model', parts: calls.map((c) => ({ functionCall: { name: c.name, args: c.args } })) } };
};
