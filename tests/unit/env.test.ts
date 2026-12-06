import { describe, it, expect } from 'vitest';
import { missingEnvNames, sessionSecretProblems, ENV_GROUPS } from '../../lib/env.ts';

describe('env', () => {
  it('lists blank and undefined names', () => {
    expect(missingEnvNames({ A: 'x', B: '  ' }, ['A', 'B', 'C'])).toEqual(['B', 'C']);
  });

  it('rejects a short SESSION_SECRET', () => {
    expect(sessionSecretProblems({ SESSION_SECRET: 'short', STAFF_PASSWORD: 'p' })).toContain(
      'SESSION_SECRET must be at least 32 characters',
    );
  });

  it('rejects SESSION_SECRET equal to STAFF_PASSWORD without echoing it', () => {
    const s = 'x'.repeat(40);
    const problems = sessionSecretProblems({ SESSION_SECRET: s, STAFF_PASSWORD: s });
    expect(problems).toContain('SESSION_SECRET must differ from STAFF_PASSWORD');
    expect(JSON.stringify(problems)).not.toContain(s);
  });

  it('accepts a good secret', () => {
    expect(sessionSecretProblems({ SESSION_SECRET: 'y'.repeat(32), STAFF_PASSWORD: 'p' })).toEqual([]);
  });

  it('M1 group has 11 names', () => {
    expect(ENV_GROUPS.M1).toHaveLength(11);
  });
});
