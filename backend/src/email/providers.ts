import crypto from 'node:crypto';
import net from 'node:net';
import tls from 'node:tls';
import type { Logger } from 'pino';
import type { AppConfig } from '../config/config.ts';
import {
  EmailProviderError,
  type EmailMessage,
  type EmailProviderName,
  type EmailProviderPort,
  type EmailProviderSendResult,
} from './types.ts';

function formatFromHeader(address: string, name?: string): string {
  const cleanAddr = address.replace(/[\r\n<>]+/g, '').trim();
  if (!name) return cleanAddr;
  const cleanName = name.replace(/[\r\n"<>]+/g, '').trim();
  return `"${cleanName}" <${cleanAddr}>`;
}

function buildMimeBody(message: EmailMessage, fromAddress: string, fromName?: string): string {
  const boundary = `----=_Part_${crypto.randomBytes(12).toString('hex')}`;
  const messageId = `<${crypto.randomUUID()}@${fromAddress.split('@')[1] ?? 'localhost.invalid'}>`;
  const cleanTo = message.to.replace(/[\r\n]+/g, '').trim();
  const cleanSubject = message.subject.replace(/[\r\n]+/g, ' ').trim();

  const headers = [
    `From: ${formatFromHeader(fromAddress, fromName)}`,
    `To: ${cleanTo}`,
    `Subject: ${cleanSubject}`,
    `Message-ID: ${messageId}`,
    `Date: ${new Date().toUTCString()}`,
    'MIME-Version: 1.0',
    `Content-Type: multipart/alternative; boundary="${boundary}"`,
  ];

  if (message.replyTo) {
    headers.push(`Reply-To: ${message.replyTo.replace(/[\r\n]+/g, '').trim()}`);
  }

  // Dot-stuff lines beginning with '.' per RFC 5321 §4.5.2
  const dotStuff = (raw: string) => raw.replace(/\r?\n/g, '\r\n').replace(/^\./gm, '..');

  return [
    headers.join('\r\n'),
    '',
    `--${boundary}`,
    'Content-Type: text/plain; charset="utf-8"',
    'Content-Transfer-Encoding: 8bit',
    '',
    dotStuff(message.text),
    '',
    `--${boundary}`,
    'Content-Type: text/html; charset="utf-8"',
    'Content-Transfer-Encoding: 8bit',
    '',
    dotStuff(message.html),
    '',
    `--${boundary}--`,
    '',
  ].join('\r\n');
}

interface SmtpOptions {
  readonly host: string;
  readonly port: number;
  readonly secure: boolean;
  readonly user?: string;
  readonly password?: string;
  readonly defaultFromAddress: string;
  readonly defaultFromName: string;
  readonly timeoutMs?: number;
}

/**
 * Minimal RFC 5321 SMTP client supporting plain SMTP (e.g. Mailpit/MailHog) and SMTPS/TLS
 * with optional AUTH PLAIN. Keeps zero extra npm dependencies and never leaks credentials.
 */
export function createSmtpEmailProvider(options: SmtpOptions): EmailProviderPort {
  const timeoutMs = options.timeoutMs ?? 10_000;

  return {
    name: 'smtp',
    configured: Boolean(options.host),

    async send(message: EmailMessage): Promise<EmailProviderSendResult> {
      const fromAddress = message.fromAddress ?? options.defaultFromAddress;
      const fromName = message.fromName ?? options.defaultFromName;
      const mime = buildMimeBody(message, fromAddress, fromName);
      const messageId = `smtp-${crypto.randomUUID()}`;

      await new Promise<void>((resolve, reject) => {
        const socket: net.Socket = options.secure
          ? tls.connect({ host: options.host, port: options.port, servername: options.host })
          : net.createConnection({ host: options.host, port: options.port });

        let settled = false;
        let buffer = '';
        let step = 0;

        const finish = (err?: Error) => {
          if (settled) return;
          settled = true;
          socket.destroy();
          if (err) reject(err);
          else resolve();
        };

        socket.setTimeout(timeoutMs, () => {
          finish(
            new EmailProviderError('SMTP connection timed out.', {
              retryable: true,
              code: 'SMTP_TIMEOUT',
            })
          );
        });

        socket.on('error', (err) => {
          finish(
            new EmailProviderError('SMTP transport error.', {
              retryable: true,
              code: 'SMTP_TRANSPORT_ERROR',
              cause: err,
            })
          );
        });

        const commands: Array<{ expectPrefix: string; send: string }> = [
          { expectPrefix: '220', send: 'EHLO eventflow.local\r\n' },
        ];

        if (options.user && options.password) {
          const authPayload = Buffer.from(`\0${options.user}\0${options.password}`).toString(
            'base64'
          );
          commands.push({ expectPrefix: '250', send: `AUTH PLAIN ${authPayload}\r\n` });
          commands.push({ expectPrefix: '235', send: `MAIL FROM:<${fromAddress}>\r\n` });
        } else {
          commands.push({ expectPrefix: '250', send: `MAIL FROM:<${fromAddress}>\r\n` });
        }

        const cleanTo = message.to.replace(/[\r\n<>]+/g, '').trim();
        commands.push({ expectPrefix: '250', send: `RCPT TO:<${cleanTo}>\r\n` });
        commands.push({ expectPrefix: '250', send: 'DATA\r\n' });
        commands.push({ expectPrefix: '354', send: `${mime}\r\n.\r\n` });
        commands.push({ expectPrefix: '250', send: 'QUIT\r\n' });

        socket.on('data', (chunk) => {
          buffer += chunk.toString('utf8');
          const lines = buffer.split('\r\n');
          buffer = lines.pop() ?? '';

          for (const line of lines) {
            if (!line) continue;
            // Multi-line SMTP response continuation (e.g., "250-PIPELINING")
            if (/^\d{3}-/.test(line)) continue;

            const current = commands[step];
            if (!current) {
              finish();
              return;
            }

            if (!line.startsWith(current.expectPrefix)) {
              const statusCode = Number(line.slice(0, 3));
              const retryable = Number.isFinite(statusCode) && statusCode >= 400 && statusCode < 500;
              finish(
                new EmailProviderError(`SMTP rejected command at step ${step}: ${line.slice(0, 3)}`, {
                  retryable,
                  code: `SMTP_${line.slice(0, 3) || 'ERR'}`,
                })
              );
              return;
            }

            step += 1;
            socket.write(current.send);

            if (step >= commands.length) {
              finish();
              return;
            }
          }
        });
      });

      return {
        messageId,
        provider: 'smtp',
        accepted: true,
      };
    },
  };
}

/**
 * Resend REST API email provider adapter (https://api.resend.com/emails).
 */
export function createResendEmailProvider(options: {
  readonly apiKey: string;
  readonly defaultFromAddress: string;
  readonly defaultFromName: string;
  readonly timeoutMs?: number;
}): EmailProviderPort {
  const timeoutMs = options.timeoutMs ?? 10_000;

  return {
    name: 'resend',
    configured: Boolean(options.apiKey),

    async send(message: EmailMessage): Promise<EmailProviderSendResult> {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      try {
        const response = await fetch('https://api.resend.com/emails', {
          method: 'POST',
          signal: controller.signal,
          headers: {
            Authorization: `Bearer ${options.apiKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            from: formatFromHeader(
              message.fromAddress ?? options.defaultFromAddress,
              message.fromName ?? options.defaultFromName
            ),
            to: [message.to],
            subject: message.subject,
            html: message.html,
            text: message.text,
            ...(message.replyTo ? { reply_to: message.replyTo } : {}),
          }),
        });

        if (!response.ok) {
          const retryable = response.status === 429 || response.status >= 500;
          throw new EmailProviderError(`Resend API responded with HTTP ${response.status}.`, {
            retryable,
            code: `RESEND_HTTP_${response.status}`,
          });
        }

        const payload = (await response.json().catch(() => ({}))) as { id?: string };
        return {
          messageId: payload.id ?? `resend-${crypto.randomUUID()}`,
          provider: 'resend',
          accepted: true,
        };
      } catch (err) {
        if (err instanceof EmailProviderError) throw err;
        throw new EmailProviderError('Resend network request failed.', {
          retryable: true,
          code: 'RESEND_NETWORK_ERROR',
          cause: err,
        });
      } finally {
        clearTimeout(timer);
      }
    },
  };
}

/**
 * Postmark REST API email provider adapter (https://api.postmarkapp.com/email).
 */
export function createPostmarkEmailProvider(options: {
  readonly apiKey: string;
  readonly defaultFromAddress: string;
  readonly defaultFromName: string;
  readonly timeoutMs?: number;
}): EmailProviderPort {
  const timeoutMs = options.timeoutMs ?? 10_000;

  return {
    name: 'postmark',
    configured: Boolean(options.apiKey),

    async send(message: EmailMessage): Promise<EmailProviderSendResult> {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      try {
        const response = await fetch('https://api.postmarkapp.com/email', {
          method: 'POST',
          signal: controller.signal,
          headers: {
            'X-Postmark-Server-Token': options.apiKey,
            'Content-Type': 'application/json',
            Accept: 'application/json',
          },
          body: JSON.stringify({
            From: formatFromHeader(
              message.fromAddress ?? options.defaultFromAddress,
              message.fromName ?? options.defaultFromName
            ),
            To: message.to,
            Subject: message.subject,
            HtmlBody: message.html,
            TextBody: message.text,
            ...(message.replyTo ? { ReplyTo: message.replyTo } : {}),
            MessageStream: 'outbound',
          }),
        });

        if (!response.ok) {
          const retryable = response.status === 429 || response.status >= 500;
          throw new EmailProviderError(`Postmark API responded with HTTP ${response.status}.`, {
            retryable,
            code: `POSTMARK_HTTP_${response.status}`,
          });
        }

        const payload = (await response.json().catch(() => ({}))) as { MessageID?: string };
        return {
          messageId: payload.MessageID ?? `postmark-${crypto.randomUUID()}`,
          provider: 'postmark',
          accepted: true,
        };
      } catch (err) {
        if (err instanceof EmailProviderError) throw err;
        throw new EmailProviderError('Postmark network request failed.', {
          retryable: true,
          code: 'POSTMARK_NETWORK_ERROR',
          cause: err,
        });
      } finally {
        clearTimeout(timer);
      }
    },
  };
}

/**
 * Unconfigured provider guard used in strict environments (staging/production)
 * so missing email credentials fail honestly instead of silently discarding emails.
 */
export function createUnconfiguredEmailProvider(provider: EmailProviderName): EmailProviderPort {
  return {
    name: provider,
    configured: false,
    async send(): Promise<EmailProviderSendResult> {
      throw new EmailProviderError(
        `Email provider '${provider}' is not configured with required server credentials.`,
        {
          retryable: false,
          code: 'EMAIL_PROVIDER_UNCONFIGURED',
        }
      );
    },
  };
}

/**
 * Development/test structured log transport used ONLY when no external SMTP/API
 * provider is configured in non-strict environments. Never logs raw verification tokens.
 */
export function createLogEmailProvider(logger: Logger): EmailProviderPort {
  return {
    name: 'log',
    configured: true,
    async send(message: EmailMessage): Promise<EmailProviderSendResult> {
      const messageId = `log-${crypto.randomUUID()}`;
      const recipientDomain = message.to.split('@')[1] ?? 'unknown';
      logger.info(
        {
          event: 'email.dev_transport.captured',
          provider: 'log',
          messageId,
          templateName: message.templateName,
          recipientDomain,
          correlationId: message.correlationId,
        },
        `Captured transactional email (${message.templateName}) via dev log transport`
      );
      return {
        messageId,
        provider: 'log',
        accepted: true,
      };
    },
  };
}

export function createEmailProviderFromConfig(
  config: AppConfig,
  logger: Logger
): EmailProviderPort {
  const { email, app } = config;

  if (email.provider === 'smtp' && email.smtpHost) {
    return createSmtpEmailProvider({
      host: email.smtpHost,
      port: email.smtpPort,
      secure: email.smtpSecure,
      user: email.smtpUser,
      password: email.smtpPassword,
      defaultFromAddress: email.fromAddress,
      defaultFromName: email.fromName,
    });
  }

  if (email.provider === 'resend' && email.apiKey) {
    return createResendEmailProvider({
      apiKey: email.apiKey,
      defaultFromAddress: email.fromAddress,
      defaultFromName: email.fromName,
    });
  }

  if (email.provider === 'postmark' && email.apiKey) {
    return createPostmarkEmailProvider({
      apiKey: email.apiKey,
      defaultFromAddress: email.fromAddress,
      defaultFromName: email.fromName,
    });
  }

  if (app.isStrict) {
    return createUnconfiguredEmailProvider(email.provider);
  }

  return createLogEmailProvider(logger);
}
