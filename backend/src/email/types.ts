export type EmailProviderName = 'smtp' | 'ses' | 'resend' | 'postmark' | 'log';

export interface EmailMessage {
  readonly to: string;
  readonly subject: string;
  readonly html: string;
  readonly text: string;
  readonly fromAddress?: string;
  readonly fromName?: string;
  readonly replyTo?: string;
  readonly templateName: string;
  readonly correlationId?: string;
  readonly metadata?: Record<string, string | number | boolean>;
}

export interface EmailProviderSendResult {
  readonly messageId: string;
  readonly provider: EmailProviderName;
  readonly accepted: boolean;
}

export interface EmailDeliveryResult {
  readonly delivered: boolean;
  readonly provider: EmailProviderName;
  readonly messageId: string | null;
  readonly attempts: number;
  readonly latencyMs: number;
  readonly errorCode?: string;
  readonly errorMessage?: string;
}

export class EmailProviderError extends Error {
  public readonly retryable: boolean;
  public readonly code: string;

  constructor(message: string, options: { retryable: boolean; code: string; cause?: unknown }) {
    super(message, options.cause ? { cause: options.cause } : undefined);
    this.name = 'EmailProviderError';
    this.retryable = options.retryable;
    this.code = options.code;
  }
}

/**
 * Approved provider-agnostic email transport port.
 * Concrete adapters (SMTP, Resend, Postmark, SES, or dev log fallback) implement this contract.
 * Credentials are confined strictly to server-side providers and never exposed to browsers.
 */
export interface EmailProviderPort {
  readonly name: EmailProviderName;
  readonly configured: boolean;
  send(message: EmailMessage): Promise<EmailProviderSendResult>;
}
