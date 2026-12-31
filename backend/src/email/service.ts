import crypto from 'node:crypto';
import type { Logger } from 'pino';
import {
  EmailProviderError,
  type EmailDeliveryResult,
  type EmailMessage,
  type EmailProviderPort,
} from './types.ts';

export interface EmailServiceOptions {
  readonly provider: EmailProviderPort;
  readonly logger: Logger;
  readonly maxAttempts?: number;
  readonly baseRetryDelayMs?: number;
  readonly defaultFromAddress?: string;
  readonly defaultFromName?: string;
  readonly defaultReplyTo?: string;
}

export interface EmailService {
  readonly providerName: EmailProviderPort['name'];
  readonly configured: boolean;
  sendWithRetry(message: EmailMessage): Promise<EmailDeliveryResult>;
}

function hashRecipient(email: string): string {
  return crypto.createHash('sha256').update(email.trim().toLowerCase(), 'utf8').digest('hex').slice(0, 16);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Transactional email delivery service wrapping the configured EmailProviderPort
 * with bounded exponential backoff retries and PII-safe delivery status logging.
 */
export function createEmailService(options: EmailServiceOptions): EmailService {
  const { provider, logger } = options;
  const maxAttempts = Math.max(1, options.maxAttempts ?? 3);
  const baseRetryDelayMs = Math.max(0, options.baseRetryDelayMs ?? 250);

  return {
    providerName: provider.name,
    configured: provider.configured,

    async sendWithRetry(message: EmailMessage): Promise<EmailDeliveryResult> {
      const startedAt = Date.now();
      const recipientHash = hashRecipient(message.to);
      const recipientDomain = message.to.split('@')[1] ?? 'unknown';

      const enrichedMessage: EmailMessage = {
        ...message,
        fromAddress: message.fromAddress ?? options.defaultFromAddress,
        fromName: message.fromName ?? options.defaultFromName,
        replyTo: message.replyTo ?? options.defaultReplyTo,
      };

      let lastErrorCode = 'EMAIL_DELIVERY_FAILED';
      let lastErrorMessage = 'Email delivery failed.';

      for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
        try {
          const result = await provider.send(enrichedMessage);
          const latencyMs = Date.now() - startedAt;

          logger.info(
            {
              event: 'email.delivery.succeeded',
              provider: result.provider,
              templateName: message.templateName,
              messageId: result.messageId,
              recipientHash,
              recipientDomain,
              attempts: attempt,
              latencyMs,
              correlationId: message.correlationId,
            },
            'Transactional email delivered'
          );

          return {
            delivered: true,
            provider: result.provider,
            messageId: result.messageId,
            attempts: attempt,
            latencyMs,
          };
        } catch (err) {
          const isProviderErr = err instanceof EmailProviderError;
          const retryable = isProviderErr ? err.retryable : false;
          lastErrorCode = isProviderErr ? err.code : 'EMAIL_UNKNOWN_ERROR';
          lastErrorMessage = err instanceof Error ? err.message : 'Unknown email transport error';

          logger.warn(
            {
              event: 'email.delivery.attempt_failed',
              provider: provider.name,
              templateName: message.templateName,
              recipientHash,
              recipientDomain,
              attempt,
              maxAttempts,
              retryable,
              errorCode: lastErrorCode,
              correlationId: message.correlationId,
            },
            'Transactional email delivery attempt failed'
          );

          if (!retryable || attempt >= maxAttempts) {
            break;
          }

          const delayMs = baseRetryDelayMs * 2 ** (attempt - 1);
          if (delayMs > 0) {
            await sleep(delayMs);
          }
        }
      }

      const latencyMs = Date.now() - startedAt;
      logger.error(
        {
          event: 'email.delivery.failed',
          provider: provider.name,
          templateName: message.templateName,
          recipientHash,
          recipientDomain,
          attempts: maxAttempts,
          latencyMs,
          errorCode: lastErrorCode,
          correlationId: message.correlationId,
        },
        'Transactional email delivery exhausted retries'
      );

      return {
        delivered: false,
        provider: provider.name,
        messageId: null,
        attempts: maxAttempts,
        latencyMs,
        errorCode: lastErrorCode,
        errorMessage: lastErrorMessage,
      };
    },
  };
}
