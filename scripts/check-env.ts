// Prints which environment variable NAMES are missing. Never prints values.
import { ENV_GROUPS, missingEnvNames, sessionSecretProblems } from '../lib/env.ts';

let failed = false;
for (const [group, names] of Object.entries(ENV_GROUPS)) {
  const missing = missingEnvNames(process.env, names);
  if (missing.length === 0) console.log(`${group}: all present`);
  else {
    console.log(`${group} missing: ${missing.join(', ')}`);
    if (group === 'M1') failed = true;
  }
}
const problems = sessionSecretProblems(process.env);
for (const p of problems) console.log(`Problem: ${p}`);
if (problems.length > 0) failed = true;
process.exit(failed ? 1 : 0);
