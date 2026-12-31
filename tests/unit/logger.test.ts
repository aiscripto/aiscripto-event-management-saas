import { Writable } from 'node:stream';
import { describe, expect, it } from 'vitest';
import { createLogger, runWithRequestContext } from '../../server/logging/logger.ts';
import {
  maskEmail,
  maskPhone,
  REDACTED_VALUE,
  redactValue,
  scrubStringSecrets,
} from '../../server/logging/redaction.ts';

function captureLogs() {
  const lines: string[] = [];
  const stream = new Writable({
    write(chunk, _encoding, callback) {
      lines.push(chunk.toString('utf8'));
      callback();
    },
  });
  return {
    stream,
    getEntries: () =>
      lines
        .join('')
        .trim()
        .split('\n')
        .filter(Boolean)
        .map((line) => JSON.parse(line) as Record<string, unknown>),
  };
}

describe('Structured logging & redaction (server/logging/)', () => {
  it('redacts sensitive keys recursively and masks email/phone PII', () => {
    const input = {
      password: 'plain-password',
      nested: {
        accessToken: 'jwt-like-token',
        cardNumber: '4111111111111111',
        cvv: '123',
        email: 'organizer@example.com',
        phone: '+1-415-555-0199',
        safeField: 'event-platform',
      },
    };

    const output = redactValue(input) as {
      password: string;
      nested: Record<string, unknown>;
    };

    expect(output.password).toBe(REDACTED_VALUE);
    expect(output.nested['accessToken']).toBe(REDACTED_VALUE);
    expect(output.nested['cardNumber']).toBe(REDACTED_VALUE);
    expect(output.nested['cvv']).toBe(REDACTED_VALUE);
    expect(output.nested['email']).toBe('o***@example.com');
    expect(output.nested['phone']).toBe('***0199');
    expect(output.nested['safeField']).toBe('event-platform');
  });

  it('scrubs bearer tokens and DSN passwords from free-form strings', () => {
    const raw =
      'Failed calling Bearer abc.def.ghi and postgres://app:topsecret@db.internal:5432/prod';
    const scrubbed = scrubStringSecrets(raw);

    expect(scrubbed).not.toContain('abc.def.ghi');
    expect(scrubbed).not.toContain('topsecret');
    expect(scrubbed).toContain(`Bearer ${REDACTED_VALUE}`);
  });

  it('handles circular references and masks short emails/phones safely', () => {
    const circular: Record<string, unknown> = { ok: true };
    circular['self'] = circular;
    const redacted = redactValue(circular) as Record<string, unknown>;

    expect(redacted['self']).toBe('[Circular]');
    expect(maskEmail('invalid')).toBe(REDACTED_VALUE);
    expect(maskPhone('12')).toBe(REDACTED_VALUE);
  });

  it('emits structured JSON logs with correlationId from AsyncLocalStorage', () => {
    const sink = captureLogs();
    const logger = createLogger({
      level: 'info',
      service: 'test-svc',
      role: 'api',
      environment: 'test',
      destination: sink.stream,
    });

    runWithRequestContext(
      { correlationId: 'corr-12345678', method: 'GET', path: '/health/live', startTimeMs: 0 },
      () => {
        logger.info({ password: 'secret-value', action: 'ping' }, 'Test log message');
      }
    );

    const [entry] = sink.getEntries();
    expect(entry).toBeDefined();
    expect(entry?.['level']).toBe('info');
    expect(entry?.['service']).toBe('test-svc');
    expect(entry?.['env']).toBe('test');
    expect(entry?.['correlationId']).toBe('corr-12345678');
    expect(entry?.['password']).toBe(REDACTED_VALUE);
    expect(entry?.['action']).toBe('ping');
    expect(JSON.stringify(entry)).not.toContain('secret-value');
  });
});
