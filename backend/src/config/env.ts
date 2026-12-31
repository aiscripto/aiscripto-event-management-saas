import { z } from 'zod';

/**
 * Placeholder strings shipped in `.env.example` / AI Studio templates.
 * Treated as unconfigured rather than valid credentials.
 */
const TEMPLATE_PLACEHOLDERS = new Set(['MY_GEMINI_API_KEY', 'MY_APP_URL']);

const emptyToUndefined = (value: unknown): unknown => {
  if (typeof value !== 'string') {
    return value;
  }
  const trimmed = value.trim();
  if (trimmed === '' || TEMPLATE_PLACEHOLDERS.has(trimmed)) {
    return undefined;
  }
  return trimmed;
};

const optionalString = () => z.preprocess(emptyToUndefined, z.string().min(1).optional());

const optionalUrl = (allowedProtocols: readonly string[], label: string) =>
  z.preprocess(
    emptyToUndefined,
    z
      .string()
      .refine(
        (val) => {
          try {
            const parsed = new URL(val);
            return allowedProtocols.includes(parsed.protocol);
          } catch {
            return false;
          }
        },
        { message: `${label} must use one of: ${allowedProtocols.join(', ')}` }
      )
      .optional()
  );

const booleanString = (defaultValue: boolean) =>
  z.preprocess((value) => {
    if (typeof value === 'boolean') return value;
    if (typeof value !== 'string' || value.trim() === '') return defaultValue;
    const normalized = value.trim().toLowerCase();
    if (normalized === 'true' || normalized === '1' || normalized === 'yes') return true;
    if (normalized === 'false' || normalized === '0' || normalized === 'no') return false;
    return value;
  }, z.boolean());

const intString = (defaultValue: number, min: number, max: number) =>
  z.preprocess((value) => {
    if (
      value === undefined ||
      value === null ||
      (typeof value === 'string' && value.trim() === '')
    ) {
      return defaultValue;
    }
    const parsed = Number(value);
    return Number.isNaN(parsed) ? value : parsed;
  }, z.number().int().min(min).max(max));

export const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'staging', 'production']).default('development'),
    APP_NAME: z.string().min(1).default('enterprise-ai-event-saas'),
    APP_ROLE: z
      .enum([
        'api',
        'worker-critical',
        'worker-workflows',
        'worker-rendering',
        'worker-campaigns',
        'worker-batch',
      ])
      .default('api'),
    HOST: z.string().min(1).default('0.0.0.0'),
    PORT: intString(4000, 1, 65535),
    LOG_LEVEL: z.enum(['trace', 'debug', 'info', 'warn', 'error', 'fatal']).default('info'),
    LOG_PRETTY: booleanString(false),

    APP_URL: optionalUrl(['http:', 'https:'], 'APP_URL'),
    API_BASE_URL: optionalUrl(['http:', 'https:'], 'API_BASE_URL'),
    PUBLIC_SITE_BASE_URL: optionalUrl(['http:', 'https:'], 'PUBLIC_SITE_BASE_URL'),
    PORTAL_BASE_URL: optionalUrl(['http:', 'https:'], 'PORTAL_BASE_URL'),
    PWA_BASE_URL: optionalUrl(['http:', 'https:'], 'PWA_BASE_URL'),
    FILES_DOWNLOAD_BASE_URL: optionalUrl(['http:', 'https:'], 'FILES_DOWNLOAD_BASE_URL'),
    CORS_ALLOWED_ORIGINS: optionalString(),

    DATABASE_URL: optionalUrl(['postgres:', 'postgresql:'], 'DATABASE_URL'),
    DIRECT_DATABASE_URL: optionalUrl(['postgres:', 'postgresql:'], 'DIRECT_DATABASE_URL'),
    READ_REPLICA_URL: optionalUrl(['postgres:', 'postgresql:'], 'READ_REPLICA_URL'),
    DATABASE_POOL_MAX: intString(10, 1, 200),
    DATABASE_STATEMENT_TIMEOUT_MS: intString(5000, 100, 60000),

    REDIS_CACHE_URL: optionalUrl(['redis:', 'rediss:'], 'REDIS_CACHE_URL'),
    REDIS_QUEUE_URL: optionalUrl(['redis:', 'rediss:'], 'REDIS_QUEUE_URL'),

    S3_ENDPOINT: optionalUrl(['http:', 'https:'], 'S3_ENDPOINT'),
    S3_REGION: z.string().min(1).default('us-east-1'),
    S3_FORCE_PATH_STYLE: booleanString(true),
    S3_ACCESS_KEY_ID: optionalString(),
    S3_SECRET_ACCESS_KEY: optionalString(),
    S3_BUCKET_QUARANTINE: z.string().min(1).default('uploads-quarantine'),
    S3_BUCKET_PRIVATE: z.string().min(1).default('tenant-assets-private'),
    S3_BUCKET_PUBLIC: z.string().min(1).default('public-media-cdn'),

    CLAMAV_HOST: optionalString(),
    CLAMAV_PORT: intString(3310, 1, 65535),

    AUTH_ACCESS_TOKEN_TTL_SECONDS: intString(900, 60, 3600),
    AUTH_REFRESH_TOKEN_TTL_DAYS: intString(30, 1, 90),
    AUTH_SESSION_IDLE_TIMEOUT_DAYS: intString(7, 1, 30),
    AUTH_EMAIL_VERIFICATION_TTL_HOURS: intString(24, 1, 168),
    AUTH_PASSWORD_RESET_TTL_MINUTES: intString(60, 10, 1440),
    AUTH_PASSWORD_RESET_COOLDOWN_SECONDS: intString(60, 5, 3600),
    AUTH_PASSWORD_RESET_MAX_PER_HOUR: intString(5, 1, 50),
    AUTH_REQUIRE_VERIFIED_EMAIL_ON_LOGIN: booleanString(true),
    AUTH_VERIFICATION_RESEND_COOLDOWN_SECONDS: intString(60, 5, 3600),
    AUTH_VERIFICATION_MAX_RESENDS_PER_HOUR: intString(5, 1, 50),
    AUTH_COOKIE_DOMAIN: optionalString(),
    AUTH_COOKIE_SAME_SITE: z.enum(['none', 'lax', 'strict']).default('none'),
    AUTH_ISSUER: z.string().min(1).default('enterprise-ai-event-saas'),
    AUTH_AUDIENCE: z.string().min(1).default('event-saas-api'),
    AUTH_PEPPER_VERSION: intString(1, 1, 32),
    PASSWORD_PEPPER: optionalString(),
    JWT_PRIVATE_KEY: optionalString(),
    JWT_PUBLIC_KEY: optionalString(),
    JWT_PREVIOUS_PUBLIC_KEY: optionalString(),
    ENCRYPTION_MASTER_KEY: optionalString(),
    GOOGLE_OAUTH_CLIENT_ID: optionalString(),
    GOOGLE_OAUTH_CLIENT_SECRET: optionalString(),

    GEMINI_API_KEY: optionalString(),
    OPENAI_API_KEY: optionalString(),
    ANTHROPIC_API_KEY: optionalString(),
    AI_DEFAULT_PROVIDER: z.enum(['gemini', 'openai', 'anthropic']).default('gemini'),

    STRIPE_SECRET_KEY: optionalString(),
    STRIPE_WEBHOOK_SECRET: optionalString(),
    TAX_PROVIDER: z.enum(['none', 'stripe_tax', 'avalara']).default('none'),

    EMAIL_PROVIDER: z.enum(['smtp', 'ses', 'resend', 'postmark']).default('smtp'),
    EMAIL_FROM_ADDRESS: z.string().min(3).default('no-reply@localhost.invalid'),
    EMAIL_FROM_NAME: z.string().min(1).default('EventFlow OS'),
    EMAIL_REPLY_TO: optionalString(),
    EMAIL_API_KEY: optionalString(),
    SMTP_HOST: optionalString(),
    SMTP_PORT: intString(1025, 1, 65535),
    SMTP_USER: optionalString(),
    SMTP_PASSWORD: optionalString(),
    SMTP_SECURE: booleanString(false),
    TWILIO_ACCOUNT_SID: optionalString(),
    TWILIO_AUTH_TOKEN: optionalString(),
    TWILIO_FROM_NUMBER: optionalString(),

    TURNSTILE_SITE_KEY: optionalString(),
    TURNSTILE_SECRET_KEY: optionalString(),
    CLOUDFLARE_API_TOKEN: optionalString(),
    CLOUDFLARE_ZONE_ID: optionalString(),

    OTEL_EXPORTER_OTLP_ENDPOINT: optionalUrl(['http:', 'https:'], 'OTEL_EXPORTER_OTLP_ENDPOINT'),
    OTEL_SERVICE_NAME: z.string().min(1).default('event-saas-api'),
    SENTRY_DSN: optionalUrl(['http:', 'https:'], 'SENTRY_DSN'),

    STORAGE_PROVIDER: z.enum(['s3', 'local']).default('local'),
    STORAGE_LOCAL_ROOT: z.string().min(1).default('.local-storage'),
    STORAGE_MAX_UPLOAD_BYTES: intString(25 * 1024 * 1024, 1024, 250 * 1024 * 1024),

    QUEUE_PREFIX: z.string().min(1).default('event-saas'),
    QUEUE_DEFAULT_ATTEMPTS: intString(3, 1, 10),
    QUEUE_BACKOFF_DELAY_MS: intString(1000, 100, 60000),
    WORKER_CONCURRENCY: intString(5, 1, 100),

    HEALTH_CHECK_TIMEOUT_MS: intString(1500, 100, 10000),
    ENABLE_SWAGGER_DOCS: booleanString(true),
  })
  .superRefine((env, ctx) => {
    const isStrictEnv = env.NODE_ENV === 'production' || env.NODE_ENV === 'staging';

    if (isStrictEnv) {
      const requiredInStrict: Array<{ key: keyof typeof env; reason: string }> = [
        {
          key: 'APP_URL',
          reason: 'Required in staging/production for canonical links and callbacks',
        },
        {
          key: 'DATABASE_URL',
          reason: 'Required in staging/production (PostgreSQL via PgBouncer)',
        },
        { key: 'REDIS_CACHE_URL', reason: 'Required in staging/production for cache/rate limits' },
        { key: 'REDIS_QUEUE_URL', reason: 'Required in staging/production for BullMQ queues' },
        {
          key: 'ENCRYPTION_MASTER_KEY',
          reason: 'Required in staging/production for KMS envelope encryption',
        },
      ];

      for (const item of requiredInStrict) {
        if (!env[item.key]) {
          ctx.addIssue({
            code: 'custom',
            path: [item.key],
            message: item.reason,
          });
        }
      }

      if (env.APP_URL && !env.APP_URL.startsWith('https://')) {
        ctx.addIssue({
          code: 'custom',
          path: ['APP_URL'],
          message: 'Must use https:// in staging/production',
        });
      }

      if (env.API_BASE_URL && !env.API_BASE_URL.startsWith('https://')) {
        ctx.addIssue({
          code: 'custom',
          path: ['API_BASE_URL'],
          message: 'Must use https:// in staging/production',
        });
      }

      if (
        env.DATABASE_URL &&
        !/[?&]sslmode=(require|verify-ca|verify-full)(?:&|$)/i.test(env.DATABASE_URL)
      ) {
        ctx.addIssue({
          code: 'custom',
          path: ['DATABASE_URL'],
          message:
            'Must enforce TLS (sslmode=require, verify-ca, or verify-full) in staging/production',
        });
      }

      if (env.REDIS_CACHE_URL && !env.REDIS_CACHE_URL.startsWith('rediss://')) {
        ctx.addIssue({
          code: 'custom',
          path: ['REDIS_CACHE_URL'],
          message: 'Must use rediss:// (TLS) in staging/production',
        });
      }

      if (env.REDIS_QUEUE_URL && !env.REDIS_QUEUE_URL.startsWith('rediss://')) {
        ctx.addIssue({
          code: 'custom',
          path: ['REDIS_QUEUE_URL'],
          message: 'Must use rediss:// (TLS) in staging/production',
        });
      }
    }

    if (env.REDIS_CACHE_URL && env.REDIS_QUEUE_URL) {
      const normalizeRedisTarget = (raw: string): string | null => {
        try {
          const parsed = new URL(raw);
          const port = parsed.port || '6379';
          const db = parsed.pathname && parsed.pathname !== '/' ? parsed.pathname : '/0';
          return `${parsed.hostname.toLowerCase()}:${port}${db}`;
        } catch {
          return null;
        }
      };

      const cacheTarget = normalizeRedisTarget(env.REDIS_CACHE_URL);
      const queueTarget = normalizeRedisTarget(env.REDIS_QUEUE_URL);
      if (cacheTarget && queueTarget && cacheTarget === queueTarget) {
        ctx.addIssue({
          code: 'custom',
          path: ['REDIS_QUEUE_URL'],
          message:
            'Must be isolated from REDIS_CACHE_URL (separate Redis pool/port/instance required per ADR-010)',
        });
      }
    }

    if (Boolean(env.S3_ACCESS_KEY_ID) !== Boolean(env.S3_SECRET_ACCESS_KEY)) {
      ctx.addIssue({
        code: 'custom',
        path: ['S3_SECRET_ACCESS_KEY'],
        message: 'Both S3_ACCESS_KEY_ID and S3_SECRET_ACCESS_KEY must be set together',
      });
    }

    if (Boolean(env.GOOGLE_OAUTH_CLIENT_ID) !== Boolean(env.GOOGLE_OAUTH_CLIENT_SECRET)) {
      ctx.addIssue({
        code: 'custom',
        path: ['GOOGLE_OAUTH_CLIENT_SECRET'],
        message: 'Both GOOGLE_OAUTH_CLIENT_ID and GOOGLE_OAUTH_CLIENT_SECRET must be set together',
      });
    }

    if (Boolean(env.JWT_PRIVATE_KEY) !== Boolean(env.JWT_PUBLIC_KEY)) {
      ctx.addIssue({
        code: 'custom',
        path: ['JWT_PUBLIC_KEY'],
        message: 'Both JWT_PRIVATE_KEY and JWT_PUBLIC_KEY must be set together',
      });
    }

    if (Boolean(env.TWILIO_ACCOUNT_SID) !== Boolean(env.TWILIO_AUTH_TOKEN)) {
      ctx.addIssue({
        code: 'custom',
        path: ['TWILIO_AUTH_TOKEN'],
        message: 'Both TWILIO_ACCOUNT_SID and TWILIO_AUTH_TOKEN must be set together',
      });
    }

    if (Boolean(env.SMTP_USER) !== Boolean(env.SMTP_PASSWORD)) {
      ctx.addIssue({
        code: 'custom',
        path: ['SMTP_PASSWORD'],
        message: 'Both SMTP_USER and SMTP_PASSWORD must be set together',
      });
    }
  });

export type AppEnv = z.infer<typeof envSchema>;

export interface EnvValidationIssue {
  variable: string;
  message: string;
}

export interface EnvValidationResult {
  success: boolean;
  data?: AppEnv;
  issues: EnvValidationIssue[];
}

const PUBLIC_ENV_PREFIXES = ['VITE_', 'NEXT_PUBLIC_'] as const;
const SENSITIVE_PUBLIC_KEY_PATTERN =
  /(SECRET|PASSWORD|PRIVATE_KEY|API_KEY|ACCESS_KEY|MASTER_KEY|AUTH_TOKEN|DATABASE_URL|DIRECT_DATABASE_URL|READ_REPLICA_URL|REDIS_CACHE_URL|REDIS_QUEUE_URL|SENTRY_DSN|SMTP_PASSWORD|WEBHOOK_SECRET)/i;

/**
 * Detects sensitive variable names accidentally exposed via client-bundled prefixes
 * (VITE_* or NEXT_PUBLIC_*). Returns variable names only — never values.
 */
export function findPublicSecretEnvLeaks(
  rawEnv: Record<string, string | undefined> = process.env
): string[] {
  const leaks: string[] = [];
  for (const [key, value] of Object.entries(rawEnv)) {
    if (value === undefined || value.trim() === '') continue;
    const isPublic = PUBLIC_ENV_PREFIXES.some((prefix) => key.startsWith(prefix));
    if (isPublic && SENSITIVE_PUBLIC_KEY_PATTERN.test(key)) {
      leaks.push(key);
    }
  }
  return leaks.sort();
}

/**
 * Validates raw environment variables without ever leaking secret values.
 */
export function validateEnv(
  rawEnv: Record<string, string | undefined> = process.env
): EnvValidationResult {
  const leakedPublicKeys = findPublicSecretEnvLeaks(rawEnv);
  const parsed = envSchema.safeParse(rawEnv);
  const issues: EnvValidationIssue[] = leakedPublicKeys.map((key) => ({
    variable: key,
    message:
      'Sensitive server variable must NOT use a frontend-exposed prefix (VITE_ or NEXT_PUBLIC_)',
  }));

  if (!parsed.success) {
    for (const issue of parsed.error.issues) {
      issues.push({
        variable: issue.path.length > 0 ? String(issue.path[0]) : 'ENV',
        message: issue.message,
      });
    }
  }

  if (issues.length > 0 || !parsed.success) {
    return { success: false, issues };
  }

  return { success: true, data: parsed.data, issues: [] };
}

/**
 * Formats validation errors safely (variable names and reasons only — zero values).
 */
export function formatEnvIssues(issues: EnvValidationIssue[]): string {
  return issues.map((issue) => `  - ${issue.variable}: ${issue.message}`).join('\n');
}

/**
 * Parses and validates environment variables or throws an Error with a safe summary.
 */
export function loadEnvOrThrow(rawEnv: Record<string, string | undefined> = process.env): AppEnv {
  const result = validateEnv(rawEnv);
  if (!result.success || !result.data) {
    throw new Error(
      `Invalid environment configuration:\n${formatEnvIssues(result.issues)}\n` +
        `Check .env.example and docs/development/21_ENVIRONMENT_VALIDATION.md.`
    );
  }
  return result.data;
}

/**
 * Parses comma-separated CORS origins safely.
 */
export function parseCorsOrigins(raw?: string): string[] {
  if (!raw) return [];
  return raw
    .split(',')
    .map((origin) => origin.trim())
    .filter((origin) => origin.length > 0);
}
