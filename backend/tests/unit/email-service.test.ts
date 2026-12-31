import { Writable } from 'node:stream';
import { describe, expect, it } from 'vitest';
import { createTurnstileVerifier } from '../../src/auth/turnstile.ts';
import { buildAppConfig } from '../../src/config/config.ts';
import { loadEnvOrThrow } from '../../src/config/env.ts';
import {
  createEmailProviderFromConfig,
  createEmailService,
  EmailProviderError,
  renderVerificationEmail,
  type EmailMessage,
  type EmailProviderPort,
} from '../../src/email/index.ts';
import { createLogger } from '../../src/logging/logger.ts';

function createSilentLogger() {
  const lines: string[] = [];
  const logger = createLogger({
    level: 'info',
    destination: new Writable({
      write(chunk, _enc, cb) {
        lines.push(chunk.toString('utf8'));
        cb();
      },
    }),
  });
  return { logger, lines };
}

describe('Email provider abstraction and verification templates', () => {
  it('renders verification email with HTML escaping and plain-text fallback', () => {
    const rendered = renderVerificationEmail({
      fullName: 'Maya <script>alert(1)</script> Chen',
      verificationUrl: 'https://app.eventflow.test/verify-email?token=abc123token',
      expiresInHours: 24,
      appName: 'EventFlow OS',
    });

    expect(rendered.templateName).toBe('account_verification');
    expect(rendered.subject).toContain('EventFlow OS');
    expect(rendered.html).not.toContain('<script>');
    expect(rendered.html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
    expect(rendered.html).toContain('https://app.eventflow.test/verify-email?token=abc123token');
    expect(rendered.text).toContain('https://app.eventflow.test/verify-email?token=abc123token');
    expect(rendered.text).toContain('24 hours');
  });

  it('retries retryable provider failures with exponential backoff and logs without exposing tokens', async () => {
    const { logger, lines } = createSilentLogger();
    let calls = 0;

    const flakyProvider: EmailProviderPort = {
      name: 'smtp',
      configured: true,
      async send(_msg: EmailMessage) {
        calls += 1;
        if (calls < 3) {
          throw new EmailProviderError('Temporary SMTP 421 busy', {
            retryable: true,
            code: 'SMTP_421',
          });
        }
        return { messageId: 'msg-retry-ok', provider: 'smtp', accepted: true };
      },
    };

    const service = createEmailService({
      provider: flakyProvider,
      logger,
      maxAttempts: 3,
      baseRetryDelayMs: 1,
    });

    const result = await service.sendWithRetry({
      to: 'maya@example.com',
      subject: 'Verify email',
      html: '<p>https://app.test/verify-email?token=SUPER_SECRET_RAW_TOKEN_999</p>',
      text: 'https://app.test/verify-email?token=SUPER_SECRET_RAW_TOKEN_999',
      templateName: 'account_verification',
      correlationId: 'corr-123',
    });

    expect(result.delivered).toBe(true);
    expect(result.attempts).toBe(3);
    expect(result.messageId).toBe('msg-retry-ok');

    const serializedLogs = lines.join('\n');
    expect(serializedLogs).toContain('email.delivery.succeeded');
    expect(serializedLogs).not.toContain('SUPER_SECRET_RAW_TOKEN_999');
    expect(serializedLogs).not.toContain('maya@example.com');
  });

  it('does not retry non-retryable provider errors and reports failure honestly', async () => {
    const { logger } = createSilentLogger();
    let calls = 0;

    const failingProvider: EmailProviderPort = {
      name: 'resend',
      configured: true,
      async send() {
        calls += 1;
        throw new EmailProviderError('Invalid API key', {
          retryable: false,
          code: 'RESEND_HTTP_401',
        });
      },
    };

    const service = createEmailService({
      provider: failingProvider,
      logger,
      maxAttempts: 3,
      baseRetryDelayMs: 1,
    });

    const result = await service.sendWithRetry({
      to: 'alex@example.com',
      subject: 'Verify email',
      html: '<p>hello</p>',
      text: 'hello',
      templateName: 'account_verification',
    });

    expect(calls).toBe(1);
    expect(result.delivered).toBe(false);
    expect(result.errorCode).toBe('RESEND_HTTP_401');
  });

  it('uses log transport in development when unconfigured and fails closed in production', async () => {
    const { logger } = createSilentLogger();

    const devConfig = buildAppConfig(loadEnvOrThrow({ NODE_ENV: 'development' }));
    const devProvider = createEmailProviderFromConfig(devConfig, logger);
    expect(devProvider.name).toBe('log');
    expect(devProvider.configured).toBe(true);

    const prodConfig = buildAppConfig(
      loadEnvOrThrow({
        NODE_ENV: 'production',
        APP_URL: 'https://app.eventflow.test',
        DATABASE_URL: 'postgresql://user:pass@db.internal:5432/app?sslmode=require',
        REDIS_CACHE_URL: 'rediss://cache.internal:6379/0',
        REDIS_QUEUE_URL: 'rediss://queue.internal:6380/0',
        ENCRYPTION_MASTER_KEY: 'a'.repeat(64),
        EMAIL_PROVIDER: 'resend',
      })
    );
    const prodProvider = createEmailProviderFromConfig(prodConfig, logger);
    expect(prodProvider.configured).toBe(false);
    await expect(
      prodProvider.send({
        to: 'user@example.com',
        subject: 'Test',
        html: '<p>Test</p>',
        text: 'Test',
        templateName: 'account_verification',
      })
    ).rejects.toThrow(/not configured/i);
  });

  it('bypasses Turnstile when unconfigured and rejects missing token when enabled', async () => {
    const disabled = createTurnstileVerifier({});
    expect(disabled.enabled).toBe(false);
    expect((await disabled.verify(undefined)).verified).toBe(true);

    const enabled = createTurnstileVerifier({ secretKey: 'test-turnstile-secret' });
    expect(enabled.enabled).toBe(true);
    const missingResult = await enabled.verify(undefined);
    expect(missingResult.verified).toBe(false);
    expect(missingResult.errorCodes).toContain('missing-input-response');
  });
});
