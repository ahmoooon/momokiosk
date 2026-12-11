// Writes out/qr-sheet.pdf for the seed set (out/ is gitignored).
import { mkdir, writeFile } from 'node:fs/promises';
import { serverEnv } from '../lib/env.ts';
import { buildSeed, demoGuestsFromEnv } from '../lib/db/seed.ts';
import { qrSheetCells, renderQrSheet } from '../lib/qr-sheet.ts';
import { klToday } from '../lib/time.ts';

const env = serverEnv();
const seed = buildSeed({ today: klToday(), secret: env.SESSION_SECRET, demoGuests: demoGuestsFromEnv(env) });
const pdf = await renderQrSheet(qrSheetCells(seed));
await mkdir('out', { recursive: true });
const path = 'out/qr-sheet.pdf';
await writeFile(path, pdf);
console.log(`Wrote ${path}`);
