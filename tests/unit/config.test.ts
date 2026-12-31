import { describe, expect, it } from 'vitest';
import { getSafeConfigSummary, loadConfig } from '../../server/config/config.ts';

describe('Centralized configuration (server/config/config.ts)', () => {
  it('separates development defaults safely and returns a deeply frozen object', () => {
    const config = loadConfig({ NODE_ENV: 'development', ENABLE_SWAGGER_DOCS: 'true' });

    expect(config.app.isDevelopment).toBe(true);
    expect(config.app.isStrict).toBe(false);
    expect(config.app.enableSwaggerDocs).toBe(true);
    expect(config.database.configured).toBe(false);
    expect(config.database.sslRequired).toBe(false);
    expect(config.redis.cacheConfigured).toBe(false);
    expect(config.redis.queueConfigured).toBe(false);
    expect(config.storage.provider).toBe('local');
    expect(Object.isFrozen(config)).toBe(true);
    expect(Object.isFrozen(config.database)).toBe(true);
  });

  it('enforces strict settings in production regardless of pretty/swagger flags', () => {
    const config = loadConfig({
      NODE_ENV: 'production',
      APP_URL: 'https://app.example.com',
      DATABASE_URL: 'postgresql://app_runtime:placeholder@db.internal:6432/app?sslmode=require',
      REDIS_CACHE_URL: 'rediss://cache.internal:6379',
      REDIS_QUEUE_URL: 'rediss://queue.internal:6380',
      ENCRYPTION_MASTER_KEY: 'kms-key-ref',
      LOG_PRETTY: 'true',
      ENABLE_SWAGGER_DOCS: 'true',
    });

    expect(config.app.isProduction).toBe(true);
    expect(config.app.isStrict).toBe(true);
    expect(config.app.enableSwaggerDocs).toBe(false);
    expect(config.logging.pretty).toBe(false);
    expect(config.database.sslRequired).toBe(true);
    expect(config.database.configured).toBe(true);
    expect(config.redis.cacheConfigured).toBe(true);
    expect(config.redis.queueConfigured).toBe(true);
  });

  it('never leaks secrets inside getSafeConfigSummary', () => {
    const secretPassword = 'do-not-print-this-db-password';
    const config = loadConfig({
      NODE_ENV: 'development',
      DATABASE_URL: `postgresql://u:${secretPassword}@localhost:5432/dev`,
      REDIS_CACHE_URL: 'redis://:secret-redis-token@localhost:6379',
      S3_ACCESS_KEY_ID: 'local-access-key-id',
      S3_SECRET_ACCESS_KEY: 'local-secret-access-key',
      ENCRYPTION_MASTER_KEY: 'local-encryption-master-key',
    });

    const summary = JSON.stringify(getSafeConfigSummary(config));
    expect(summary).not.toContain(secretPassword);
    expect(summary).not.toContain('secret-redis-token');
    expect(summary).not.toContain('local-secret-access-key');
    expect(summary).not.toContain('local-encryption-master-key');
    expect(summary).toContain('"postgresConfigured":true');
    expect(summary).toContain('"encryptionKeyConfigured":true');
  });
});
