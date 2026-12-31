import type { Logger } from 'pino';
import { redactValue } from '../logging/redaction.ts';
import type { AuthAuditEventType, AuthAuditOutcome } from './constants.ts';
import { hashIdentifier } from './password.ts';
import type { AuthRepository } from './repository.ts';

export interface AuthSecurityEventInput {
  readonly eventType: AuthAuditEventType;
  readonly outcome: AuthAuditOutcome;
  readonly userId?: string | null;
  readonly tenantId?: string | null;
  readonly failureReason?: string | null;
  readonly ip?: string;
  readonly userAgent?: string;
  readonly correlationId?: string;
  readonly metadata?: Record<string, unknown>;
}

export interface AuthAuditLogger {
  log(event: AuthSecurityEventInput): Promise<void>;
}

/**
 * Dual-sink security event logger for authentication operations:
 * 1. Always writes structured, redacted JSON logs via Pino.
 * 2. Persists append-only rows to PostgreSQL `auth_audit_logs` when configured.
 *
 * Audit persistence failures are logged at warn level and never block or leak
 * details into the caller's HTTP authentication response.
 */
export function createAuthAuditLogger(
  logger: Logger,
  repository?: AuthRepository
): AuthAuditLogger {
  return {
    async log(event: AuthSecurityEventInput): Promise<void> {
      const sanitizedMeta = (redactValue(event.metadata ?? {}) as Record<string, unknown>) ?? {};
      const ipHash = hashIdentifier(event.ip);
      const userAgent = event.userAgent ? event.userAgent.slice(0, 512) : null;

      const logPayload = {
        event: 'auth.security_event',
        authEventType: event.eventType,
        outcome: event.outcome,
        userId: event.userId ?? null,
        tenantId: event.tenantId ?? null,
        failureReason: event.failureReason ?? null,
        ipHash,
        correlationId: event.correlationId ?? null,
        metadata: sanitizedMeta,
      };

      if (event.outcome === 'BLOCKED') {
        logger.warn(logPayload, `Auth security event: ${event.eventType}`);
      } else if (event.outcome === 'FAILURE') {
        logger.info(logPayload, `Auth failure event: ${event.eventType}`);
      } else {
        logger.info(logPayload, `Auth event: ${event.eventType}`);
      }

      if (repository?.configured) {
        try {
          await repository.insertAuthAuditLog({
            tenantId: event.tenantId ?? null,
            userId: event.userId ?? null,
            eventType: event.eventType,
            outcome: event.outcome,
            failureReason: event.failureReason ?? null,
            ipHash,
            userAgent,
            correlationId: event.correlationId ?? null,
            metadataRedactedJson: sanitizedMeta,
          });
        } catch (err) {
          logger.warn(
            {
              event: 'auth.audit_log.persist_failed',
              authEventType: event.eventType,
              correlationId: event.correlationId ?? null,
              err,
            },
            'Failed to persist auth security event to auth_audit_logs'
          );
        }
      }
    },
  };
}
