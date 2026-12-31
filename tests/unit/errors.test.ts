import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import {
  buildProblemDetails,
  mapDatabaseError,
  normalizeError,
  ValidationError,
} from '../../server/errors/app-error.ts';

describe('Centralized RFC 7807 error handling (server/errors/)', () => {
  it('maps Zod validation errors to structured fieldErrors with ERR-025', () => {
    const schema = z.object({ email: z.string().email(), count: z.number().int().min(1) });
    const parsed = schema.safeParse({ email: 'not-an-email', count: 0 });
    expect(parsed.success).toBe(false);

    if (!parsed.success) {
      const normalized = normalizeError(parsed.error);
      expect(normalized).toBeInstanceOf(ValidationError);
      expect(normalized.status).toBe(422);
      expect(normalized.errId).toBe('ERR-025');
      expect(normalized.fieldErrors?.map((f) => f.field)).toEqual(['email', 'count']);
    }
  });

  it('maps PostgreSQL error codes safely without leaking SQL or table details', () => {
    const uniqueErr = mapDatabaseError({
      code: '23505',
      message: 'duplicate key value violates unique constraint "users_email_key"',
    });
    expect(uniqueErr.status).toBe(409);
    expect(uniqueErr.detail).not.toContain('users_email_key');

    const timeoutErr = mapDatabaseError({ code: '57014', message: 'SELECT * FROM secrets' });
    expect(timeoutErr.status).toBe(504);
    expect(timeoutErr.retryable).toBe(true);
    expect(timeoutErr.detail).not.toContain('secrets');

    const connErr = mapDatabaseError({ code: 'ECONNREFUSED', message: 'connect 10.0.0.5:5432' });
    expect(connErr.status).toBe(503);
    expect(connErr.detail).not.toContain('10.0.0.5');

    const rlsErr = mapDatabaseError({ code: '42501', message: 'permission denied for table x' });
    expect(rlsErr.status).toBe(403);
  });

  it('scrubs unexpected 500 errors and emits canonical RFC 7807 ProblemDetails', () => {
    const internal = normalizeError(new Error('SELECT * FROM internal_keys WHERE id=1'));
    const problem = buildProblemDetails(internal, {
      instance: '/api/v1/test',
      correlationId: 'corr-abc-123',
      isProduction: true,
    });

    expect(problem.status).toBe(500);
    expect(problem.errId).toBe('ERR-000');
    expect(problem.code).toBe('INTERNAL_SERVER_ERROR');
    expect(problem.correlationId).toBe('corr-abc-123');
    expect(problem.detail).not.toContain('internal_keys');
    expect(JSON.stringify(problem)).not.toContain('SELECT');
    expect(problem).not.toHaveProperty('stack');
  });
});
