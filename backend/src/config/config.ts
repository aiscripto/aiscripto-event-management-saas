import { type AppEnv, loadEnvOrThrow, parseCorsOrigins } from './env.ts';

export type NodeEnv = AppEnv['NODE_ENV'];
export type AppRole = AppEnv['APP_ROLE'];

export interface AppConfig {
  readonly app: {
    readonly name: string;
    readonly role: AppRole;
    readonly env: NodeEnv;
    readonly isDevelopment: boolean;
    readonly isTest: boolean;
    readonly isStaging: boolean;
    readonly isProduction: boolean;
    readonly isStrict: boolean;
    readonly host: string;
    readonly port: number;
    readonly appUrl: string | undefined;
    readonly apiBaseUrl: string | undefined;
    readonly publicSiteBaseUrl: string | undefined;
    readonly portalBaseUrl: string | undefined;
    readonly pwaBaseUrl: string | undefined;
    readonly filesDownloadBaseUrl: string | undefined;
    readonly corsAllowedOrigins: readonly string[];
    readonly enableSwaggerDocs: boolean;
  };
  readonly logging: {
    readonly level: AppEnv['LOG_LEVEL'];
    readonly pretty: boolean;
    readonly serviceName: string;
  };
  readonly database: {
    readonly url: string | undefined;
    readonly directUrl: string | undefined;
    readonly readReplicaUrl: string | undefined;
    readonly poolMax: number;
    readonly statementTimeoutMs: number;
    readonly sslRequired: boolean;
    readonly configured: boolean;
  };
  readonly redis: {
    readonly cacheUrl: string | undefined;
    readonly queueUrl: string | undefined;
    readonly cacheConfigured: boolean;
    readonly queueConfigured: boolean;
  };
  readonly queue: {
    readonly prefix: string;
    readonly defaultAttempts: number;
    readonly backoffDelayMs: number;
    readonly workerConcurrency: number;
  };
  readonly storage: {
    readonly provider: AppEnv['STORAGE_PROVIDER'];
    readonly localRoot: string;
    readonly maxUploadBytes: number;
    readonly endpoint: string | undefined;
    readonly region: string;
    readonly forcePathStyle: boolean;
    readonly accessKeyId: string | undefined;
    readonly secretAccessKey: string | undefined;
    readonly buckets: {
      readonly quarantine: string;
      readonly private: string;
      readonly public: string;
    };
    readonly s3Configured: boolean;
  };
  readonly security: {
    readonly accessTokenTtlSeconds: number;
    readonly refreshTokenTtlDays: number;
    readonly authIssuer: string;
    readonly authAudience: string;
    readonly pepperVersion: number;
    readonly hasPasswordPepper: boolean;
    readonly passwordPepper: string | undefined;
    readonly jwtPrivateKey: string | undefined;
    readonly jwtPublicKey: string | undefined;
    readonly hasEncryptionKey: boolean;
    readonly hasJwtKeyPair: boolean;
    readonly hasGoogleOAuth: boolean;
  };
  readonly observability: {
    readonly otlpEndpoint: string | undefined;
    readonly otelServiceName: string;
    readonly hasSentryDsn: boolean;
  };
  readonly health: {
    readonly timeoutMs: number;
  };
}

function deepFreeze<T>(obj: T): T {
  if (obj === null || typeof obj !== 'object') {
    return obj;
  }
  Object.freeze(obj);
  for (const value of Object.values(obj as Record<string, unknown>)) {
    if (value !== null && typeof value === 'object' && !Object.isFrozen(value)) {
      deepFreeze(value);
    }
  }
  return obj;
}

/**
 * Builds an immutable, domain-grouped runtime configuration from validated env.
 */
export function buildAppConfig(env: AppEnv): AppConfig {
  const isStrict = env.NODE_ENV === 'production' || env.NODE_ENV === 'staging';

  const config: AppConfig = {
    app: {
      name: env.APP_NAME,
      role: env.APP_ROLE,
      env: env.NODE_ENV,
      isDevelopment: env.NODE_ENV === 'development',
      isTest: env.NODE_ENV === 'test',
      isStaging: env.NODE_ENV === 'staging',
      isProduction: env.NODE_ENV === 'production',
      isStrict,
      host: env.HOST,
      port: env.PORT,
      appUrl: env.APP_URL,
      apiBaseUrl: env.API_BASE_URL,
      publicSiteBaseUrl: env.PUBLIC_SITE_BASE_URL,
      portalBaseUrl: env.PORTAL_BASE_URL,
      pwaBaseUrl: env.PWA_BASE_URL,
      filesDownloadBaseUrl: env.FILES_DOWNLOAD_BASE_URL,
      corsAllowedOrigins: parseCorsOrigins(env.CORS_ALLOWED_ORIGINS),
      enableSwaggerDocs: isStrict ? false : env.ENABLE_SWAGGER_DOCS,
    },
    logging: {
      level: env.NODE_ENV === 'test' ? 'error' : env.LOG_LEVEL,
      pretty: isStrict ? false : env.LOG_PRETTY,
      serviceName: env.OTEL_SERVICE_NAME,
    },
    database: {
      url: env.DATABASE_URL,
      directUrl: env.DIRECT_DATABASE_URL,
      readReplicaUrl: env.READ_REPLICA_URL,
      poolMax: env.DATABASE_POOL_MAX,
      statementTimeoutMs: env.DATABASE_STATEMENT_TIMEOUT_MS,
      sslRequired: isStrict,
      configured: Boolean(env.DATABASE_URL),
    },
    redis: {
      cacheUrl: env.REDIS_CACHE_URL,
      queueUrl: env.REDIS_QUEUE_URL,
      cacheConfigured: Boolean(env.REDIS_CACHE_URL),
      queueConfigured: Boolean(env.REDIS_QUEUE_URL),
    },
    queue: {
      prefix: env.QUEUE_PREFIX,
      defaultAttempts: env.QUEUE_DEFAULT_ATTEMPTS,
      backoffDelayMs: env.QUEUE_BACKOFF_DELAY_MS,
      workerConcurrency: env.WORKER_CONCURRENCY,
    },
    storage: {
      provider: env.STORAGE_PROVIDER,
      localRoot: env.STORAGE_LOCAL_ROOT,
      maxUploadBytes: env.STORAGE_MAX_UPLOAD_BYTES,
      endpoint: env.S3_ENDPOINT,
      region: env.S3_REGION,
      forcePathStyle: env.S3_FORCE_PATH_STYLE,
      accessKeyId: env.S3_ACCESS_KEY_ID,
      secretAccessKey: env.S3_SECRET_ACCESS_KEY,
      buckets: {
        quarantine: env.S3_BUCKET_QUARANTINE,
        private: env.S3_BUCKET_PRIVATE,
        public: env.S3_BUCKET_PUBLIC,
      },
      s3Configured: Boolean(env.S3_ENDPOINT && env.S3_ACCESS_KEY_ID && env.S3_SECRET_ACCESS_KEY),
    },
    security: {
      accessTokenTtlSeconds: env.AUTH_ACCESS_TOKEN_TTL_SECONDS,
      refreshTokenTtlDays: env.AUTH_REFRESH_TOKEN_TTL_DAYS,
      authIssuer: env.AUTH_ISSUER,
      authAudience: env.AUTH_AUDIENCE,
      pepperVersion: env.AUTH_PEPPER_VERSION,
      hasPasswordPepper: Boolean(env.PASSWORD_PEPPER),
      passwordPepper: env.PASSWORD_PEPPER,
      jwtPrivateKey: env.JWT_PRIVATE_KEY,
      jwtPublicKey: env.JWT_PUBLIC_KEY,
      hasEncryptionKey: Boolean(env.ENCRYPTION_MASTER_KEY),
      hasJwtKeyPair: Boolean(env.JWT_PRIVATE_KEY && env.JWT_PUBLIC_KEY),
      hasGoogleOAuth: Boolean(env.GOOGLE_OAUTH_CLIENT_ID && env.GOOGLE_OAUTH_CLIENT_SECRET),
    },
    observability: {
      otlpEndpoint: env.OTEL_EXPORTER_OTLP_ENDPOINT,
      otelServiceName: env.OTEL_SERVICE_NAME,
      hasSentryDsn: Boolean(env.SENTRY_DSN),
    },
    health: {
      timeoutMs: env.HEALTH_CHECK_TIMEOUT_MS,
    },
  };

  return deepFreeze(config);
}

/**
 * Loads, validates, and returns an immutable runtime AppConfig from raw environment variables.
 */
export function loadConfig(rawEnv: Record<string, string | undefined> = process.env): AppConfig {
  const env = loadEnvOrThrow(rawEnv);
  return buildAppConfig(env);
}

/**
 * Produces a secret-free diagnostic summary safe for startup logs.
 */
export function getSafeConfigSummary(config: AppConfig): Record<string, unknown> {
  return {
    app: {
      name: config.app.name,
      role: config.app.role,
      env: config.app.env,
      port: config.app.port,
      swaggerEnabled: config.app.enableSwaggerDocs,
    },
    logging: {
      level: config.logging.level,
      pretty: config.logging.pretty,
      serviceName: config.logging.serviceName,
    },
    dependencies: {
      postgresConfigured: config.database.configured,
      redisCacheConfigured: config.redis.cacheConfigured,
      redisQueueConfigured: config.redis.queueConfigured,
      storageProvider: config.storage.provider,
      s3Configured: config.storage.s3Configured,
      encryptionKeyConfigured: config.security.hasEncryptionKey,
      jwtKeyPairConfigured: config.security.hasJwtKeyPair,
      otelConfigured: Boolean(config.observability.otlpEndpoint),
      sentryConfigured: config.observability.hasSentryDsn,
    },
  };
}
