import { expect, it } from 'vitest';
import en from '../../messages/en.json';
import { API_ERROR_CODES } from '../../lib/api-errors.ts';

it('every API error code has an English message', () => {
  const errors = (en as { errors?: Record<string, unknown> }).errors;
  for (const c of API_ERROR_CODES) expect(errors?.[c], c).toBeTypeOf('string');
});
