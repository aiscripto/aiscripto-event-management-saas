import { describe, expect, it } from 'vitest';
import { formatEnvIssues, parseCorsOrigins, validateEnv } from '../../server/config/env.ts';

describe('Environment validation (server/config/env.ts)', () => {
  it('accepts minimal local development environment with safe defaults', () => {
    const result = validateEnv({ NODE_ENV: 'development' });
    expect(result.success).toBe(true);
    expect(result.data?.PORT).toBe(3000);
    expect(result.data?.HOST).toBe('0.0.0.0');
    expect(result.data?.APP_ROLE).toBe('api');
    expect(result.data?.S3_BUCKET_QUARANTINE).toBe('uploads-quarantine');
  });

  it('treats AI Studio template placeholders as unconfigured', () => {
    const result = validateEnv({
      NODE_ENV: 'development',
      GEMINI_API_KEY: 'MY_GEMINI_API_KEY',
      APP_URL: 'MY_APP_URL',
    });
    expect(result.success).toBe(true);
    expect(result.data?.GEMINI_API_KEY).toBeUndefined();
    expect(result.data?.APP_URL).toBeUndefined();
  });

  it('fails fast in production when required variables are missing', () => {
    const result = validateEnv({ NODE_ENV: 'production' });
    expect(result.success).toBe(false);
    const vars = result.issues.map((i) => i.variable);
    expect(vars).toContain('APP_URL');
    expect(vars).toContain('DATABASE_URL');
    expect(vars).toContain('REDIS_CACHE_URL');
    expect(vars).toContain('REDIS_QUEUE_URL');
    expect(vars).toContain('ENCRYPTION_MASTER_KEY');
  });

  it('requires TLS sslmode parameter on DATABASE_URL in production', () => {
    const result = validateEnv({
      NODE_ENV: 'production',
      APP_URL: 'https://app.example.com',
      DATABASE_URL: 'postgresql://user:pass@db.example.com:6432/app',
      REDIS_CACHE_URL: 'rediss://cache.example.com:6379',
      REDIS_QUEUE_URL: 'rediss://queue.example.com:6380',
      ENCRYPTION_MASTER_KEY: 'configured-in-kms',
    });
    expect(result.success).toBe(false);
    expect(result.issues.some((i) => i.variable === 'DATABASE_URL')).toBe(true);
  });

  it('accepts valid production configuration with TLS database URL', () => {
    const result = validateEnv({
      NODE_ENV: 'production',
      APP_URL: 'https://app.example.com',
      DATABASE_URL: 'postgresql://app_runtime:placeholder@db.example.com:6432/app?sslmode=require',
      REDIS_CACHE_URL: 'rediss://cache.example.com:6379',
      REDIS_QUEUE_URL: 'rediss://queue.example.com:6380',
      ENCRYPTION_MASTER_KEY: 'kms-key-alias-ref',
    });
    expect(result.success).toBe(true);
  });

  it('rejects mismatched credential pairs (S3, OAuth, JWT)', () => {
    const result = validateEnv({
      NODE_ENV: 'development',
      S3_ACCESS_KEY_ID: 'only-one-key',
      GOOGLE_OAUTH_CLIENT_ID: 'only-client-id',
      JWT_PRIVATE_KEY: 'only-private',
    });
    expect(result.success).toBe(false);
    const vars = result.issues.map((i) => i.variable);
    expect(vars).toContain('S3_SECRET_ACCESS_KEY');
    expect(vars).toContain('GOOGLE_OAUTH_CLIENT_SECRET');
    expect(vars).toContain('JWT_PUBLIC_KEY');
  });

  it('never leaks raw secret values in formatted validation errors', () => {
    const fakeSecret = 'super-sensitive-db-password-value';
    const result = validateEnv({
      NODE_ENV: 'development',
      DATABASE_URL: `mysql://${fakeSecret}@localhost/db`,
    });
    expect(result.success).toBe(false);
    const formatted = formatEnvIssues(result.issues);
    expect(formatted).toContain('DATABASE_URL');
    expect(formatted).not.toContain(fakeSecret);
  });

  it('parses comma-separated CORS origins cleanly', () => {
    expect(parseCorsOrigins('http://localhost:3000, https://app.example.com , ')).toEqual([
      'http://localhost:3000',
      'https://app.example.com',
    ]);
    expect(parseCorsOrigins(undefined)).toEqual([]);
  });

  it('rejects weak DATABASE_URL sslmode values (disable/allow/prefer) in staging/production', () => {
    for (const mode of ['disable', 'allow', 'prefer']) {
      const result = validateEnv({
        NODE_ENV: 'staging',
        APP_URL: 'https://staging.example.com',
        DATABASE_URL: `postgresql://app_runtime:placeholder@db.example.com:6432/app?sslmode=${mode}`,
        REDIS_CACHE_URL: 'rediss://cache.example.com:6379',
        REDIS_QUEUE_URL: 'rediss://queue.example.com:6380',
        ENCRYPTION_MASTER_KEY: 'kms-key-alias-ref',
      });
      expect(result.success).toBe(false);
      expect(result.issues.some((i) => i.variable === 'DATABASE_URL')).toBe(true);
    }
  });

  it('enforces https:// URLs and rediss:// TLS Redis URLs in staging/production', () => {
    const result = validateEnv({
      NODE_ENV: 'production',
      APP_URL: 'http://app.example.com',
      API_BASE_URL: 'http://api.example.com',
      DATABASE_URL:
        'postgresql://app_runtime:placeholder@db.example.com:6432/app?sslmode=verify-full',
      REDIS_CACHE_URL: 'redis://cache.example.com:6379',
      REDIS_QUEUE_URL: 'redis://queue.example.com:6380',
      ENCRYPTION_MASTER_KEY: 'kms-key-alias-ref',
    });
    expect(result.success).toBe(false);
    const vars = result.issues.map((i) => i.variable);
    expect(vars).toContain('APP_URL');
    expect(vars).toContain('API_BASE_URL');
    expect(vars).toContain('REDIS_CACHE_URL');
    expect(vars).toContain('REDIS_QUEUE_URL');
  });

  it('rejects identical REDIS_CACHE_URL and REDIS_QUEUE_URL targets (ADR-010 pool isolation)', () => {
    const result = validateEnv({
      NODE_ENV: 'development',
      REDIS_CACHE_URL: 'redis://localhost:6379',
      REDIS_QUEUE_URL: 'redis://localhost:6379/0',
    });
    expect(result.success).toBe(false);
    expect(result.issues.some((i) => i.variable === 'REDIS_QUEUE_URL')).toBe(true);
  });

  it('blocks sensitive server variables exposed via VITE_ or NEXT_PUBLIC_ prefixes', () => {
    const fakeKey = 'super-secret-browser-leak';
    const result = validateEnv({
      NODE_ENV: 'development',
      VITE_GEMINI_API_KEY: fakeKey,
      VITE_DATABASE_URL: 'postgresql://u:p@localhost/db',
      NEXT_PUBLIC_STRIPE_SECRET_KEY: fakeKey,
    });
    expect(result.success).toBe(false);
    const vars = result.issues.map((i) => i.variable);
    expect(vars).toContain('VITE_GEMINI_API_KEY');
    expect(vars).toContain('VITE_DATABASE_URL');
    expect(vars).toContain('NEXT_PUBLIC_STRIPE_SECRET_KEY');
    expect(formatEnvIssues(result.issues)).not.toContain(fakeKey);
  });

  it('rejects unpaired Twilio and SMTP credential pairs', () => {
    const result = validateEnv({
      NODE_ENV: 'test',
      TWILIO_ACCOUNT_SID: 'AC000000000000000000000000000000',
      SMTP_USER: 'smtp-user-only',
    });
    expect(result.success).toBe(false);
    const vars = result.issues.map((i) => i.variable);
    expect(vars).toContain('TWILIO_AUTH_TOKEN');
    expect(vars).toContain('SMTP_PASSWORD');
  });
});
