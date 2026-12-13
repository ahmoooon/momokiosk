// Imports the official mall directories (Pavilion KL, The Exchange TRX) as dated
// snapshots. Same code path as the staff Re-import button. Run: npm run import-malls
import { DIRECTORY_SOURCES } from '../lib/malls/directories.ts';
import { defaultDeps, importDirectory } from '../lib/malls/import.ts';

let failed = false;
for (const src of DIRECTORY_SOURCES) {
  const r = await importDirectory(src, defaultDeps());
  if (r.ok) console.log(`${src.name}: ${r.count} stores`);
  else {
    failed = true;
    console.log(`${src.name}: import failed (${r.error}, ${r.count} found); the previous list is kept`);
  }
}
if (failed) process.exitCode = 1;
