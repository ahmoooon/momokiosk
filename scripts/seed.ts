// First seeding from the laptop: same code path as staff "Reset demo".
import { resetDemo } from '../lib/db/reset.ts';

const count = await resetDemo();
console.log(`Seeded ${count} reservations`);
