import { AsyncLocalStorage } from 'node:async_hooks';
import pino, { type DestinationStream, type Logger, type LoggerOptions } from 'pino';
import type { AppConfig } from '../config/config.ts';
import { PINO_REDACT_PATHS, redactValue, scrubStringSecrets } from './redaction.ts';

export interface RequestContext {
  correlationId: string;
  method?: string;
  path?: string;
  startTimeMs: number;
  tenantId?: string;
  organizationId?: string;
  workspaceId?: string;
  userId?: string;
  trustedTenant?: unknown;
}

const requestContextStorage = new AsyncLocalStorage<RequestContext>();

export function runWithRequestContext<T>(context: RequestContext, fn: () => T): T {
  return requestContextStorage.run(context, fn);
}

export function getRequestContext(): RequestContext | undefined {
  return requestContextStorage.getStore();
}

export function setRequestTenantContext(patch: {
  tenantId: string;
  organizationId?: string;
  workspaceId?: string;
  userId?: string;
  trustedTenant?: unknown;
}): void {
  const store = requestContextStorage.getStore();
  if (store) {
    store.tenantId = patch.tenantId;
    if (patch.organizationId !== undefined) store.organizationId = patch.organizationId;
    if (patch.workspaceId !== undefined) store.workspaceId = patch.workspaceId;
    if (patch.userId !== undefined) store.userId = patch.userId;
    if (patch.trustedTenant !== undefined) store.trustedTenant = patch.trustedTenant;
  }
}

export function getCorrelationId(): string | undefined {
  return requestContextStorage.getStore()?.correlationId;
}

export interface CreateLoggerOptions {
  level?: LoggerOptions['level'];
  service?: string;
  role?: string;
  environment?: string;
  pretty?: boolean;
  destination?: DestinationStream;
}

export function createLogger(options: CreateLoggerOptions = {}): Logger {
  const pinoOptions: LoggerOptions = {
    level: options.level ?? 'info',
    base: {
      service: options.service ?? 'enterprise-ai-event-saas',
      role: options.role ?? 'api',
      env: options.environment ?? process.env['NODE_ENV'] ?? 'development',
    },
    timestamp: pino.stdTimeFunctions.isoTime,
    formatters: {
      level(label) {
        return { level: label };
      },
      log(object) {
        const redacted = redactValue(object) as Record<string, unknown>;
        const store = getRequestContext();
        if (store?.correlationId && redacted['correlationId'] === undefined) {
          redacted['correlationId'] = store.correlationId;
        }
        if (store?.tenantId && redacted['tenantId'] === undefined) {
          redacted['tenantId'] = store.tenantId;
        }
        return redacted;
      },
    },
    redact: {
      paths: PINO_REDACT_PATHS,
      censor: '[REDACTED]',
    },
    hooks: {
      logMethod(inputArgs, method) {
        const sanitizedArgs = inputArgs.map((arg) =>
          typeof arg === 'string' ? scrubStringSecrets(arg) : arg
        );
        return method.apply(this, sanitizedArgs as Parameters<typeof method>);
      },
    },
    serializers: {
      err: (err: unknown) => redactValue(err),
    },
  };

  if (options.destination) {
    return pino(pinoOptions, options.destination);
  }

  return pino(pinoOptions);
}

export function createLoggerFromConfig(config: AppConfig, destination?: DestinationStream): Logger {
  return createLogger({
    level: config.logging.level,
    service: config.logging.serviceName,
    role: config.app.role,
    environment: config.app.env,
    pretty: config.logging.pretty,
    destination,
  });
}

let rootLogger: Logger | null = null;

export function getLogger(): Logger {
  if (!rootLogger) {
    rootLogger = createLogger({
      level: process.env['NODE_ENV'] === 'test' ? 'error' : (process.env['LOG_LEVEL'] ?? 'info'),
      service: process.env['OTEL_SERVICE_NAME'] ?? 'event-saas-api',
      role: process.env['APP_ROLE'] ?? 'api',
      environment: process.env['NODE_ENV'] ?? 'development',
    });
  }
  return rootLogger;
}

export function setRootLogger(logger: Logger): void {
  rootLogger = logger;
}
