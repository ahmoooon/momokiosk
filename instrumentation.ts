import { sessionSecretProblems } from './lib/env.ts';

export function register() {
  if (process.env.NEXT_RUNTIME !== 'nodejs') return;
  const problems = sessionSecretProblems(process.env);
  if (problems.length > 0) {
    throw new Error(`Refusing to start: ${problems.join('; ')}`);
  }
}
