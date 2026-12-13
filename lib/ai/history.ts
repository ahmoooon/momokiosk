import type { Content } from '@google/genai';

/** One earlier turn, kept by the kiosk and sent with the next question. `places` are the cards that turn showed. */
export type ChatTurn = { role: 'user' | 'model'; text: string; places?: { id: string; name: string }[] };

export const MAX_TURNS = 6;

export function trimHistory(turns: ChatTurn[]): ChatTurn[] {
  return turns.slice(-MAX_TURNS);
}

/** Earlier turns as Gemini contents; a model turn lists the places it showed, so follow-ups can refer to them. */
export function historyContents(turns: ChatTurn[]): Content[] {
  return trimHistory(turns).map((t) => {
    const shown = t.places?.length ? `\n[Places shown: ${t.places.map((p, i) => `${i + 1}. ${p.name} (${p.id})`).join('; ')}]` : '';
    return { role: t.role, parts: [{ text: t.text + shown }] };
  });
}
